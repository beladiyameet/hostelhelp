-- =============================================================================
-- Migration 26 (Phase 4.3 — Proposed, NOT yet applied to dev DB):
-- Room Option Price-Drop & Availability Alerts
-- =============================================================================
-- Additive only. Preserves all 25 historical migrations and existing data.
-- Reuses public.notifications for in-app delivery only (no external channels).
-- =============================================================================

BEGIN;

-- 1. Extend public.notifications type constraint to include room alert types.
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
    'system'::text
  ]));

-- 2. Create public.room_alerts subscription table.
CREATE TABLE IF NOT EXISTS public.room_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  property_id uuid NOT NULL,
  room_option_id uuid NOT NULL,
  watch_price_drop boolean NOT NULL DEFAULT false,
  watch_availability boolean NOT NULL DEFAULT false,
  baseline_rent_inr integer NOT NULL,
  last_notified_rent_inr integer,
  last_known_available_beds integer NOT NULL DEFAULT 0,
  last_notified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT fk_room_alerts_user_id
    FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE,
  CONSTRAINT fk_room_alerts_room_property_pair
    FOREIGN KEY (property_id, room_option_id)
    REFERENCES public.room_options(property_id, id) ON DELETE CASCADE,
  CONSTRAINT uq_room_alerts_user_room
    UNIQUE (user_id, room_option_id),
  CONSTRAINT chk_room_alerts_at_least_one
    CHECK (watch_price_drop OR watch_availability),
  CONSTRAINT chk_room_alerts_baseline_rent
    CHECK (baseline_rent_inr > 0),
  CONSTRAINT chk_room_alerts_last_notified_rent
    CHECK (last_notified_rent_inr IS NULL OR last_notified_rent_inr > 0),
  CONSTRAINT chk_room_alerts_last_known_beds
    CHECK (last_known_available_beds >= 0)
);

CREATE INDEX IF NOT EXISTS idx_room_alerts_user_created
  ON public.room_alerts (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_room_alerts_room_option
  ON public.room_alerts (room_option_id);

CREATE INDEX IF NOT EXISTS idx_room_alerts_property
  ON public.room_alerts (property_id);

-- 3. RLS & least-privilege grants.
ALTER TABLE public.room_alerts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS hh_require_active ON public.room_alerts;
CREATE POLICY hh_require_active
  ON public.room_alerts
  AS RESTRICTIVE
  FOR ALL
  TO authenticated
  USING ((SELECT public.hh_session_active()))
  WITH CHECK ((SELECT public.hh_session_active()));

DROP POLICY IF EXISTS room_alerts_owner_select ON public.room_alerts;
CREATE POLICY room_alerts_owner_select
  ON public.room_alerts
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

REVOKE ALL ON TABLE public.room_alerts FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.room_alerts TO authenticated;

-- 4. Helper: check whether a property/room option is publicly eligible.
CREATE OR REPLACE FUNCTION public.room_alert_is_public_property(p_property_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.properties p
    WHERE p.id = p_property_id
      AND p.status = 'approved'::text
      AND p.is_available = true
      AND p.archived_at IS NULL
  );
$$;

REVOKE ALL ON FUNCTION public.room_alert_is_public_property(uuid)
  FROM PUBLIC, anon, authenticated;

-- 5. RPC: subscribe / update / unsubscribe room alert (active seekers only, max 20).
CREATE OR REPLACE FUNCTION public.upsert_room_alert(
  p_room_option_id uuid,
  p_watch_price_drop boolean,
  p_watch_availability boolean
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
  v_room record;
  v_existing record;
  v_had_existing boolean := false;
  v_result_baseline integer;
  v_active_count integer;
  v_effective_beds integer;
BEGIN
  IF v_uid IS NULL OR NOT public.hh_session_active() THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  SELECT p.role, p.is_active, p.deleted_at
    INTO v_role, v_is_active, v_deleted_at
  FROM public.profiles p
  WHERE p.id = v_uid;

  IF v_role IS DISTINCT FROM 'seeker'
     OR v_is_active IS NOT TRUE
     OR v_deleted_at IS NOT NULL THEN
    RAISE EXCEPTION 'Only active stay seekers can manage room alerts.'
      USING ERRCODE = '42501';
  END IF;

  IF p_room_option_id IS NULL THEN
    RAISE EXCEPTION 'Invalid room option.' USING ERRCODE = '22023';
  END IF;

  -- Serialize per-user mutations so concurrent subscribes cannot exceed max 20.
  PERFORM pg_advisory_xact_lock(
    hashtextextended('hh_room_alert:' || v_uid::text, 0)
  );

  -- Both flags false => unsubscribe cleanly.
  IF NOT COALESCE(p_watch_price_drop, false)
     AND NOT COALESCE(p_watch_availability, false) THEN
    DELETE FROM public.room_alerts
    WHERE user_id = v_uid AND room_option_id = p_room_option_id;

    RETURN jsonb_build_object(
      'ok', true,
      'active', false,
      'watchPriceDrop', false,
      'watchAvailability', false
    );
  END IF;

  SELECT ro.id, ro.property_id, ro.monthly_rent_inr, ro.available_beds,
         ro.is_available, ro.archived_at
    INTO v_room
  FROM public.room_options ro
  WHERE ro.id = p_room_option_id;

  IF NOT FOUND OR v_room.archived_at IS NOT NULL THEN
    RAISE EXCEPTION 'This room option is not available for alerts.'
      USING ERRCODE = 'P0002';
  END IF;

  IF NOT public.room_alert_is_public_property(v_room.property_id) THEN
    RAISE EXCEPTION 'Alerts are only available for publicly listed properties.'
      USING ERRCODE = '42501';
  END IF;

  v_effective_beds := CASE
    WHEN v_room.is_available AND v_room.available_beds > 0
      THEN v_room.available_beds
    ELSE 0
  END;

  SELECT *
    INTO v_existing
  FROM public.room_alerts
  WHERE user_id = v_uid AND room_option_id = p_room_option_id
  FOR UPDATE;

  v_had_existing := FOUND;

  IF NOT v_had_existing THEN
    SELECT count(*)::integer
      INTO v_active_count
    FROM public.room_alerts
    WHERE user_id = v_uid;

    IF v_active_count >= 20 THEN
      RAISE EXCEPTION 'You can watch up to 20 room options at a time.'
        USING ERRCODE = '22023';
    END IF;

    INSERT INTO public.room_alerts (
      user_id,
      property_id,
      room_option_id,
      watch_price_drop,
      watch_availability,
      baseline_rent_inr,
      last_notified_rent_inr,
      last_known_available_beds
    ) VALUES (
      v_uid,
      v_room.property_id,
      v_room.id,
      COALESCE(p_watch_price_drop, false),
      COALESCE(p_watch_availability, false),
      v_room.monthly_rent_inr,
      NULL,
      v_effective_beds
    );
    v_result_baseline := v_room.monthly_rent_inr;
  ELSE
    v_result_baseline := CASE
      WHEN COALESCE(p_watch_price_drop, false) AND NOT v_existing.watch_price_drop
        THEN v_room.monthly_rent_inr
      ELSE v_existing.baseline_rent_inr
    END;

    UPDATE public.room_alerts
    SET
      watch_price_drop = COALESCE(p_watch_price_drop, false),
      watch_availability = COALESCE(p_watch_availability, false),
      baseline_rent_inr = v_result_baseline,
      last_notified_rent_inr = CASE
        WHEN COALESCE(p_watch_price_drop, false) AND NOT v_existing.watch_price_drop
          THEN NULL
        ELSE v_existing.last_notified_rent_inr
      END,
      last_known_available_beds = CASE
        WHEN COALESCE(p_watch_availability, false) AND NOT v_existing.watch_availability
          THEN v_effective_beds
        ELSE v_existing.last_known_available_beds
      END,
      updated_at = now()
    WHERE id = v_existing.id;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'active', true,
    'watchPriceDrop', COALESCE(p_watch_price_drop, false),
    'watchAvailability', COALESCE(p_watch_availability, false),
    'baselineRentInr', v_result_baseline
  );
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_room_alert(uuid, boolean, boolean)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.upsert_room_alert(uuid, boolean, boolean)
  TO authenticated;

-- 6. RPC: remove a seeker's own room alert.
CREATE OR REPLACE FUNCTION public.remove_room_alert(p_room_option_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_deleted integer := 0;
BEGIN
  IF v_uid IS NULL OR NOT public.hh_session_active() THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  DELETE FROM public.room_alerts
  WHERE user_id = v_uid AND room_option_id = p_room_option_id;

  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted > 0;
END;
$$;

REVOKE ALL ON FUNCTION public.remove_room_alert(uuid)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.remove_room_alert(uuid)
  TO authenticated;

-- 7. RPC: list the authenticated seeker's own room alerts safely.
-- Never leaks private rent or bed counts when a property becomes non-public.
CREATE OR REPLACE FUNCTION public.list_my_room_alerts()
RETURNS TABLE (
  id uuid,
  property_id uuid,
  room_option_id uuid,
  property_title text,
  room_label text,
  watch_price_drop boolean,
  watch_availability boolean,
  baseline_rent_inr integer,
  current_rent_inr integer,
  current_available_beds integer,
  is_publicly_available boolean,
  last_notified_at timestamptz,
  created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    ra.id,
    ra.property_id,
    ra.room_option_id,
    CASE
      WHEN p.status = 'approved'::text AND p.is_available = true AND p.archived_at IS NULL
        THEN p.title
      ELSE 'Listing currently unavailable'
    END AS property_title,
    CASE
      WHEN p.status = 'approved'::text AND p.is_available = true AND p.archived_at IS NULL
           AND ro.archived_at IS NULL
        THEN ro.label
      ELSE 'Watched room option'
    END AS room_label,
    ra.watch_price_drop,
    ra.watch_availability,
    ra.baseline_rent_inr,
    CASE
      WHEN p.status = 'approved'::text AND p.is_available = true AND p.archived_at IS NULL
           AND ro.archived_at IS NULL
        THEN ro.monthly_rent_inr
      ELSE NULL
    END AS current_rent_inr,
    CASE
      WHEN p.status = 'approved'::text AND p.is_available = true AND p.archived_at IS NULL
           AND ro.archived_at IS NULL
        THEN CASE WHEN ro.is_available AND ro.available_beds > 0 THEN ro.available_beds ELSE 0 END
      ELSE NULL
    END AS current_available_beds,
    (
      p.status = 'approved'::text
      AND p.is_available = true
      AND p.archived_at IS NULL
      AND ro.archived_at IS NULL
    ) AS is_publicly_available,
    ra.last_notified_at,
    ra.created_at
  FROM public.room_alerts ra
  JOIN public.properties p ON p.id = ra.property_id
  JOIN public.room_options ro ON ro.id = ra.room_option_id
  WHERE ra.user_id = auth.uid()
    AND public.hh_session_active()
  ORDER BY ra.created_at DESC
  LIMIT 20;
$$;

REVOKE ALL ON FUNCTION public.list_my_room_alerts()
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_my_room_alerts()
  TO authenticated;

-- 8. Internal evaluator: emits deduplicated in-app notifications ONLY when
-- the property & room option are publicly eligible.
CREATE OR REPLACE FUNCTION public.emit_room_alerts_for_room(p_room_option_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_room record;
  v_prop record;
  v_effective_beds integer;
  v_alert record;
  v_seeker_active boolean;
  v_did_notify boolean;
BEGIN
  SELECT ro.id, ro.property_id, ro.label, ro.monthly_rent_inr,
         ro.available_beds, ro.is_available, ro.archived_at
    INTO v_room
  FROM public.room_options ro
  WHERE ro.id = p_room_option_id;

  IF NOT FOUND OR v_room.archived_at IS NOT NULL THEN
    RETURN;
  END IF;

  SELECT p.id, p.title, p.status, p.is_available, p.archived_at
    INTO v_prop
  FROM public.properties p
  WHERE p.id = v_room.property_id;

  -- Never notify or leak prices/beds for draft, pending, rejected, suspended, or archived listings.
  IF NOT FOUND
     OR v_prop.status IS DISTINCT FROM 'approved'
     OR v_prop.is_available IS NOT TRUE
     OR v_prop.archived_at IS NOT NULL THEN
    RETURN;
  END IF;

  v_effective_beds := CASE
    WHEN v_room.is_available AND v_room.available_beds > 0
      THEN v_room.available_beds
    ELSE 0
  END;

  FOR v_alert IN
    SELECT ra.*
    FROM public.room_alerts ra
    WHERE ra.room_option_id = v_room.id
    FOR UPDATE
  LOOP
    SELECT EXISTS (
      SELECT 1
      FROM public.profiles pr
      WHERE pr.id = v_alert.user_id
        AND pr.role = 'seeker'::text
        AND pr.is_active = true
        AND pr.deleted_at IS NULL
    ) INTO v_seeker_active;

    IF NOT v_seeker_active THEN
      CONTINUE;
    END IF;

    v_did_notify := false;

    -- Price-drop notification: strictly lower than last observed eligible baseline.
    -- When rent increases (e.g. 6500 -> 7000), baseline updates to 7000 and
    -- last_notified_rent_inr resets to NULL so a future 7000 -> 6500 drop notifies again.
    IF v_alert.watch_price_drop
       AND v_room.monthly_rent_inr < v_alert.baseline_rent_inr
       AND (
         v_alert.last_notified_rent_inr IS NULL
         OR v_room.monthly_rent_inr < v_alert.last_notified_rent_inr
       ) THEN
      INSERT INTO public.notifications (
        user_id, type, title, body, entity_type, entity_id
      ) VALUES (
        v_alert.user_id,
        'price_drop',
        'Price drop: ' || v_room.label,
        v_prop.title || ' lowered monthly rent for ' || v_room.label
          || ' from ₹' || v_alert.baseline_rent_inr::text
          || ' to ₹' || v_room.monthly_rent_inr::text
          || ' (saving ₹' || (v_alert.baseline_rent_inr - v_room.monthly_rent_inr)::text || '/month).',
        'property',
        v_prop.id
      );

      UPDATE public.room_alerts
      SET
        baseline_rent_inr = v_room.monthly_rent_inr,
        last_notified_rent_inr = v_room.monthly_rent_inr,
        last_notified_at = now(),
        updated_at = now()
      WHERE id = v_alert.id;

      v_did_notify := true;
    ELSIF v_room.monthly_rent_inr > v_alert.baseline_rent_inr THEN
      UPDATE public.room_alerts
      SET
        baseline_rent_inr = v_room.monthly_rent_inr,
        last_notified_rent_inr = NULL,
        updated_at = now()
      WHERE id = v_alert.id;
    END IF;

    -- Availability alert: ONLY on 0 -> positive transition.
    IF v_alert.watch_availability
       AND v_alert.last_known_available_beds = 0
       AND v_effective_beds > 0 THEN
      INSERT INTO public.notifications (
        user_id, type, title, body, entity_type, entity_id
      ) VALUES (
        v_alert.user_id,
        'availability_alert',
        'Bed available: ' || v_room.label,
        v_prop.title || ' now has ' || v_effective_beds::text
          || CASE WHEN v_effective_beds = 1 THEN ' bed' ELSE ' beds' END
          || ' available for ' || v_room.label || '.',
        'property',
        v_prop.id
      );

      v_did_notify := true;
    END IF;

    -- Always sync last_known_available_beds so positive -> positive never repeats
    -- and positive -> 0 -> positive re-arms cleanly.
    IF v_alert.last_known_available_beds IS DISTINCT FROM v_effective_beds
       OR v_did_notify THEN
      UPDATE public.room_alerts
      SET
        last_known_available_beds = v_effective_beds,
        last_notified_at = CASE WHEN v_did_notify THEN now() ELSE last_notified_at END,
        updated_at = now()
      WHERE id = v_alert.id;
    END IF;
  END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public.emit_room_alerts_for_room(uuid)
  FROM PUBLIC, anon, authenticated;

-- 9. Triggers for room_options safe updates and property re-approval/reactivation.
CREATE OR REPLACE FUNCTION public.trg_room_options_emit_alerts()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM public.emit_room_alerts_for_room(NEW.id);
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.trg_room_options_emit_alerts()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_95_room_options_emit_alerts ON public.room_options;
CREATE TRIGGER trg_95_room_options_emit_alerts
  AFTER UPDATE OF monthly_rent_inr, available_beds, is_available, archived_at
  ON public.room_options
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_room_options_emit_alerts();

CREATE OR REPLACE FUNCTION public.trg_properties_emit_room_alerts()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_room_id uuid;
BEGIN
  IF NEW.status = 'approved'::text
     AND NEW.is_available = true
     AND NEW.archived_at IS NULL
     AND (
       OLD.status IS DISTINCT FROM NEW.status
       OR OLD.is_available IS DISTINCT FROM NEW.is_available
       OR OLD.archived_at IS DISTINCT FROM NEW.archived_at
     ) THEN
    FOR v_room_id IN
      SELECT ro.id
      FROM public.room_options ro
      WHERE ro.property_id = NEW.id
        AND ro.archived_at IS NULL
    LOOP
      PERFORM public.emit_room_alerts_for_room(v_room_id);
    END LOOP;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.trg_properties_emit_room_alerts()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_95_properties_emit_room_alerts ON public.properties;
CREATE TRIGGER trg_95_properties_emit_room_alerts
  AFTER UPDATE OF status, is_available, archived_at
  ON public.properties
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_properties_emit_room_alerts();

COMMIT;
