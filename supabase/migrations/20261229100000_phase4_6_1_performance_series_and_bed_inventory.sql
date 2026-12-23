-- =============================================================================
-- Migration 31 (Phase 4.6.1 — Proposed, NOT yet applied to dev DB):
-- 1. Daily IST Inquiry & Visit Series in get_owner_analytics()
-- 2. Narrow Atomic Bed Capacity Update RPC + Unspoofable Guard Token
-- 3. Private Room Capacity Audit History
-- =============================================================================
-- Additive only. Migration 30 and all historical migrations stay unchanged.
-- Preserves all material-field verification protections on approved listings.
-- =============================================================================

BEGIN;

-- 1. Private unspoofable transaction-scoped token table for the narrow capacity RPC.
-- Unprivileged roles have ZERO privileges and cannot forge a row.
CREATE TABLE IF NOT EXISTS hh_access.active_capacity_tx (
  txid bigint NOT NULL,
  room_option_id uuid NOT NULL,
  PRIMARY KEY (txid, room_option_id)
);

ALTER TABLE hh_access.active_capacity_tx ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE hh_access.active_capacity_tx
FROM PUBLIC, anon, authenticated, service_role;

-- 2. Private capacity & availability audit history.
CREATE TABLE IF NOT EXISTS hh_access.room_capacity_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id uuid NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  room_option_id uuid NOT NULL REFERENCES public.room_options(id) ON DELETE CASCADE,
  actor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  previous_total_beds integer NOT NULL CHECK (previous_total_beds >= 1),
  new_total_beds integer NOT NULL CHECK (new_total_beds >= 1),
  previous_available_beds integer NOT NULL CHECK (previous_available_beds >= 0),
  new_available_beds integer NOT NULL CHECK (new_available_beds >= 0),
  previous_is_available boolean NOT NULL,
  new_is_available boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_room_capacity_audit_property
  ON hh_access.room_capacity_audit (property_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_room_capacity_audit_room
  ON hh_access.room_capacity_audit (room_option_id, created_at DESC);

ALTER TABLE hh_access.room_capacity_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE hh_access.room_capacity_audit
FROM PUBLIC, anon, authenticated, service_role;

-- 3. Update validate_room_options_before_write() so total_beds changes on approved
-- (or pending-verification) properties are permitted ONLY via the authorized
-- atomic RPC using the unspoofable hh_access.active_capacity_tx token.
-- Every other material field remains strictly locked.
CREATE OR REPLACE FUNCTION public.validate_room_options_before_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
    v_is_privileged boolean;
    v_uid uuid;
    v_owner_active boolean;
    v_prop_owner_id uuid;
    v_prop_status text;
    v_prop_archived_at timestamptz;
    v_has_pending_verification boolean;
    v_material_changed boolean;
    v_capacity_rpc_authorized boolean := false;
BEGIN
    v_is_privileged := (
        public.is_service_role_or_db_admin()
        OR public.is_admin()
    );

    IF NEW.archived_at IS NOT NULL AND NEW.is_available = true THEN
        RAISE EXCEPTION 'Archived room options cannot be marked available.'
            USING ERRCODE = '23514';
    END IF;

    IF NEW.total_beds < 1 OR NEW.available_beds < 0 OR NEW.available_beds > NEW.total_beds THEN
        RAISE EXCEPTION 'Invalid bed counts: available_beds must be between 0 and total_beds.'
            USING ERRCODE = '23514';
    END IF;

    IF NEW.is_available = true AND NEW.available_beds = 0 THEN
        RAISE EXCEPTION 'A room option with 0 available_beds cannot be marked available.'
            USING ERRCODE = '23514';
    END IF;

    -- Lock parent property row first to prevent concurrency/deadlock anomalies.
    SELECT p.owner_id, p.status, p.archived_at
    INTO v_prop_owner_id, v_prop_status, v_prop_archived_at
    FROM public.properties p
    WHERE p.id = NEW.property_id
    FOR UPDATE;

    IF v_prop_owner_id IS NULL THEN
        RAISE EXCEPTION 'Referenced property does not exist.'
            USING ERRCODE = '23503';
    END IF;

    IF v_prop_archived_at IS NOT NULL AND (TG_OP = 'INSERT' OR NEW.archived_at IS NULL) THEN
        RAISE EXCEPTION 'Cannot add or keep active room options on an archived property.'
            USING ERRCODE = '23514';
    END IF;

    IF NOT v_is_privileged THEN
        v_uid := auth.uid();
        IF COALESCE(auth.role(), '') <> 'authenticated'
           OR v_uid IS NULL
           OR v_uid <> v_prop_owner_id
        THEN
            RAISE EXCEPTION 'Only the property owner may manage room options.'
                USING ERRCODE = '42501';
        END IF;

        SELECT EXISTS (
            SELECT 1
            FROM public.profiles pr
            WHERE pr.id = v_uid
              AND pr.role = 'owner'
              AND pr.is_active = true
              AND pr.deleted_at IS NULL
        ) INTO v_owner_active;

        IF NOT v_owner_active THEN
            RAISE EXCEPTION 'Active, non-retired owner account required to manage room options.'
                USING ERRCODE = '42501';
        END IF;

        IF v_prop_status = 'suspended' THEN
            RAISE EXCEPTION 'Room options on a suspended property cannot be modified by owners.'
                USING ERRCODE = '42501';
        END IF;

        IF TG_OP = 'UPDATE' AND (
            NEW.id IS DISTINCT FROM OLD.id
            OR NEW.property_id IS DISTINCT FROM OLD.property_id
            OR NEW.created_at IS DISTINCT FROM OLD.created_at
        ) THEN
            RAISE EXCEPTION 'Room option identity, property linkage, and creation timestamp cannot be modified.'
                USING ERRCODE = '42501';
        END IF;

        IF TG_OP = 'UPDATE' THEN
            SELECT EXISTS (
                SELECT 1
                FROM hh_access.active_capacity_tx t
                WHERE t.txid = txid_current()
                  AND t.room_option_id = NEW.id
            ) INTO v_capacity_rpc_authorized;
        END IF;

        -- Review-queue freeze: block material room-option additions/changes while a
        -- pending verification submission is awaiting review (safe bed-count and
        -- availability updates stay permitted).
        SELECT EXISTS (
            SELECT 1
            FROM public.verification_records vr
            WHERE vr.property_id = NEW.property_id
              AND vr.decision = 'pending'
        ) INTO v_has_pending_verification;

        IF v_has_pending_verification THEN
            IF TG_OP = 'INSERT' THEN
                RAISE EXCEPTION 'Room options cannot be added while a pending verification submission is awaiting review.'
                    USING ERRCODE = '42501';
            END IF;

            IF NEW.label IS DISTINCT FROM OLD.label
               OR NEW.room_type IS DISTINCT FROM OLD.room_type
               OR NEW.sharing_capacity IS DISTINCT FROM OLD.sharing_capacity
               OR NEW.is_ac IS DISTINCT FROM OLD.is_ac
               OR NEW.has_attached_bath IS DISTINCT FROM OLD.has_attached_bath
               OR NEW.monthly_rent_inr IS DISTINCT FROM OLD.monthly_rent_inr
               OR NEW.security_deposit_inr IS DISTINCT FROM OLD.security_deposit_inr
               OR NEW.total_beds IS DISTINCT FROM OLD.total_beds
               OR NEW.archived_at IS DISTINCT FROM OLD.archived_at
            THEN
                RAISE EXCEPTION 'Material room-option fields cannot be modified while a pending verification submission is awaiting review.'
                    USING ERRCODE = '42501';
            END IF;
        END IF;

        -- On approved properties, ordinary bed inventory updates are allowed via
        -- the atomic capacity RPC (total_beds + available_beds + is_available).
        -- Direct total_beds edits and all other material changes remain locked.
        IF v_prop_status = 'approved' THEN
            IF TG_OP = 'INSERT' THEN
                RAISE EXCEPTION 'Adding new room options to an approved property requires moving the property to draft or pending for review.'
                    USING ERRCODE = '42501';
            END IF;

            v_material_changed := (
                NEW.label IS DISTINCT FROM OLD.label
                OR NEW.room_type IS DISTINCT FROM OLD.room_type
                OR NEW.sharing_capacity IS DISTINCT FROM OLD.sharing_capacity
                OR NEW.is_ac IS DISTINCT FROM OLD.is_ac
                OR NEW.has_attached_bath IS DISTINCT FROM OLD.has_attached_bath
                OR NEW.monthly_rent_inr IS DISTINCT FROM OLD.monthly_rent_inr
                OR NEW.security_deposit_inr IS DISTINCT FROM OLD.security_deposit_inr
                OR (NEW.total_beds IS DISTINCT FROM OLD.total_beds AND NOT v_capacity_rpc_authorized)
                OR (OLD.archived_at IS NOT NULL AND NEW.archived_at IS NULL)
            );

            IF v_material_changed THEN
                RAISE EXCEPTION 'Material room-option edits on an approved property require moving the property to draft or pending for review.'
                    USING ERRCODE = '42501';
            END IF;
        END IF;
    END IF;

    RETURN NEW;
END;
$function$;

-- 4. Narrowly scoped atomic bed inventory update RPC (total + available + is_available).
CREATE OR REPLACE FUNCTION public.update_room_bed_inventory(
  p_property_id uuid,
  p_room_option_id uuid,
  p_new_total_beds integer,
  p_new_available_beds integer,
  p_new_is_available boolean,
  p_expected_total_beds integer,
  p_expected_available_beds integer,
  p_expected_is_available boolean
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text;
  v_is_active boolean;
  v_deleted_at timestamptz;
  v_prop record;
  v_room record;
  v_reduction integer;
  v_txid bigint := txid_current();
BEGIN
  IF v_uid IS NULL OR public.hh_session_active() IS NOT TRUE THEN
    RAISE EXCEPTION 'Active authenticated session required.' USING ERRCODE = '42501';
  END IF;

  SELECT role, is_active, deleted_at
    INTO v_role, v_is_active, v_deleted_at
  FROM public.profiles
  WHERE id = v_uid;

  IF v_role IS DISTINCT FROM 'owner' OR v_is_active IS NOT TRUE OR v_deleted_at IS NOT NULL THEN
    RAISE EXCEPTION 'Active owner account required.' USING ERRCODE = '42501';
  END IF;

  IF p_property_id IS NULL OR p_room_option_id IS NULL THEN
    RAISE EXCEPTION 'Property and room identifiers are required.' USING ERRCODE = '22023';
  END IF;

  IF p_new_total_beds IS NULL OR p_new_total_beds < 1 OR p_new_total_beds > 500 THEN
    RAISE EXCEPTION 'Total beds must be a whole number between 1 and 500.' USING ERRCODE = '22023';
  END IF;

  IF p_new_available_beds IS NULL OR p_new_available_beds < 0 THEN
    RAISE EXCEPTION 'Available beds must be 0 or greater.' USING ERRCODE = '22023';
  END IF;

  IF p_new_available_beds > p_new_total_beds THEN
    RAISE EXCEPTION 'Available beds cannot exceed total beds.' USING ERRCODE = '23514';
  END IF;

  IF p_new_is_available IS NULL THEN
    RAISE EXCEPTION 'Availability flag is required.' USING ERRCODE = '22023';
  END IF;

  IF p_new_is_available IS TRUE AND p_new_available_beds = 0 THEN
    RAISE EXCEPTION 'Set available beds above 0 or mark the room unavailable.' USING ERRCODE = '23514';
  END IF;

  -- Lock parent property first (consistent lock order with room triggers).
  SELECT p.id, p.owner_id, p.status, p.archived_at
    INTO v_prop
  FROM public.properties p
  WHERE p.id = p_property_id
  FOR UPDATE;

  IF NOT FOUND OR v_prop.owner_id IS DISTINCT FROM v_uid THEN
    RAISE EXCEPTION 'Property not found or access denied.' USING ERRCODE = '42501';
  END IF;

  IF v_prop.archived_at IS NOT NULL OR v_prop.status = 'suspended' THEN
    RAISE EXCEPTION 'Bed inventory cannot be modified on an archived or suspended property.' USING ERRCODE = '42501';
  END IF;

  -- Pending verification freeze: total_beds changes remain locked until review completes.
  IF (
    v_prop.status = 'pending'
    OR EXISTS (
      SELECT 1 FROM public.verification_records vr
      WHERE vr.property_id = p_property_id
        AND vr.decision = 'pending'
    )
  ) THEN
    RAISE EXCEPTION 'Total bed capacity cannot be changed while a pending verification submission is awaiting review.'
      USING ERRCODE = '42501';
  END IF;

  -- Lock target room option row.
  SELECT r.id, r.property_id, r.total_beds, r.available_beds, r.is_available, r.archived_at
    INTO v_room
  FROM public.room_options r
  WHERE r.id = p_room_option_id
    AND r.property_id = p_property_id
  FOR UPDATE;

  IF NOT FOUND OR v_room.archived_at IS NOT NULL THEN
    RAISE EXCEPTION 'Active room option not found for this property.' USING ERRCODE = '42501';
  END IF;

  -- Optimistic concurrency / stale form protection.
  IF v_room.total_beds IS DISTINCT FROM p_expected_total_beds
     OR v_room.available_beds IS DISTINCT FROM p_expected_available_beds
     OR v_room.is_available IS DISTINCT FROM p_expected_is_available
  THEN
    RAISE EXCEPTION 'Bed inventory was updated in another session. Refresh and try again.'
      USING ERRCODE = '40001';
  END IF;

  -- Safe capacity reduction rule: never silently remove unavailable beds.
  IF p_new_total_beds < v_room.total_beds THEN
    v_reduction := v_room.total_beds - p_new_total_beds;
    IF v_reduction > v_room.available_beds THEN
      RAISE EXCEPTION 'Cannot reduce total capacity by % because only % bed(s) are currently available. Update availability first to avoid removing unavailable inventory.',
        v_reduction, v_room.available_beds
        USING ERRCODE = '22023';
    END IF;
  END IF;

  -- No-op check (return current inventory without writing a fake audit entry).
  IF v_room.total_beds = p_new_total_beds
     AND v_room.available_beds = p_new_available_beds
     AND v_room.is_available = p_new_is_available
  THEN
    RETURN jsonb_build_object(
      'roomOptionId', v_room.id,
      'propertyId', v_room.property_id,
      'totalBeds', v_room.total_beds,
      'availableBeds', v_room.available_beds,
      'unavailableBeds', greatest(0, v_room.total_beds - v_room.available_beds),
      'isAvailable', v_room.is_available,
      'changed', false
    );
  END IF;

  -- Authorize ONLY this transaction & room inside the unspoofable private token table.
  INSERT INTO hh_access.active_capacity_tx (txid, room_option_id)
  VALUES (v_txid, v_room.id)
  ON CONFLICT (txid, room_option_id) DO NOTHING;

  UPDATE public.room_options
  SET total_beds = p_new_total_beds,
      available_beds = p_new_available_beds,
      is_available = p_new_is_available
  WHERE id = v_room.id
    AND property_id = v_room.property_id;

  DELETE FROM hh_access.active_capacity_tx
  WHERE txid = v_txid AND room_option_id = v_room.id;

  -- Record private audit entry only after the UPDATE succeeds.
  INSERT INTO hh_access.room_capacity_audit (
    property_id,
    room_option_id,
    actor_id,
    previous_total_beds,
    new_total_beds,
    previous_available_beds,
    new_available_beds,
    previous_is_available,
    new_is_available
  ) VALUES (
    v_room.property_id,
    v_room.id,
    v_uid,
    v_room.total_beds,
    p_new_total_beds,
    v_room.available_beds,
    p_new_available_beds,
    v_room.is_available,
    p_new_is_available
  );

  RETURN jsonb_build_object(
    'roomOptionId', v_room.id,
    'propertyId', v_room.property_id,
    'totalBeds', p_new_total_beds,
    'availableBeds', p_new_available_beds,
    'unavailableBeds', greatest(0, p_new_total_beds - p_new_available_beds),
    'isAvailable', p_new_is_available,
    'changed', true
  );
END;
$$;

REVOKE ALL ON FUNCTION public.update_room_bed_inventory(
  uuid, uuid, integer, integer, boolean, integer, integer, boolean
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_room_bed_inventory(
  uuid, uuid, integer, integer, boolean, integer, integer, boolean
) TO authenticated;

-- 5. Extend public.get_owner_analytics() with dailyInquiries and dailyVisits IST series.
CREATE OR REPLACE FUNCTION public.get_owner_analytics(
  p_days integer DEFAULT 30,
  p_property_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text;
  v_is_active boolean;
  v_deleted_at timestamptz;
  v_days integer;
  v_end_date date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  v_start_date date;
  v_start_ts timestamptz;
  v_daily_views jsonb;
  v_daily_inquiries jsonb;
  v_daily_visits jsonb;
  v_props jsonb;
  v_total_views bigint := 0;
  v_total_favs bigint := 0;
  v_total_inquiries bigint := 0;
  v_total_visits bigint := 0;
  v_conv_num bigint := 0;
  v_conv_den bigint := 0;
  v_tracking_started date;
BEGIN
  IF v_uid IS NULL OR public.hh_session_active() IS NOT TRUE THEN
    RAISE insufficient_privilege;
  END IF;

  SELECT role, is_active, deleted_at
    INTO v_role, v_is_active, v_deleted_at
  FROM public.profiles
  WHERE id = v_uid;

  IF v_role IS DISTINCT FROM 'owner' OR v_is_active IS NOT TRUE OR v_deleted_at IS NOT NULL THEN
    RAISE insufficient_privilege;
  END IF;

  IF p_days IS NULL OR p_days NOT IN (7, 30, 90) THEN
    RAISE EXCEPTION 'Date window must be 7, 30, or 90 days.' USING ERRCODE = '22023';
  END IF;
  v_days := p_days;
  v_start_date := v_end_date - (v_days - 1);
  v_start_ts := (v_start_date::timestamp AT TIME ZONE 'Asia/Kolkata');

  -- Cross-owner property filter protection (IDOR check).
  IF p_property_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.properties p WHERE p.id = p_property_id AND p.owner_id = v_uid
  ) THEN
    RAISE insufficient_privilege;
  END IF;

  SELECT min(d.view_date) INTO v_tracking_started
  FROM hh_access.property_view_daily d
  JOIN public.properties p ON p.id = d.property_id
  WHERE p.owner_id = v_uid
    AND (p_property_id IS NULL OR p.id = p_property_id);

  -- Daily views series (IST calendar dates, zero-filled).
  SELECT coalesce(jsonb_agg(
    jsonb_build_object(
      'date', gs.dt::text,
      'views', coalesce(agg.views, 0)
    ) ORDER BY gs.dt ASC
  ), '[]'::jsonb)
  INTO v_daily_views
  FROM generate_series(v_start_date, v_end_date, interval '1 day') AS gs(dt)
  LEFT JOIN (
    SELECT d.view_date, sum(d.view_count)::bigint AS views
    FROM hh_access.property_view_daily d
    JOIN public.properties p ON p.id = d.property_id
    WHERE p.owner_id = v_uid
      AND (p_property_id IS NULL OR p.id = p_property_id)
      AND d.view_date BETWEEN v_start_date AND v_end_date
    GROUP BY d.view_date
  ) agg ON agg.view_date = gs.dt::date;

  -- Daily inquiries series (IST creation date, matches totals.inquiries).
  SELECT coalesce(jsonb_agg(
    jsonb_build_object(
      'date', gs.dt::text,
      'count', coalesce(agg.cnt, 0)
    ) ORDER BY gs.dt ASC
  ), '[]'::jsonb)
  INTO v_daily_inquiries
  FROM generate_series(v_start_date, v_end_date, interval '1 day') AS gs(dt)
  LEFT JOIN (
    SELECT (i.created_at AT TIME ZONE 'Asia/Kolkata')::date AS dt,
           count(DISTINCT i.id)::bigint AS cnt
    FROM public.inquiries i
    JOIN public.properties p ON p.id = i.property_id
    WHERE p.owner_id = v_uid
      AND p.archived_at IS NULL
      AND (p_property_id IS NULL OR p.id = p_property_id)
      AND i.created_at >= v_start_ts
    GROUP BY 1
  ) agg ON agg.dt = gs.dt::date;

  -- Daily visits series (IST creation date, confirmed/completed, matches totals.visits).
  SELECT coalesce(jsonb_agg(
    jsonb_build_object(
      'date', gs.dt::text,
      'count', coalesce(agg.cnt, 0)
    ) ORDER BY gs.dt ASC
  ), '[]'::jsonb)
  INTO v_daily_visits
  FROM generate_series(v_start_date, v_end_date, interval '1 day') AS gs(dt)
  LEFT JOIN (
    SELECT (v.created_at AT TIME ZONE 'Asia/Kolkata')::date AS dt,
           count(DISTINCT v.id)::bigint AS cnt
    FROM public.property_visits v
    JOIN public.properties p ON p.id = v.property_id
    WHERE p.owner_id = v_uid
      AND p.archived_at IS NULL
      AND (p_property_id IS NULL OR p.id = p_property_id)
      AND v.status IN ('confirmed', 'completed')
      AND v.created_at >= v_start_ts
    GROUP BY 1
  ) agg ON agg.dt = gs.dt::date;

  -- Per-property comparison metrics (own properties only).
  WITH owned AS (
    SELECT p.id, p.title, p.status, p.is_available, p.is_verified,
           p.locality, p.description, p.nearby_college_id,
           p.archived_at
    FROM public.properties p
    WHERE p.owner_id = v_uid
      AND p.archived_at IS NULL
      AND (p_property_id IS NULL OR p.id = p_property_id)
  ),
  views_agg AS (
    SELECT d.property_id, sum(d.view_count)::bigint AS views
    FROM hh_access.property_view_daily d
    JOIN owned o ON o.id = d.property_id
    WHERE d.view_date BETWEEN v_start_date AND v_end_date
    GROUP BY d.property_id
  ),
  favs_agg AS (
    SELECT f.property_id, count(*)::bigint AS favourites
    FROM public.favourites f
    JOIN owned o ON o.id = f.property_id
    GROUP BY f.property_id
  ),
  inq_agg AS (
    SELECT i.property_id,
           count(DISTINCT i.id)::bigint AS inquiries,
           count(DISTINCT CASE WHEN EXISTS (
             SELECT 1 FROM public.property_visits v
             WHERE v.property_id = i.property_id
               AND v.seeker_id = i.seeker_id
               AND v.status IN ('confirmed', 'completed')
               AND v.created_at >= i.created_at
           ) THEN i.id END)::bigint AS converted_inquiries
    FROM public.inquiries i
    JOIN owned o ON o.id = i.property_id
    WHERE i.created_at >= v_start_ts
    GROUP BY i.property_id
  ),
  visit_agg AS (
    SELECT v.property_id, count(*)::bigint AS visits
    FROM public.property_visits v
    JOIN owned o ON o.id = v.property_id
    WHERE v.status IN ('confirmed', 'completed')
      AND v.created_at >= v_start_ts
    GROUP BY v.property_id
  ),
  room_agg AS (
    SELECT r.property_id,
           count(*)::integer AS active_rooms,
           coalesce(sum(r.total_beds), 0)::integer AS total_beds,
           coalesce(sum(CASE WHEN r.is_available THEN r.available_beds ELSE 0 END), 0)::integer AS available_beds
    FROM public.room_options r
    JOIN owned o ON o.id = r.property_id
    WHERE r.archived_at IS NULL
    GROUP BY r.property_id
  ),
  photo_agg AS (
    SELECT pi.property_id, count(*)::integer AS photo_count
    FROM public.property_images pi
    JOIN owned o ON o.id = pi.property_id
    GROUP BY pi.property_id
  ),
  amenity_agg AS (
    SELECT pa.property_id, count(*)::integer AS amenity_count
    FROM public.property_amenities pa
    JOIN owned o ON o.id = pa.property_id
    GROUP BY pa.property_id
  ),
  pin_agg AS (
    SELECT pl.property_id, pl.verified AS has_verified_pin
    FROM hh_access.property_location pl
    JOIN owned o ON o.id = pl.property_id
  )
  SELECT coalesce(jsonb_agg(
    jsonb_build_object(
      'propertyId', o.id,
      'title', o.title,
      'locality', o.locality,
      'status', o.status,
      'isVerified', o.is_verified,
      'views', coalesce(va.views, 0),
      'favourites', coalesce(fa.favourites, 0),
      'inquiries', coalesce(ia.inquiries, 0),
      'visits', coalesce(via.visits, 0),
      'convertedInquiries', coalesce(ia.converted_inquiries, 0),
      'activeRooms', coalesce(ra.active_rooms, 0),
      'totalBeds', coalesce(ra.total_beds, 0),
      'availableBeds', coalesce(ra.available_beds, 0),
      'unavailableBeds', greatest(0, coalesce(ra.total_beds, 0) - coalesce(ra.available_beds, 0)),
      'availabilityState', CASE
        WHEN coalesce(ra.available_beds, 0) = 0 THEN 'none'
        WHEN coalesce(ra.available_beds, 0) <= 2 THEN 'low'
        ELSE 'available'
      END,
      'photoCount', coalesce(pha.photo_count, 0),
      'amenityCount', coalesce(ama.amenity_count, 0),
      'hasVerifiedPin', coalesce(pina.has_verified_pin, false),
      'hasDescription', char_length(btrim(coalesce(o.description, ''))) >= 40
    ) ORDER BY coalesce(va.views, 0) DESC, o.title ASC
  ), '[]'::jsonb),
  coalesce(sum(coalesce(va.views, 0)), 0)::bigint,
  coalesce(sum(coalesce(fa.favourites, 0)), 0)::bigint,
  coalesce(sum(coalesce(ia.inquiries, 0)), 0)::bigint,
  coalesce(sum(coalesce(via.visits, 0)), 0)::bigint,
  coalesce(sum(coalesce(ia.converted_inquiries, 0)), 0)::bigint,
  coalesce(sum(coalesce(ia.inquiries, 0)), 0)::bigint
  INTO v_props, v_total_views, v_total_favs, v_total_inquiries, v_total_visits, v_conv_num, v_conv_den
  FROM owned o
  LEFT JOIN views_agg va ON va.property_id = o.id
  LEFT JOIN favs_agg fa ON fa.property_id = o.id
  LEFT JOIN inq_agg ia ON ia.property_id = o.id
  LEFT JOIN visit_agg via ON via.property_id = o.id
  LEFT JOIN room_agg ra ON ra.property_id = o.id
  LEFT JOIN photo_agg pha ON pha.property_id = o.id
  LEFT JOIN amenity_agg ama ON ama.property_id = o.id
  LEFT JOIN pin_agg pina ON pina.property_id = o.id;

  RETURN jsonb_build_object(
    'days', v_days,
    'startDate', v_start_date::text,
    'endDate', v_end_date::text,
    'trackingStartedDate', v_tracking_started::text,
    'totals', jsonb_build_object(
      'views', v_total_views,
      'favourites', v_total_favs,
      'inquiries', v_total_inquiries,
      'visits', v_total_visits,
      'convertedInquiries', v_conv_num,
      'inquiryCohort', v_conv_den
    ),
    'dailyViews', v_daily_views,
    'dailyInquiries', v_daily_inquiries,
    'dailyVisits', v_daily_visits,
    'properties', v_props
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_owner_analytics(integer, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_owner_analytics(integer, uuid) TO authenticated;

COMMIT;
