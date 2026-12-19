BEGIN;
-- Preserve the prior function privately for rollback, without an exposed overload.
ALTER FUNCTION public.review_property_verification(uuid, uuid, text, text, jsonb) SET SCHEMA hh_access;
REVOKE ALL ON FUNCTION hh_access.review_property_verification(uuid, uuid, text, text, jsonb) FROM PUBLIC, anon, authenticated;
CREATE OR REPLACE FUNCTION public.review_property_verification(
    p_verification_id uuid,
    p_property_id uuid,
    p_decision text,
    p_review_notes text DEFAULT NULL,
    p_checklist jsonb DEFAULT NULL,
    p_expected_decision text DEFAULT 'pending'
)
RETURNS TABLE (
    verification_id uuid,
    property_id uuid,
    decision text,
    property_status text,
    is_verified boolean,
    published_at timestamp with time zone,
    reviewed_by uuid,
    reviewed_at timestamp with time zone
)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    v_uid uuid;
    v_vr_id uuid;
    v_vr_property_id uuid;
    v_vr_old_decision text;
    v_vr_old_checklist jsonb;
    v_vr_reviewed_by uuid;
    v_vr_reviewed_at timestamp with time zone;
    v_trimmed_notes text;
    v_next_checklist jsonb;
    v_target_prop_status text;
    v_target_is_verified boolean;
    v_prop_status text;
    v_prop_is_verified boolean;
    v_prop_published_at timestamp with time zone;
BEGIN
    v_uid := auth.uid();
    IF COALESCE(auth.role(), '') <> 'authenticated'
       OR v_uid IS NULL
       OR NOT public.is_admin()
    THEN
        RAISE EXCEPTION 'Active administrator authorization is required to review verification submissions.'
            USING ERRCODE = '42501';
    END IF;

    IF p_verification_id IS NULL OR p_property_id IS NULL THEN
        RAISE EXCEPTION 'Both verification record ID and property ID are required.'
            USING ERRCODE = '22023';
    END IF;

    IF p_decision IS NULL
       OR p_decision NOT IN ('approved', 'rejected', 'changes_requested', 'suspended')
    THEN
        RAISE EXCEPTION 'Unsupported verification review decision: %.', COALESCE(p_decision, 'null')
            USING ERRCODE = '22023';
    END IF;

    IF p_checklist IS NOT NULL AND pg_catalog.jsonb_typeof(p_checklist) <> 'object' THEN
        RAISE EXCEPTION 'Verification checklist must be a JSON object.'
            USING ERRCODE = '22023';
    END IF;

    v_trimmed_notes := NULLIF(pg_catalog.btrim(COALESCE(p_review_notes, '')), '');

    IF p_decision IN ('rejected', 'changes_requested', 'suspended') AND v_trimmed_notes IS NULL THEN
        RAISE EXCEPTION 'Review notes are required when rejecting, requesting changes, or suspending a property.'
            USING ERRCODE = '22023';
    END IF;

    -- Serialize with new submissions and lifecycle changes on the parent.
    PERFORM 1 FROM public.properties p WHERE p.id = p_property_id FOR UPDATE;
    SELECT vr.id, vr.property_id, vr.decision, vr.checklist
    INTO v_vr_id, v_vr_property_id, v_vr_old_decision, v_vr_old_checklist
    FROM public.verification_records vr
    WHERE vr.id = p_verification_id FOR UPDATE;

    IF v_vr_id IS NULL THEN
        RAISE EXCEPTION 'Verification record not found or inaccessible.'
            USING ERRCODE = 'P0002';
    END IF;

    IF v_vr_property_id IS DISTINCT FROM p_property_id THEN
        RAISE EXCEPTION 'Verification record does not belong to the specified property.'
            USING ERRCODE = '22023';
    END IF;

    IF v_vr_old_decision IS DISTINCT FROM p_expected_decision OR
       p_verification_id IS DISTINCT FROM (
           SELECT r.id FROM public.verification_records r WHERE r.property_id=p_property_id
           ORDER BY r.created_at DESC, r.id DESC LIMIT 1
       ) THEN
        RAISE EXCEPTION 'Review changed. Reload before deciding.' USING ERRCODE='40001';
    END IF;

    IF v_vr_old_decision = p_decision THEN
        RAISE EXCEPTION 'Verification record already has decision %.', p_decision
            USING ERRCODE = '22023';
    END IF;

    v_next_checklist := CASE
        WHEN p_checklist IS NULL THEN v_vr_old_checklist
        ELSE v_vr_old_checklist || p_checklist
    END;

    UPDATE public.verification_records
    SET decision = p_decision,
        checklist = v_next_checklist,
        review_notes = v_trimmed_notes
    WHERE public.verification_records.id = p_verification_id
      AND public.verification_records.property_id = p_property_id
    RETURNING
        public.verification_records.reviewed_by,
        public.verification_records.reviewed_at
    INTO v_vr_reviewed_by, v_vr_reviewed_at;

    IF p_decision = 'approved' THEN
        v_target_prop_status := 'approved';
        v_target_is_verified := true;
    ELSIF p_decision IN ('rejected', 'changes_requested') THEN
        v_target_prop_status := 'rejected';
        v_target_is_verified := false;
    ELSE
        v_target_prop_status := 'suspended';
        v_target_is_verified := false;
    END IF;

    UPDATE public.properties
    SET status = v_target_prop_status,
        is_verified = v_target_is_verified,
        is_available = CASE
            WHEN p_decision = 'suspended' THEN false
            ELSE public.properties.is_available
        END
    WHERE public.properties.id = p_property_id
    RETURNING
        public.properties.status,
        public.properties.is_verified,
        public.properties.published_at
    INTO v_prop_status, v_prop_is_verified, v_prop_published_at;

    IF v_prop_status IS NULL THEN
        RAISE EXCEPTION 'Property could not be updated.'
            USING ERRCODE = 'P0002';
    END IF;

    RETURN QUERY
    SELECT
        v_vr_id,
        v_vr_property_id,
        p_decision,
        v_prop_status,
        v_prop_is_verified,
        v_prop_published_at,
        v_vr_reviewed_by,
        v_vr_reviewed_at;
END;
$$;

REVOKE ALL ON FUNCTION public.review_property_verification(uuid, uuid, text, text, jsonb, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.review_property_verification(uuid, uuid, text, text, jsonb, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.review_property_verification(uuid, uuid, text, text, jsonb, text) TO authenticated;

COMMIT;
