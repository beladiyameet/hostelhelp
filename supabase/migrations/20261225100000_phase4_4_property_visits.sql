-- =============================================================================
-- Migration 27 (Phase 4.4 — Proposed, NOT yet applied to dev DB):
-- Secure Property Visit Scheduling, Rescheduling & In-App Reminders
-- =============================================================================
-- Additive only. Preserves all 26 historical migrations and existing data.
-- Enforces IST (Asia/Kolkata) operating hours 09:00-20:00 (30-min slots),
-- 2h lead time, 30-day window, max 5 active visits per seeker, max 1 active
-- visit per (seeker, property), and concurrent owner/seeker double-booking
-- prevention using deterministic advisory transaction locks.
-- =============================================================================

BEGIN;

-- 1. Extend public.notifications type constraint for visit events & reminders.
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
    'system'::text
  ]));

-- 2. Main appointments table.
CREATE TABLE IF NOT EXISTS public.property_visits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id uuid NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  seeker_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'requested',
  scheduled_start timestamptz NOT NULL,
  scheduled_end timestamptz NOT NULL,
  seeker_message text,
  response_note text,
  schedule_version integer NOT NULL DEFAULT 1,
  -- Pending alternative / reschedule proposal (one outstanding at a time)
  proposed_start timestamptz,
  proposed_end timestamptz,
  proposed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  proposed_note text,
  proposed_at timestamptz,
  -- Lifecycle audit columns
  confirmed_at timestamptz,
  cancelled_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  cancelled_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT chk_property_visits_status
    CHECK (status = ANY (ARRAY[
      'requested'::text,
      'alternative_proposed'::text,
      'confirmed'::text,
      'declined'::text,
      'cancelled'::text,
      'expired'::text,
      'completed'::text
    ])),
  CONSTRAINT chk_property_visits_duration_30m
    CHECK (scheduled_end = scheduled_start + interval '30 minutes'),
  CONSTRAINT chk_property_visits_proposal_pair
    CHECK (
      (proposed_start IS NULL AND proposed_end IS NULL AND proposed_by IS NULL)
      OR (proposed_start IS NOT NULL AND proposed_end = proposed_start + interval '30 minutes' AND proposed_by IS NOT NULL)
    ),
  CONSTRAINT chk_property_visits_message_len
    CHECK (seeker_message IS NULL OR char_length(seeker_message) <= 500),
  CONSTRAINT chk_property_visits_note_len
    CHECK (response_note IS NULL OR char_length(response_note) <= 500),
  CONSTRAINT chk_property_visits_prop_note_len
    CHECK (proposed_note IS NULL OR char_length(proposed_note) <= 500),
  CONSTRAINT chk_property_visits_distinct_parties
    CHECK (seeker_id <> owner_id),
  CONSTRAINT chk_property_visits_version_pos
    CHECK (schedule_version >= 1)
);

CREATE INDEX IF NOT EXISTS idx_property_visits_seeker_status
  ON public.property_visits (seeker_id, status, scheduled_start);

CREATE INDEX IF NOT EXISTS idx_property_visits_owner_status
  ON public.property_visits (owner_id, status, scheduled_start);

CREATE INDEX IF NOT EXISTS idx_property_visits_property_active
  ON public.property_visits (property_id, seeker_id)
  WHERE status IN ('requested', 'alternative_proposed', 'confirmed');

CREATE INDEX IF NOT EXISTS idx_property_visits_confirmed_window
  ON public.property_visits (scheduled_start)
  WHERE status = 'confirmed';

-- 3. Immutable transition history.
CREATE TABLE IF NOT EXISTS public.property_visit_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id uuid NOT NULL REFERENCES public.property_visits(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  action text NOT NULL,
  from_status text,
  to_status text NOT NULL,
  slot_start timestamptz,
  slot_end timestamptz,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_property_visit_history_visit
  ON public.property_visit_history (visit_id, created_at DESC);

-- 4. Deduplicated in-app reminder log.
CREATE TABLE IF NOT EXISTS public.visit_reminders_sent (
  visit_id uuid NOT NULL REFERENCES public.property_visits(id) ON DELETE CASCADE,
  schedule_version integer NOT NULL,
  recipient_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reminder_type text NOT NULL CHECK (reminder_type IN ('24h', '1h')),
  sent_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (visit_id, schedule_version, recipient_id, reminder_type)
);

-- 5. RLS & least-privilege grants (all mutations via SECURITY DEFINER RPCs).
ALTER TABLE public.property_visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.property_visit_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visit_reminders_sent ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS hh_require_active ON public.property_visits;
CREATE POLICY hh_require_active ON public.property_visits
  AS RESTRICTIVE FOR ALL TO authenticated
  USING ((SELECT public.hh_session_active()))
  WITH CHECK ((SELECT public.hh_session_active()));

DROP POLICY IF EXISTS visits_participant_select ON public.property_visits;
CREATE POLICY visits_participant_select ON public.property_visits
  FOR SELECT TO authenticated
  USING (seeker_id = auth.uid() OR owner_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS hh_require_active ON public.property_visit_history;
CREATE POLICY hh_require_active ON public.property_visit_history
  AS RESTRICTIVE FOR ALL TO authenticated
  USING ((SELECT public.hh_session_active()))
  WITH CHECK ((SELECT public.hh_session_active()));

DROP POLICY IF EXISTS visit_history_participant_select ON public.property_visit_history;
CREATE POLICY visit_history_participant_select ON public.property_visit_history
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.property_visits v
    WHERE v.id = property_visit_history.visit_id
      AND (v.seeker_id = auth.uid() OR v.owner_id = auth.uid() OR public.is_admin())
  ));

REVOKE ALL ON TABLE public.property_visits FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.property_visit_history FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.visit_reminders_sent FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.property_visits TO authenticated;
GRANT SELECT ON TABLE public.property_visit_history TO authenticated;

-- 6. Helper: validate a requested/proposed 30-min slot in Asia/Kolkata (IST).
CREATE OR REPLACE FUNCTION public.validate_visit_slot(p_start timestamptz)
RETURNS void
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_local timestamp;
  v_minutes integer;
BEGIN
  IF p_start IS NULL THEN
    RAISE EXCEPTION 'Please choose a valid visit date and time.' USING ERRCODE = '22023';
  END IF;

  IF p_start < now() + interval '2 hours' THEN
    RAISE EXCEPTION 'Visits must be scheduled at least 2 hours in advance.' USING ERRCODE = '22023';
  END IF;

  IF p_start > now() + interval '30 days' THEN
    RAISE EXCEPTION 'Visits can be scheduled up to 30 days in advance.' USING ERRCODE = '22023';
  END IF;

  v_local := p_start AT TIME ZONE 'Asia/Kolkata';

  -- Must start on exact 30-minute boundary (00 or 30, zero seconds).
  IF EXTRACT(SECOND FROM v_local) <> 0
     OR (EXTRACT(MINUTE FROM v_local)::integer % 30) <> 0 THEN
    RAISE EXCEPTION 'Visit times must be on 30-minute intervals.' USING ERRCODE = '22023';
  END IF;

  v_minutes := EXTRACT(HOUR FROM v_local)::integer * 60 + EXTRACT(MINUTE FROM v_local)::integer;

  -- Operating hours: 09:00 to 20:00 IST (latest start 19:30 = 1170 mins).
  IF v_minutes < 540 OR v_minutes > 1170 THEN
    RAISE EXCEPTION 'Visits are available between 9:00 AM and 8:00 PM IST (last slot 7:30 PM).' USING ERRCODE = '22023';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.validate_visit_slot(timestamptz) FROM PUBLIC, anon, authenticated;

-- 7. Deterministic pair locking helper (prevents deadlocks on simultaneous confirmations).
CREATE OR REPLACE FUNCTION public.lock_visit_participants(p_a uuid, p_b uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_first uuid;
  v_second uuid;
BEGIN
  IF p_a < p_b THEN
    v_first := p_a;
    v_second := p_b;
  ELSE
    v_first := p_b;
    v_second := p_a;
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('hh_visit_user:' || v_first::text, 0));
  IF v_second IS DISTINCT FROM v_first THEN
    PERFORM pg_advisory_xact_lock(hashtextextended('hh_visit_user:' || v_second::text, 0));
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.lock_visit_participants(uuid, uuid) FROM PUBLIC, anon, authenticated;

-- 8. Internal: expire stale pending visits & outdated reschedule proposals.
CREATE OR REPLACE FUNCTION public.expire_stale_property_visits()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_expired integer := 0;
BEGIN
  WITH updated AS (
    UPDATE public.property_visits
    SET status = 'expired',
        proposed_start = NULL,
        proposed_end = NULL,
        proposed_by = NULL,
        proposed_note = NULL,
        proposed_at = NULL,
        updated_at = now()
    WHERE status IN ('requested', 'alternative_proposed')
      AND COALESCE(proposed_start, scheduled_start) < now()
    RETURNING id, status
  )
  SELECT count(*)::integer INTO v_expired FROM updated;

  -- Clear outdated reschedule proposals on confirmed visits (preserve confirmed slot!).
  UPDATE public.property_visits
  SET proposed_start = NULL,
      proposed_end = NULL,
      proposed_by = NULL,
      proposed_note = NULL,
      proposed_at = NULL,
      updated_at = now()
  WHERE status = 'confirmed'
    AND proposed_start IS NOT NULL
    AND proposed_start < now();

  RETURN v_expired;
END;
$$;

REVOKE ALL ON FUNCTION public.expire_stale_property_visits() FROM PUBLIC, anon, authenticated;

-- 9. Internal: check for overlapping confirmed slots for owner OR seeker.
CREATE OR REPLACE FUNCTION public.has_visit_conflict(
  p_seeker_id uuid,
  p_owner_id uuid,
  p_start timestamptz,
  p_end timestamptz,
  p_exclude_visit_id uuid DEFAULT NULL
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.property_visits v
    WHERE v.status = 'confirmed'
      AND (p_exclude_visit_id IS NULL OR v.id <> p_exclude_visit_id)
      AND (v.seeker_id = p_seeker_id OR v.owner_id = p_owner_id)
      AND tstzrange(v.scheduled_start, v.scheduled_end, '[)')
          && tstzrange(p_start, p_end, '[)')
  );
$$;

REVOKE ALL ON FUNCTION public.has_visit_conflict(uuid, uuid, timestamptz, timestamptz, uuid) FROM PUBLIC, anon, authenticated;

-- 10. RPC: Seeker requests a property visit.
CREATE OR REPLACE FUNCTION public.request_property_visit(
  p_property_id uuid,
  p_scheduled_start timestamptz,
  p_message text DEFAULT NULL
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
  v_active_count integer;
  v_dup_exists boolean;
  v_end timestamptz;
  v_msg text;
  v_visit_id uuid;
BEGIN
  IF v_uid IS NULL OR NOT public.hh_session_active() THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  SELECT p.role, p.is_active, p.deleted_at
    INTO v_role, v_is_active, v_deleted_at
  FROM public.profiles p
  WHERE p.id = v_uid;

  IF v_role IS DISTINCT FROM 'seeker' OR v_is_active IS NOT TRUE OR v_deleted_at IS NOT NULL THEN
    RAISE EXCEPTION 'Only active stay seekers can request property visits.' USING ERRCODE = '42501';
  END IF;

  PERFORM public.validate_visit_slot(p_scheduled_start);
  v_end := p_scheduled_start + interval '30 minutes';

  v_msg := NULLIF(btrim(COALESCE(p_message, '')), '');
  IF v_msg IS NOT NULL AND char_length(v_msg) > 500 THEN
    RAISE EXCEPTION 'Message must be 500 characters or fewer.' USING ERRCODE = '22023';
  END IF;

  SELECT p.id, p.owner_id, p.title, p.status, p.is_available, p.archived_at
    INTO v_prop
  FROM public.properties p
  WHERE p.id = p_property_id;

  IF NOT FOUND
     OR v_prop.status IS DISTINCT FROM 'approved'
     OR v_prop.is_available IS NOT TRUE
     OR v_prop.archived_at IS NOT NULL THEN
    RAISE EXCEPTION 'This property is not currently eligible for visit requests.' USING ERRCODE = '42501';
  END IF;

  IF v_prop.owner_id = v_uid THEN
    RAISE EXCEPTION 'You cannot schedule a visit to your own property.' USING ERRCODE = '42501';
  END IF;

  -- Serialize seeker mutations atomically.
  PERFORM pg_advisory_xact_lock(hashtextextended('hh_visit_user:' || v_uid::text, 0));
  PERFORM public.expire_stale_property_visits();

  -- Max 1 active visit per (seeker, property).
  SELECT EXISTS (
    SELECT 1 FROM public.property_visits v
    WHERE v.seeker_id = v_uid
      AND v.property_id = p_property_id
      AND v.status IN ('requested', 'alternative_proposed', 'confirmed')
      AND v.scheduled_end > now()
  ) INTO v_dup_exists;

  IF v_dup_exists THEN
    RAISE EXCEPTION 'You already have an active visit request or appointment for this property.' USING ERRCODE = '23505';
  END IF;

  -- Max 5 active visits per seeker.
  SELECT count(*)::integer
    INTO v_active_count
  FROM public.property_visits v
  WHERE v.seeker_id = v_uid
    AND v.status IN ('requested', 'alternative_proposed', 'confirmed')
    AND v.scheduled_end > now();

  IF v_active_count >= 5 THEN
    RAISE EXCEPTION 'You can have at most 5 active visits at a time.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.property_visits (
    property_id, seeker_id, owner_id, status, scheduled_start, scheduled_end, seeker_message
  ) VALUES (
    v_prop.id, v_uid, v_prop.owner_id, 'requested', p_scheduled_start, v_end, v_msg
  ) RETURNING id INTO v_visit_id;

  INSERT INTO public.property_visit_history (
    visit_id, actor_id, action, from_status, to_status, slot_start, slot_end, note
  ) VALUES (
    v_visit_id, v_uid, 'request', NULL, 'requested', p_scheduled_start, v_end, v_msg
  );

  INSERT INTO public.notifications (user_id, type, title, body, entity_type, entity_id)
  VALUES (
    v_prop.owner_id,
    'visit_update',
    'New visit request: ' || v_prop.title,
    'A stay seeker requested a 30-minute visit on '
      || to_char(p_scheduled_start AT TIME ZONE 'Asia/Kolkata', 'DD Mon YYYY, HH12:MI AM') || ' IST.',
    'property',
    v_prop.id
  );

  RETURN jsonb_build_object('ok', true, 'visitId', v_visit_id, 'status', 'requested');
END;
$$;

REVOKE ALL ON FUNCTION public.request_property_visit(uuid, timestamptz, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_property_visit(uuid, timestamptz, text) TO authenticated;

-- 11. RPC: Owner or Seeker responds to a visit (accept/decline/propose_alternative/cancel/complete).
CREATE OR REPLACE FUNCTION public.respond_property_visit(
  p_visit_id uuid,
  p_action text,
  p_proposed_start timestamptz DEFAULT NULL,
  p_note text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_visit record;
  v_prop record;
  v_other_id uuid;
  v_note text;
  v_new_start timestamptz;
  v_new_end timestamptz;
  v_old_status text;
  v_new_status text;
  v_new_version integer;
  v_notif_title text;
  v_notif_body text;
BEGIN
  IF v_uid IS NULL OR NOT public.hh_session_active() THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  v_note := NULLIF(btrim(COALESCE(p_note, '')), '');
  IF v_note IS NOT NULL AND char_length(v_note) > 500 THEN
    RAISE EXCEPTION 'Note must be 500 characters or fewer.' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_visit FROM public.property_visits WHERE id = p_visit_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Visit appointment not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_uid IS DISTINCT FROM v_visit.seeker_id AND v_uid IS DISTINCT FROM v_visit.owner_id THEN
    RAISE EXCEPTION 'You are not authorized to manage this visit.' USING ERRCODE = '42501';
  END IF;

  -- Lock both participants in deterministic UUID order to prevent double-booking deadlocks.
  PERFORM public.lock_visit_participants(v_visit.seeker_id, v_visit.owner_id);
  PERFORM public.expire_stale_property_visits();

  -- Re-fetch after locking.
  SELECT * INTO v_visit FROM public.property_visits WHERE id = p_visit_id FOR UPDATE;
  SELECT p.id, p.title, p.owner_id, p.status, p.is_available, p.archived_at
    INTO v_prop
  FROM public.properties p
  WHERE p.id = v_visit.property_id;

  v_old_status := v_visit.status;
  v_other_id := CASE WHEN v_uid = v_visit.owner_id THEN v_visit.seeker_id ELSE v_visit.owner_id END;
  v_new_version := v_visit.schedule_version;

  IF p_action = 'accept' THEN
    IF v_visit.status = 'requested' THEN
      IF v_uid IS DISTINCT FROM v_visit.owner_id THEN
        RAISE EXCEPTION 'Only the property owner can confirm an initial visit request.' USING ERRCODE = '42501';
      END IF;
      IF v_prop.status IS DISTINCT FROM 'approved' OR v_prop.is_available IS NOT TRUE OR v_prop.archived_at IS NOT NULL THEN
        RAISE EXCEPTION 'This property is no longer eligible for visit confirmation.' USING ERRCODE = '42501';
      END IF;
      v_new_start := v_visit.scheduled_start;
      v_new_end := v_visit.scheduled_end;
      PERFORM public.validate_visit_slot(v_new_start);
    ELSIF v_visit.status = 'alternative_proposed' OR (v_visit.status = 'confirmed' AND v_visit.proposed_start IS NOT NULL) THEN
      IF v_visit.proposed_by = v_uid THEN
        RAISE EXCEPTION 'You cannot accept your own proposed time.' USING ERRCODE = '42501';
      END IF;
      v_new_start := v_visit.proposed_start;
      v_new_end := v_visit.proposed_end;
      PERFORM public.validate_visit_slot(v_new_start);
      IF v_visit.status = 'confirmed' THEN
        v_new_version := v_visit.schedule_version + 1;
      END IF;
    ELSE
      RAISE EXCEPTION 'This visit cannot be accepted in its current state.' USING ERRCODE = '22023';
    END IF;

    IF public.has_visit_conflict(v_visit.seeker_id, v_visit.owner_id, v_new_start, v_new_end, v_visit.id) THEN
      RAISE EXCEPTION 'This time conflicts with an existing confirmed visit. Please propose another slot.' USING ERRCODE = '23P01';
    END IF;

    v_new_status := 'confirmed';
    UPDATE public.property_visits
    SET status = 'confirmed',
        scheduled_start = v_new_start,
        scheduled_end = v_new_end,
        schedule_version = v_new_version,
        proposed_start = NULL,
        proposed_end = NULL,
        proposed_by = NULL,
        proposed_note = NULL,
        proposed_at = NULL,
        response_note = COALESCE(v_note, response_note),
        confirmed_at = COALESCE(confirmed_at, now()),
        updated_at = now()
    WHERE id = v_visit.id;

    v_notif_title := 'Visit confirmed: ' || v_prop.title;
    v_notif_body := 'Your 30-minute visit is confirmed for '
      || to_char(v_new_start AT TIME ZONE 'Asia/Kolkata', 'DD Mon YYYY, HH12:MI AM') || ' IST.';

  ELSIF p_action = 'propose_alternative' THEN
    IF v_visit.status NOT IN ('requested', 'alternative_proposed', 'confirmed') THEN
      RAISE EXCEPTION 'Cannot propose a new time for this visit.' USING ERRCODE = '22023';
    END IF;
    IF v_visit.status = 'confirmed' AND v_visit.scheduled_end <= now() THEN
      RAISE EXCEPTION 'Cannot reschedule a visit that has already ended.' USING ERRCODE = '22023';
    END IF;
    PERFORM public.validate_visit_slot(p_proposed_start);
    v_new_start := p_proposed_start;
    v_new_end := p_proposed_start + interval '30 minutes';
    -- Keep status='confirmed' during reschedule proposals so original slot stays protected!
    v_new_status := CASE WHEN v_visit.status = 'confirmed' THEN 'confirmed' ELSE 'alternative_proposed' END;

    UPDATE public.property_visits
    SET status = v_new_status,
        proposed_start = v_new_start,
        proposed_end = v_new_end,
        proposed_by = v_uid,
        proposed_note = v_note,
        proposed_at = now(),
        updated_at = now()
    WHERE id = v_visit.id;

    v_notif_title := CASE WHEN v_visit.status = 'confirmed' THEN 'Reschedule proposed: ' ELSE 'Alternative time proposed: ' END || v_prop.title;
    v_notif_body := 'A new visit time was proposed: '
      || to_char(v_new_start AT TIME ZONE 'Asia/Kolkata', 'DD Mon YYYY, HH12:MI AM') || ' IST.';

  ELSIF p_action = 'decline' THEN
    IF v_visit.status = 'requested' AND v_uid = v_visit.owner_id THEN
      v_new_status := 'declined';
      UPDATE public.property_visits
      SET status = 'declined', response_note = v_note, updated_at = now()
      WHERE id = v_visit.id;
      v_notif_title := 'Visit request declined: ' || v_prop.title;
      v_notif_body := 'The owner could not confirm your requested visit time.';
    ELSIF v_visit.status = 'alternative_proposed' AND v_visit.proposed_by IS DISTINCT FROM v_uid THEN
      v_new_status := 'declined';
      UPDATE public.property_visits
      SET status = 'declined',
          proposed_start = NULL, proposed_end = NULL, proposed_by = NULL, proposed_note = NULL, proposed_at = NULL,
          response_note = v_note, updated_at = now()
      WHERE id = v_visit.id;
      v_notif_title := 'Alternative time declined: ' || v_prop.title;
      v_notif_body := 'The proposed alternative visit time was declined.';
    ELSIF v_visit.status = 'confirmed' AND v_visit.proposed_start IS NOT NULL AND v_visit.proposed_by IS DISTINCT FROM v_uid THEN
      -- Preserve original confirmed appointment when reschedule proposal is declined!
      v_new_status := 'confirmed';
      UPDATE public.property_visits
      SET proposed_start = NULL, proposed_end = NULL, proposed_by = NULL, proposed_note = NULL, proposed_at = NULL,
          updated_at = now()
      WHERE id = v_visit.id;
      v_notif_title := 'Reschedule declined: ' || v_prop.title;
      v_notif_body := 'The original confirmed visit time remains unchanged.';
    ELSE
      RAISE EXCEPTION 'Cannot decline this visit in its current state.' USING ERRCODE = '22023';
    END IF;

  ELSIF p_action = 'cancel' THEN
    IF v_visit.status NOT IN ('requested', 'alternative_proposed', 'confirmed') THEN
      RAISE EXCEPTION 'This visit cannot be cancelled in its current state.' USING ERRCODE = '22023';
    END IF;
    v_new_status := 'cancelled';
    UPDATE public.property_visits
    SET status = 'cancelled',
        proposed_start = NULL, proposed_end = NULL, proposed_by = NULL, proposed_note = NULL, proposed_at = NULL,
        cancelled_by = v_uid, cancelled_at = now(), response_note = COALESCE(v_note, response_note), updated_at = now()
    WHERE id = v_visit.id;
    v_notif_title := 'Visit cancelled: ' || v_prop.title;
    v_notif_body := 'The scheduled visit was cancelled.';

  ELSIF p_action = 'complete' THEN
    IF v_uid IS DISTINCT FROM v_visit.owner_id THEN
      RAISE EXCEPTION 'Only the property owner can record visit completion.' USING ERRCODE = '42501';
    END IF;
    IF v_visit.status <> 'confirmed' THEN
      RAISE EXCEPTION 'Only confirmed visits can be marked completed.' USING ERRCODE = '22023';
    END IF;
    IF now() < v_visit.scheduled_end THEN
      RAISE EXCEPTION 'A visit can only be marked completed after it ends.' USING ERRCODE = '22023';
    END IF;
    v_new_status := 'completed';
    UPDATE public.property_visits
    SET status = 'completed', completed_at = now(), updated_at = now()
    WHERE id = v_visit.id;
    v_notif_title := 'Visit marked completed: ' || v_prop.title;
    v_notif_body := 'The owner recorded your visit as completed.';

  ELSE
    RAISE EXCEPTION 'Unsupported visit action.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.property_visit_history (
    visit_id, actor_id, action, from_status, to_status, slot_start, slot_end, note
  ) VALUES (
    v_visit.id, v_uid, p_action, v_old_status, v_new_status,
    COALESCE(v_new_start, v_visit.scheduled_start),
    COALESCE(v_new_end, v_visit.scheduled_end),
    v_note
  );

  INSERT INTO public.notifications (user_id, type, title, body, entity_type, entity_id)
  VALUES (v_other_id, 'visit_update', v_notif_title, v_notif_body, 'property', v_prop.id);

  RETURN jsonb_build_object(
    'ok', true,
    'visitId', v_visit.id,
    'status', v_new_status,
    'scheduleVersion', v_new_version
  );
END;
$$;

REVOKE ALL ON FUNCTION public.respond_property_visit(uuid, text, timestamptz, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.respond_property_visit(uuid, text, timestamptz, text) TO authenticated;

-- 12. On-access deduplicated in-app reminder processor (no paid scheduler/pg_cron).
CREATE OR REPLACE FUNCTION public.process_due_visit_reminders()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_visit record;
  v_rtype text;
  v_sent integer := 0;
  v_inserted integer;
  v_recipient uuid;
BEGIN
  IF v_uid IS NULL OR NOT public.hh_session_active() THEN
    RETURN 0;
  END IF;

  PERFORM public.expire_stale_property_visits();

  FOR v_visit IN
    SELECT v.id, v.property_id, v.seeker_id, v.owner_id, v.scheduled_start, v.schedule_version, p.title
    FROM public.property_visits v
    JOIN public.properties p ON p.id = v.property_id
    WHERE v.status = 'confirmed'
      AND (v.seeker_id = v_uid OR v.owner_id = v_uid)
      AND v.scheduled_start > now()
      AND v.scheduled_start <= now() + interval '24 hours'
    ORDER BY v.scheduled_start ASC
    LIMIT 20
  LOOP
    -- Choose the most relevant active window (1h takes precedence over 24h if < 1h away).
    IF v_visit.scheduled_start <= now() + interval '1 hour' THEN
      v_rtype := '1h';
    ELSE
      v_rtype := '24h';
    END IF;

    FOREACH v_recipient IN ARRAY ARRAY[v_visit.seeker_id, v_visit.owner_id] LOOP
      INSERT INTO public.visit_reminders_sent (visit_id, schedule_version, recipient_id, reminder_type)
      VALUES (v_visit.id, v_visit.schedule_version, v_recipient, v_rtype)
      ON CONFLICT DO NOTHING;

      GET DIAGNOSTICS v_inserted = ROW_COUNT;
      IF v_inserted = 1 THEN
        INSERT INTO public.notifications (user_id, type, title, body, entity_type, entity_id)
        VALUES (
          v_recipient,
          'visit_reminder',
          CASE WHEN v_rtype = '1h' THEN 'Visit in 1 hour: ' ELSE 'Upcoming visit (24h): ' END || v_visit.title,
          'Reminder: your confirmed visit is scheduled for '
            || to_char(v_visit.scheduled_start AT TIME ZONE 'Asia/Kolkata', 'DD Mon YYYY, HH12:MI AM') || ' IST.',
          'property',
          v_visit.property_id
        );
        v_sent := v_sent + 1;
      END IF;
    END LOOP;
  END LOOP;

  RETURN v_sent;
END;
$$;

REVOKE ALL ON FUNCTION public.process_due_visit_reminders() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.process_due_visit_reminders() TO authenticated;

-- 13. Participant-only bounded listing RPC.
CREATE OR REPLACE FUNCTION public.list_my_property_visits(p_limit integer DEFAULT 50)
RETURNS TABLE (
  id uuid,
  property_id uuid,
  property_title text,
  property_locality text,
  city_name text,
  seeker_id uuid,
  owner_id uuid,
  status text,
  scheduled_start timestamptz,
  scheduled_end timestamptz,
  schedule_version integer,
  seeker_message text,
  response_note text,
  proposed_start timestamptz,
  proposed_end timestamptz,
  proposed_by uuid,
  proposed_note text,
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    v.id,
    v.property_id,
    p.title AS property_title,
    p.locality AS property_locality,
    c.name AS city_name,
    v.seeker_id,
    v.owner_id,
    v.status,
    v.scheduled_start,
    v.scheduled_end,
    v.schedule_version,
    v.seeker_message,
    v.response_note,
    v.proposed_start,
    v.proposed_end,
    v.proposed_by,
    v.proposed_note,
    v.created_at,
    v.updated_at
  FROM public.property_visits v
  JOIN public.properties p ON p.id = v.property_id
  JOIN public.cities c ON c.id = p.city_id
  WHERE (v.seeker_id = auth.uid() OR v.owner_id = auth.uid())
    AND public.hh_session_active()
  ORDER BY
    CASE WHEN v.status IN ('requested', 'alternative_proposed', 'confirmed') THEN 0 ELSE 1 END,
    v.scheduled_start ASC
  LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 50), 100));
$$;

REVOKE ALL ON FUNCTION public.list_my_property_visits(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_my_property_visits(integer) TO authenticated;

COMMIT;
