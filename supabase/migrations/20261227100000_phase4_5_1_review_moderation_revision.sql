-- =============================================================================
-- Migration 29 (Phase 4.5.1 — Proposed, NOT yet applied to dev DB):
-- Optimistic Concurrency / Stale Moderation Safeguard for Reviews & Replies
-- =============================================================================
-- Additive only. Preserves all 28 historical migrations and existing data.
-- Adds monotonic bigint revision counters to property_reviews & review_replies,
-- introduces manage_property_review_v2 requiring exact expected_revision on
-- moderate_review / moderate_reply, and blocks legacy unversioned moderation.
-- =============================================================================

BEGIN;

-- 1. Add monotonic revision columns (existing rows default to 1).
ALTER TABLE hh_access.property_reviews
  ADD COLUMN IF NOT EXISTS revision bigint NOT NULL DEFAULT 1
  CHECK (revision >= 1);

ALTER TABLE hh_access.review_replies
  ADD COLUMN IF NOT EXISTS revision bigint NOT NULL DEFAULT 1
  CHECK (revision >= 1);

-- 2. Trigger: automatically increment revision on every content/status mutation
-- so any edit, withdrawal, or moderation invalidates older inspected versions.
CREATE OR REPLACE FUNCTION hh_access.bump_review_revision()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.body IS DISTINCT FROM OLD.body
     OR NEW.status IS DISTINCT FROM OLD.status
     OR (TG_TABLE_NAME = 'property_reviews' AND (
       to_jsonb(NEW)->'rating' IS DISTINCT FROM to_jsonb(OLD)->'rating'
       OR to_jsonb(NEW)->'attended' IS DISTINCT FROM to_jsonb(OLD)->'attended'
     )) THEN
    NEW.revision := OLD.revision + 1;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION hh_access.bump_review_revision() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_bump_property_review_revision ON hh_access.property_reviews;
CREATE TRIGGER trg_bump_property_review_revision
  BEFORE UPDATE ON hh_access.property_reviews
  FOR EACH ROW EXECUTE FUNCTION hh_access.bump_review_revision();

DROP TRIGGER IF EXISTS trg_bump_review_reply_revision ON hh_access.review_replies;
CREATE TRIGGER trg_bump_review_reply_revision
  BEFORE UPDATE ON hh_access.review_replies
  FOR EACH ROW EXECUTE FUNCTION hh_access.bump_review_revision();

-- 3. Extend list_portal_property_reviews to emit exact text revision tokens
-- (backward compatible: strictly adds revision and reply_revision fields).
CREATE OR REPLACE FUNCTION public.list_portal_property_reviews(
  p_queue text DEFAULT 'all',
  p_page integer DEFAULT 1
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_role text;
  v_offset integer := (least(greatest(coalesce(p_page,1),1),1000)-1)*20;
  v_items jsonb;
  v_eligible jsonb := '[]'::jsonb;
BEGIN
  IF public.hh_session_active() IS NOT TRUE THEN RAISE insufficient_privilege; END IF;
  SELECT role INTO v_role FROM public.profiles WHERE id=v_actor AND is_active AND deleted_at IS NULL;
  IF v_role='admin' THEN
    IF public.is_admin() IS NOT TRUE THEN RAISE insufficient_privilege; END IF;
  ELSIF v_role IS NULL OR v_role NOT IN ('seeker','owner') THEN RAISE insufficient_privilege;
  END IF;

  IF v_role='seeker' THEN
    SELECT coalesce(jsonb_agg(to_jsonb(e)),'[]'::jsonb) INTO v_eligible FROM (
      SELECT p.id AS property_id, p.title FROM public.properties p
      WHERE EXISTS (SELECT FROM public.property_visits v WHERE v.property_id=p.id AND v.seeker_id=v_actor
        AND v.status IN ('confirmed','completed') AND v.scheduled_end<=now())
      AND NOT EXISTS (SELECT FROM hh_access.property_reviews r WHERE r.property_id=p.id AND r.seeker_id=v_actor)
      AND hh_access.review_listing_public(p.id)
      ORDER BY p.title, p.id LIMIT 21 OFFSET v_offset
    ) e;
  END IF;

  SELECT coalesce(jsonb_agg(to_jsonb(item) ORDER BY item.updated_at DESC, item.id DESC),'[]'::jsonb) INTO v_items
  FROM (
    SELECT r.id, r.property_id, p.title, r.rating, r.body, r.status, r.updated_at,
      r.revision::text AS revision,
      CASE WHEN v_role='admin' OR (v_role='owner' AND q.owner_id=v_actor) OR
         (q.owner_id=p.owner_id AND q.status='published' AND EXISTS(SELECT FROM hh_access.eligible_published_reviews e WHERE e.id=r.id))
         THEN q.body END AS reply,
      CASE WHEN v_role='admin' OR (v_role='owner' AND q.owner_id=v_actor) THEN q.status END AS reply_status,
      CASE WHEN v_role='admin' OR (v_role='owner' AND q.owner_id=v_actor) THEN q.revision::text END AS reply_revision,
      CASE WHEN v_role='owner' THEN (SELECT to_jsonb(s) FROM public.list_property_rating_summaries(ARRAY[r.property_id]) s) END AS summary,
      CASE WHEN v_role='admin' THEN (SELECT coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
        SELECT rr.id, rr.category, rr.created_at FROM hh_access.review_reports rr
        WHERE rr.review_id=r.id AND rr.resolved_at IS NULL ORDER BY rr.created_at, rr.id LIMIT 20
      ) x) END AS reports,
      CASE WHEN v_role='admin' OR v_role='seeker' THEN (SELECT coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
        SELECT m.subject, m.decision, m.reason, m.created_at FROM hh_access.review_moderation m
        WHERE m.review_id=r.id AND (v_role='admin' OR m.subject='review') ORDER BY m.id DESC LIMIT 10
      ) x) END AS history,
      EXISTS(SELECT FROM hh_access.eligible_published_reviews e WHERE e.id=r.id) AS is_public
    FROM hh_access.property_reviews r
    JOIN public.properties p ON p.id=r.property_id
    LEFT JOIN hh_access.review_replies q ON q.review_id=r.id
    WHERE (v_role='seeker' AND r.seeker_id=v_actor)
       OR (v_role='owner' AND p.owner_id=v_actor AND EXISTS(SELECT FROM hh_access.eligible_published_reviews e WHERE e.id=r.id))
       OR (v_role='admin' AND (
         p_queue='all' OR (p_queue='pending' AND r.status='pending') OR (p_queue='replies' AND q.status='pending') OR
         (p_queue='reports' AND EXISTS(SELECT FROM hh_access.review_reports rr WHERE rr.review_id=r.id AND rr.resolved_at IS NULL))
       ))
    ORDER BY r.updated_at DESC, r.id DESC LIMIT 21 OFFSET v_offset
  ) item;
  RETURN jsonb_build_object('items', v_items, 'eligible', v_eligible);
END $$;

-- 4. Version-enforced moderation RPC (atomic row lock + revision check).
CREATE OR REPLACE FUNCTION public.manage_property_review_v2(
  p_operation text,
  p_target uuid,
  p_rating integer DEFAULT NULL,
  p_body text DEFAULT NULL,
  p_attended boolean DEFAULT NULL,
  p_choice text DEFAULT NULL,
  p_expected_revision bigint DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_text text := regexp_replace(p_body,'^[[:space:]]+|[[:space:]]+$','','g');
  v_review hh_access.property_reviews%rowtype;
  v_reply hh_access.review_replies%rowtype;
  v_owner uuid;
  v_status text;
  v_subject text;
BEGIN
  IF p_operation NOT IN ('moderate_review','moderate_reply') THEN
    RETURN public.manage_property_review(p_operation, p_target, p_rating, p_body, p_attended, p_choice);
  END IF;

  -- Authorize active, recently authenticated administrator BEFORE reading or locking records.
  IF public.hh_session_active() IS NOT TRUE
     OR public.is_admin() IS NOT TRUE
     OR public.account_security_recent() IS NOT TRUE THEN
    RAISE insufficient_privilege;
  END IF;

  IF p_expected_revision IS NULL OR p_expected_revision < 1 THEN
    RAISE EXCEPTION USING ERRCODE = '40001',
      MESSAGE = 'This review or reply has changed since you opened it. Refresh and inspect the updated content before moderating.';
  END IF;

  IF v_text IS NULL OR char_length(v_text) NOT BETWEEN 5 AND 500 THEN
    RAISE invalid_parameter_value;
  END IF;

  -- Consistent lock ordering: parent review row first, then reply row.
  SELECT * INTO v_review FROM hh_access.property_reviews WHERE id = p_target FOR UPDATE;
  IF NOT FOUND THEN RAISE insufficient_privilege; END IF;
  SELECT owner_id INTO v_owner FROM public.properties WHERE id = v_review.property_id FOR SHARE;

  IF p_operation = 'moderate_review' THEN
    IF v_review.revision IS DISTINCT FROM p_expected_revision THEN
      RAISE EXCEPTION USING ERRCODE = '40001',
        MESSAGE = 'This review or reply has changed since you opened it. Refresh and inspect the updated content before moderating.';
    END IF;
    v_subject := 'review';
    v_status := v_review.status;
  ELSE
    SELECT * INTO v_reply FROM hh_access.review_replies WHERE review_id = p_target FOR UPDATE;
    IF NOT FOUND OR v_reply.owner_id IS DISTINCT FROM v_owner THEN
      RAISE insufficient_privilege;
    END IF;
    IF v_reply.revision IS DISTINCT FROM p_expected_revision THEN
      RAISE EXCEPTION USING ERRCODE = '40001',
        MESSAGE = 'This review or reply has changed since you opened it. Refresh and inspect the updated content before moderating.';
    END IF;
    v_subject := 'reply';
    v_status := v_reply.status;
  END IF;

  v_status := CASE
    WHEN v_status='pending' AND p_choice='approve' THEN 'published'
    WHEN v_status='pending' AND p_choice='reject' THEN 'rejected'
    WHEN v_status='published' AND p_choice='hide' THEN 'hidden'
    WHEN v_status='hidden' AND p_choice='restore' THEN 'published'
  END;
  IF v_status IS NULL THEN RAISE invalid_parameter_value; END IF;

  IF v_subject = 'review' THEN
    UPDATE hh_access.property_reviews
    SET status = v_status,
        published_at = CASE WHEN v_status='published' THEN coalesce(published_at, now()) ELSE published_at END,
        updated_at = now()
    WHERE id = p_target;

    IF p_choice IN ('approve','reject') THEN
      PERFORM hh_access.review_notify(
        v_review.seeker_id, 'review_decision', 'Review moderation update',
        CASE WHEN p_choice='approve' THEN 'Your review was approved.' ELSE 'Your review was rejected.' END,
        p_target
      );
    END IF;
    IF p_choice='approve' AND v_review.published_at IS NULL THEN
      PERFORM hh_access.review_notify(
        v_owner, 'review_published', 'New property review',
        'A visit-based review was approved.', p_target
      );
    END IF;
  ELSE
    IF v_status='published' AND NOT EXISTS(SELECT FROM hh_access.eligible_published_reviews WHERE id=p_target) THEN
      RAISE insufficient_privilege;
    END IF;
    UPDATE hh_access.review_replies SET status = v_status, updated_at = now() WHERE review_id = p_target;
    IF p_choice='approve' THEN
      PERFORM hh_access.review_notify(
        v_review.seeker_id, 'review_reply_published', 'New reply to your review',
        'The property owner replied to your visit-based review.', p_target
      );
    END IF;
  END IF;

  INSERT INTO hh_access.review_moderation(review_id, moderator_id, subject, decision, reason)
  VALUES (p_target, v_actor, v_subject, p_choice, v_text);

  RETURN v_review.id;
END $$;

REVOKE ALL ON FUNCTION public.manage_property_review_v2(text,uuid,integer,text,boolean,text,bigint)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.manage_property_review_v2(text,uuid,integer,text,boolean,text,bigint)
  TO authenticated;

-- 5. Close legacy unversioned moderation bypass once Migration 29 is active!
CREATE OR REPLACE FUNCTION public.manage_property_review(
  p_operation text,p_target uuid,p_rating integer DEFAULT NULL,p_body text DEFAULT NULL,
  p_attended boolean DEFAULT NULL,p_choice text DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF p_operation IN ('moderate_review','moderate_reply') THEN
    RAISE EXCEPTION USING ERRCODE = '40001',
      MESSAGE = 'This review or reply has changed since you opened it. Refresh and inspect the updated content before moderating.';
  END IF;

  -- Delegate all non-moderation operations unchanged to manage_property_review_v2.
  -- To prevent infinite recursion, non-moderation logic runs inline below.
  DECLARE
    v_actor uuid := auth.uid();
    v_role text;
    v_owner uuid;
    v_visit uuid;
    v_review hh_access.property_reviews%rowtype;
    v_reply hh_access.review_replies%rowtype;
    v_report hh_access.review_reports%rowtype;
    v_text text := regexp_replace(p_body,'^[[:space:]]+|[[:space:]]+$','','g');
    v_moderator uuid;
  BEGIN
    IF public.hh_session_active() IS NOT TRUE THEN RAISE insufficient_privilege; END IF;
    SELECT role INTO v_role FROM public.profiles WHERE id=v_actor AND is_active AND deleted_at IS NULL;
    IF v_role IS NULL THEN RAISE insufficient_privilege; END IF;
    IF p_operation='resolve_report'
       AND (public.is_admin() IS NOT TRUE OR public.account_security_recent() IS NOT TRUE) THEN
      RAISE insufficient_privilege;
    END IF;

    IF p_operation='submit' THEN
      IF v_role <> 'seeker' THEN RAISE insufficient_privilege; END IF;
      IF p_attended IS NOT TRUE OR p_rating IS NULL OR p_rating NOT BETWEEN 1 AND 5
         OR v_text IS NULL OR char_length(v_text) NOT BETWEEN 20 AND 1000 THEN
        RAISE EXCEPTION USING errcode='22023', message='Provide a rating, review text and attendance confirmation';
      END IF;
      IF NOT hh_access.review_listing_public(p_target) THEN RAISE insufficient_privilege; END IF;
      SELECT id INTO v_visit FROM public.property_visits
      WHERE property_id=p_target AND seeker_id=v_actor AND status IN ('confirmed','completed') AND scheduled_end<=now()
      ORDER BY scheduled_end DESC, id DESC LIMIT 1 FOR SHARE;
      IF NOT FOUND THEN RAISE insufficient_privilege; END IF;
      INSERT INTO hh_access.property_reviews(property_id,seeker_id,visit_id,attended,rating,body)
      VALUES(p_target,v_actor,v_visit,true,p_rating,v_text) RETURNING * INTO v_review;
    ELSIF p_operation='resolve_report' THEN
      SELECT * INTO v_report FROM hh_access.review_reports WHERE id=p_target AND resolved_at IS NULL FOR UPDATE;
      IF NOT FOUND THEN RAISE insufficient_privilege; END IF;
      IF v_text IS NULL OR char_length(v_text) NOT BETWEEN 5 AND 500 THEN RAISE invalid_parameter_value; END IF;
      UPDATE hh_access.review_reports SET resolved_at=now() WHERE id=p_target;
      INSERT INTO hh_access.review_moderation(review_id,moderator_id,subject,decision,reason)
      VALUES(v_report.review_id,v_actor,'report','resolved',v_text);
      PERFORM hh_access.review_notify(v_report.reporter_id,'review_report_resolved','Review report resolved','A moderator reviewed your report.',v_report.review_id);
      RETURN v_report.review_id;
    ELSE
      SELECT * INTO v_review FROM hh_access.property_reviews WHERE id=p_target FOR UPDATE;
      IF NOT FOUND THEN RAISE insufficient_privilege; END IF;
      SELECT owner_id INTO v_owner FROM public.properties WHERE id=v_review.property_id FOR SHARE;
      CASE p_operation
      WHEN 'edit' THEN
        IF v_role <> 'seeker' OR v_actor <> v_review.seeker_id OR v_review.status NOT IN ('pending','published','rejected')
           OR NOT hh_access.review_listing_public(v_review.property_id)
           OR NOT EXISTS(SELECT FROM public.property_visits v WHERE v.id=v_review.visit_id AND v.seeker_id=v_actor
             AND v.property_id=v_review.property_id AND v.status IN ('confirmed','completed') AND v.scheduled_end<=now()) THEN
          RAISE insufficient_privilege;
        END IF;
        IF p_attended IS NOT TRUE OR p_rating IS NULL OR p_rating NOT BETWEEN 1 AND 5
           OR v_text IS NULL OR char_length(v_text) NOT BETWEEN 20 AND 1000 THEN RAISE invalid_parameter_value; END IF;
        IF v_review.rating=p_rating AND v_review.body=v_text THEN RETURN v_review.id; END IF;
        UPDATE hh_access.property_reviews SET rating=p_rating, body=v_text, status='pending', updated_at=now() WHERE id=p_target;
      WHEN 'withdraw' THEN
        IF v_role <> 'seeker' OR v_actor <> v_review.seeker_id THEN RAISE insufficient_privilege; END IF;
        UPDATE hh_access.property_reviews SET status='withdrawn', updated_at=now() WHERE id=p_target AND status<>'withdrawn';
      WHEN 'reply' THEN
        IF v_role <> 'owner' OR v_owner IS DISTINCT FROM v_actor
           OR NOT EXISTS(SELECT FROM hh_access.eligible_published_reviews WHERE id=p_target) THEN RAISE insufficient_privilege; END IF;
        IF v_text IS NULL OR char_length(v_text) NOT BETWEEN 1 AND 500 THEN RAISE invalid_parameter_value; END IF;
        SELECT * INTO v_reply FROM hh_access.review_replies WHERE review_id=p_target;
        IF v_reply.status='hidden' THEN RAISE insufficient_privilege; END IF;
        IF v_reply.owner_id=v_actor AND v_reply.body=v_text THEN RETURN v_review.id; END IF;
        INSERT INTO hh_access.review_replies(review_id,owner_id,body) VALUES(p_target,v_actor,v_text)
        ON CONFLICT (review_id) DO UPDATE SET owner_id=v_actor, body=v_text, status='pending', updated_at=now();
      WHEN 'report' THEN
        IF NOT EXISTS(SELECT FROM hh_access.eligible_published_reviews WHERE id=p_target) THEN RAISE insufficient_privilege; END IF;
        IF p_choice IS NULL OR p_choice NOT IN ('spam','misleading','harassment','personal_information','unrelated','incentivized','other') THEN
          RAISE invalid_parameter_value;
        END IF;
        PERFORM pg_advisory_xact_lock(hashtextextended('hh:review-reports:' || v_actor::text, 0));
        IF (SELECT count(*) FROM hh_access.review_reports WHERE reporter_id=v_actor AND created_at>now()-interval '1 hour') >= 5 THEN
          RAISE EXCEPTION USING errcode='P0001', message='Review report limit reached';
        END IF;
        INSERT INTO hh_access.review_reports(review_id,reporter_id,category) VALUES(p_target,v_actor,p_choice);
      ELSE RAISE invalid_parameter_value;
      END CASE;
    END IF;

    IF p_operation IN ('submit','edit','reply') THEN
      FOR v_moderator IN SELECT id FROM public.profiles WHERE role='admin' AND is_active AND deleted_at IS NULL LOOP
        PERFORM hh_access.review_notify(v_moderator,'review_pending','Review moderation needed',
          CASE WHEN p_operation='reply' THEN 'An owner reply is waiting for moderation.' ELSE 'A visit-based review is waiting for moderation.' END, v_review.id);
      END LOOP;
    END IF;
    RETURN v_review.id;
  END;
END $$;

COMMIT;
