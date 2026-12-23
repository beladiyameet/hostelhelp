-- =============================================================================
-- Migration 30 (Phase 4.6 — Proposed, NOT yet applied to dev DB):
-- Owner Business Analytics, First-Party Deduplicated View Tracking &
-- Transition-Based Low-Availability Reminders
-- =============================================================================
-- Additive only. Preserves all 29 historical migrations and existing data.
-- Zero raw IP storage, zero invasive fingerprinting, zero third-party SDKs.
-- =============================================================================

BEGIN;

-- 1. Extend public.notifications type constraint for low-availability reminders.
ALTER TABLE public.notifications
  DROP CONSTRAINT IF EXISTS chk_notifications_type;

ALTER TABLE public.notifications
  ADD CONSTRAINT chk_notifications_type
  CHECK (type = ANY (ARRAY[
    'inquiry_received'::text,
    'message_received'::text,
    'listing_approved'::text,
    'listing_rejected'::text,
    'listing_suspended'::text,
    'report_update'::text,
    'price_drop'::text,
    'availability_alert'::text,
    'visit_update'::text,
    'visit_reminder'::text,
    'review_pending'::text,
    'review_decision'::text,
    'review_published'::text,
    'review_reply_published'::text,
    'review_report_resolved'::text,
    'low_availability'::text,
    'system'::text
  ]));

-- 2. Private short-lived 30-minute view deduplication table (no raw IP / visitor PII).
CREATE TABLE IF NOT EXISTS hh_access.property_view_dedup (
  property_id uuid NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  visitor_hash text NOT NULL,
  last_viewed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (property_id, visitor_hash)
);

CREATE INDEX IF NOT EXISTS idx_view_dedup_last_viewed
  ON hh_access.property_view_dedup (last_viewed_at);

-- 3. Private daily IST aggregate view counts (90-day retention window).
CREATE TABLE IF NOT EXISTS hh_access.property_view_daily (
  property_id uuid NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  view_date date NOT NULL,
  view_count integer NOT NULL DEFAULT 0 CHECK (view_count >= 0),
  PRIMARY KEY (property_id, view_date)
);

CREATE INDEX IF NOT EXISTS idx_view_daily_date
  ON hh_access.property_view_daily (view_date DESC);

-- 4. Private per-property availability threshold state (prevents alert spam).
CREATE TABLE IF NOT EXISTS hh_access.property_availability_state (
  property_id uuid PRIMARY KEY REFERENCES public.properties(id) ON DELETE CASCADE,
  state text NOT NULL CHECK (state IN ('available', 'low', 'none')),
  available_beds integer NOT NULL CHECK (available_beds >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE hh_access.property_view_dedup ENABLE ROW LEVEL SECURITY;
ALTER TABLE hh_access.property_view_daily ENABLE ROW LEVEL SECURITY;
ALTER TABLE hh_access.property_availability_state ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE
  hh_access.property_view_dedup,
  hh_access.property_view_daily,
  hh_access.property_availability_state
FROM PUBLIC, anon, authenticated, service_role;

-- 5. First-party privacy-preserving property view recorder.
CREATE OR REPLACE FUNCTION public.record_public_property_view(
  p_property_id uuid,
  p_visitor_token text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_prop record;
  v_hash text;
  v_today date;
  v_existing_at timestamptz;
BEGIN
  IF p_property_id IS NULL OR p_visitor_token IS NULL THEN
    RETURN false;
  END IF;

  -- Strictly validate random tab/session token (16..128 URL-safe chars).
  IF char_length(p_visitor_token) NOT BETWEEN 16 AND 128
     OR p_visitor_token !~ '^[A-Za-z0-9_-]+$' THEN
    RETURN false;
  END IF;

  SELECT p.id, p.owner_id, p.status, p.is_available, p.archived_at
    INTO v_prop
  FROM public.properties p
  WHERE p.id = p_property_id;

  -- Count eligible public listings only.
  IF NOT FOUND
     OR v_prop.status IS DISTINCT FROM 'approved'
     OR v_prop.is_available IS NOT TRUE
     OR v_prop.archived_at IS NOT NULL THEN
    RETURN false;
  END IF;

  -- Exclude owner self-views and admin previews.
  IF v_uid IS NOT NULL THEN
    IF v_uid = v_prop.owner_id THEN
      RETURN false;
    END IF;
    IF EXISTS (SELECT 1 FROM public.profiles pr WHERE pr.id = v_uid AND pr.role = 'admin') THEN
      RETURN false;
    END IF;
  END IF;

  -- Store one-way SHA-256 hash of token (never raw token or IP).
  v_hash := encode(extensions.digest(p_property_id::text || ':' || p_visitor_token, 'sha256'), 'hex');
  v_today := (now() AT TIME ZONE 'Asia/Kolkata')::date;

  -- Atomic lock per (property_id, visitor_hash) prevents concurrent refresh inflation.
  PERFORM pg_advisory_xact_lock(hashtextextended('hh_view:' || p_property_id::text || ':' || v_hash, 0));

  SELECT last_viewed_at INTO v_existing_at
  FROM hh_access.property_view_dedup
  WHERE property_id = p_property_id AND visitor_hash = v_hash;

  IF v_existing_at IS NOT NULL AND v_existing_at > now() - interval '30 minutes' THEN
    RETURN false;
  END IF;

  -- Bounded per-property burst guard against token-rotation flooding (no raw IP / PII).
  IF v_existing_at IS NULL AND (
    SELECT count(*) FROM hh_access.property_view_dedup
    WHERE property_id = p_property_id
      AND last_viewed_at > now() - interval '1 minute'
  ) >= 120 THEN
    RETURN false;
  END IF;

  INSERT INTO hh_access.property_view_dedup (property_id, visitor_hash, last_viewed_at)
  VALUES (p_property_id, v_hash, now())
  ON CONFLICT (property_id, visitor_hash)
  DO UPDATE SET last_viewed_at = now();

  INSERT INTO hh_access.property_view_daily (property_id, view_date, view_count)
  VALUES (p_property_id, v_today, 1)
  ON CONFLICT (property_id, view_date)
  DO UPDATE SET view_count = hh_access.property_view_daily.view_count + 1;

  -- Bounded opportunistic cleanup (no paid cron required):
  -- remove expired dedup rows older than 2 hours and daily aggregates older than 90 days.
  DELETE FROM hh_access.property_view_dedup
  WHERE ctid IN (
    SELECT ctid FROM hh_access.property_view_dedup
    WHERE last_viewed_at < now() - interval '2 hours'
    LIMIT 100
  );

  DELETE FROM hh_access.property_view_daily
  WHERE view_date < v_today - 90;

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.record_public_property_view(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_public_property_view(uuid, text) TO anon, authenticated;

-- 6. Owner-only analytics RPC (7, 30, or 90 IST calendar days).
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
  v_daily jsonb;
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

  -- Daily views series (IST calendar dates, zero-filled for actual window).
  SELECT coalesce(jsonb_agg(
    jsonb_build_object(
      'date', gs.dt::text,
      'views', coalesce(agg.views, 0)
    ) ORDER BY gs.dt ASC
  ), '[]'::jsonb)
  INTO v_daily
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
    'dailyViews', v_daily,
    'properties', v_props
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_owner_analytics(integer, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_owner_analytics(integer, uuid) TO authenticated;

-- 7. Transition-based low-availability reminder trigger on room_options.
CREATE OR REPLACE FUNCTION hh_access.check_property_low_availability()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_prop_id uuid;
  v_prop record;
  v_avail integer;
  v_new_state text;
  v_prev_state text;
BEGIN
  v_prop_id := COALESCE(NEW.property_id, OLD.property_id);

  SELECT p.id, p.owner_id, p.title, p.status, p.archived_at
    INTO v_prop
  FROM public.properties p
  WHERE p.id = v_prop_id;

  IF NOT FOUND OR v_prop.archived_at IS NOT NULL OR v_prop.status IS DISTINCT FROM 'approved' THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  SELECT coalesce(sum(CASE WHEN r.is_available THEN r.available_beds ELSE 0 END), 0)::integer
    INTO v_avail
  FROM public.room_options r
  WHERE r.property_id = v_prop_id
    AND r.archived_at IS NULL;

  v_new_state := CASE
    WHEN v_avail = 0 THEN 'none'
    WHEN v_avail <= 2 THEN 'low'
    ELSE 'available'
  END;

  SELECT state INTO v_prev_state
  FROM hh_access.property_availability_state
  WHERE property_id = v_prop_id
  FOR UPDATE;

  IF v_prev_state IS NULL THEN
    -- First observed state: record silently without flooding historical notifications.
    INSERT INTO hh_access.property_availability_state (property_id, state, available_beds, updated_at)
    VALUES (v_prop_id, v_new_state, v_avail, now())
    ON CONFLICT (property_id) DO NOTHING;
    RETURN COALESCE(NEW, OLD);
  END IF;

  IF v_prev_state IS DISTINCT FROM v_new_state THEN
    UPDATE hh_access.property_availability_state
    SET state = v_new_state, available_beds = v_avail, updated_at = now()
    WHERE property_id = v_prop_id;

    -- Notify owner ONLY when transitioning INTO 'low' or 'none'.
    IF v_new_state IN ('low', 'none') THEN
      INSERT INTO public.notifications (user_id, type, title, body, entity_type, entity_id)
      VALUES (
        v_prop.owner_id,
        'low_availability',
        CASE WHEN v_new_state = 'none' THEN 'No beds available: ' ELSE 'Low availability: ' END || v_prop.title,
        CASE
          WHEN v_new_state = 'none' THEN v_prop.title || ' now has 0 available beds across active room options.'
          ELSE v_prop.title || ' has only ' || v_avail::text || CASE WHEN v_avail = 1 THEN ' bed' ELSE ' beds' END || ' remaining.'
        END,
        'property',
        v_prop.id
      );
    END IF;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

REVOKE ALL ON FUNCTION hh_access.check_property_low_availability() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_98_room_options_availability_alert ON public.room_options;
CREATE TRIGGER trg_98_room_options_availability_alert
  AFTER INSERT OR UPDATE OF available_beds, is_available, archived_at OR DELETE
  ON public.room_options
  FOR EACH ROW
  EXECUTE FUNCTION hh_access.check_property_low_availability();

COMMIT;
