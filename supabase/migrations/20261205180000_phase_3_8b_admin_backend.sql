BEGIN;

-- Phase 3.8B: Admin Backend Foundation
-- Additive migration providing:
-- 1. Atomic SECURITY INVOKER RPC public.review_property_verification(...)
-- 2. Guarded Admin account management RPCs (active status & verified-owner toggle)
--    preventing self-suspension and last-active-admin deactivation
-- 3. View write-privilege hygiene on public.public_property_listings

CREATE OR REPLACE FUNCTION public.review_property_verification(
    p_verification_id uuid,
    p_property_id uuid,
    p_decision text,
    p_review_notes text DEFAULT NULL,
    p_checklist jsonb DEFAULT NULL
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

    -- Subject to verification_records_auth_select RLS; lock property first inside
    -- guard_verification_records_before_update() when updating.
    SELECT vr.id, vr.property_id, vr.decision, vr.checklist
    INTO v_vr_id, v_vr_property_id, v_vr_old_decision, v_vr_old_checklist
    FROM public.verification_records vr
    WHERE vr.id = p_verification_id;

    IF v_vr_id IS NULL THEN
        RAISE EXCEPTION 'Verification record not found or inaccessible.'
            USING ERRCODE = 'P0002';
    END IF;

    IF v_vr_property_id IS DISTINCT FROM p_property_id THEN
        RAISE EXCEPTION 'Verification record does not belong to the specified property.'
            USING ERRCODE = '22023';
    END IF;

    IF v_vr_old_decision = p_decision THEN
        RAISE EXCEPTION 'Verification record already has decision %.', p_decision
            USING ERRCODE = '22023';
    END IF;

    v_next_checklist := CASE
        WHEN p_checklist IS NULL THEN v_vr_old_checklist
        ELSE v_vr_old_checklist || p_checklist
    END;

    -- Step 1: Update verification_records under verification_records_auth_update RLS
    -- and guard_verification_records_before_update() trigger (sets reviewed_by & reviewed_at,
    -- rejects stale records and invalid transitions).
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

    -- Step 2: Synchronize properties row atomically in the same transaction.
    -- Note: changes_requested maps to properties.status = 'rejected' so existing
    -- Owner editing and resubmission rules remain functional.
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

    -- Subject to properties_auth_update RLS and guard_properties_before_update() trigger
    -- (verifies non-archived, >=1 image, >=1 non-archived room option, current approved record,
    -- and sets published_at). Failure rolls back Step 1 cleanly.
    UPDATE public.properties
    SET status = v_target_prop_status,
        is_verified = v_target_is_verified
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

REVOKE ALL ON FUNCTION public.review_property_verification(uuid, uuid, text, text, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.review_property_verification(uuid, uuid, text, text, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.review_property_verification(uuid, uuid, text, text, jsonb) TO authenticated;


CREATE OR REPLACE FUNCTION public.admin_set_account_active(
    p_target_user_id uuid,
    p_is_active boolean
)
RETURNS TABLE (
    user_id uuid,
    role text,
    is_active boolean,
    is_verified_owner boolean,
    updated_at timestamp with time zone
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_admin_id uuid;
    v_target_role text;
    v_target_active boolean;
    v_target_deleted_at timestamp with time zone;
    v_target_verified boolean;
    v_updated_at timestamp with time zone;
    v_other_active_admins integer;
BEGIN
    v_admin_id := auth.uid();
    IF COALESCE(auth.role(), '') <> 'authenticated'
       OR v_admin_id IS NULL
       OR NOT public.is_admin()
    THEN
        RAISE EXCEPTION 'Active administrator authorization is required to manage account status.'
            USING ERRCODE = '42501';
    END IF;

    IF p_target_user_id IS NULL OR p_is_active IS NULL THEN
        RAISE EXCEPTION 'Target user ID and active flag are required.'
            USING ERRCODE = '22023';
    END IF;

    IF p_target_user_id = v_admin_id THEN
        RAISE EXCEPTION 'Administrators cannot suspend or change the active status of their own account.'
            USING ERRCODE = '42501';
    END IF;

    SELECT p.role, p.is_active, p.deleted_at, p.is_verified_owner
    INTO v_target_role, v_target_active, v_target_deleted_at, v_target_verified
    FROM public.profiles p
    WHERE p.id = p_target_user_id
    FOR UPDATE;

    IF v_target_role IS NULL THEN
        RAISE EXCEPTION 'Target user profile not found.'
            USING ERRCODE = 'P0002';
    END IF;

    IF v_target_deleted_at IS NOT NULL THEN
        RAISE EXCEPTION 'Retired profiles cannot be activated or modified.'
            USING ERRCODE = '23514';
    END IF;

    IF v_target_role = 'admin' AND p_is_active = false THEN
        SELECT pg_catalog.count(*)::integer
        INTO v_other_active_admins
        FROM public.profiles p
        WHERE p.role = 'admin'
          AND p.is_active = true
          AND p.deleted_at IS NULL
          AND p.id <> p_target_user_id;

        IF v_other_active_admins < 1 THEN
            RAISE EXCEPTION 'Cannot suspend the last active administrator account.'
                USING ERRCODE = '42501';
        END IF;
    END IF;

    UPDATE public.profiles
    SET is_active = p_is_active
    WHERE public.profiles.id = p_target_user_id
    RETURNING public.profiles.updated_at
    INTO v_updated_at;

    RETURN QUERY
    SELECT
        p_target_user_id,
        v_target_role,
        p_is_active,
        v_target_verified,
        v_updated_at;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_set_account_active(uuid, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_set_account_active(uuid, boolean) FROM anon;
GRANT EXECUTE ON FUNCTION public.admin_set_account_active(uuid, boolean) TO authenticated;


CREATE OR REPLACE FUNCTION public.admin_set_verified_owner(
    p_target_user_id uuid,
    p_is_verified_owner boolean
)
RETURNS TABLE (
    user_id uuid,
    role text,
    is_active boolean,
    is_verified_owner boolean,
    updated_at timestamp with time zone
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_admin_id uuid;
    v_target_role text;
    v_target_active boolean;
    v_target_deleted_at timestamp with time zone;
    v_updated_at timestamp with time zone;
BEGIN
    v_admin_id := auth.uid();
    IF COALESCE(auth.role(), '') <> 'authenticated'
       OR v_admin_id IS NULL
       OR NOT public.is_admin()
    THEN
        RAISE EXCEPTION 'Active administrator authorization is required to update owner verification.'
            USING ERRCODE = '42501';
    END IF;

    IF p_target_user_id IS NULL OR p_is_verified_owner IS NULL THEN
        RAISE EXCEPTION 'Target user ID and verified flag are required.'
            USING ERRCODE = '22023';
    END IF;

    SELECT p.role, p.is_active, p.deleted_at
    INTO v_target_role, v_target_active, v_target_deleted_at
    FROM public.profiles p
    WHERE p.id = p_target_user_id
    FOR UPDATE;

    IF v_target_role IS NULL THEN
        RAISE EXCEPTION 'Target user profile not found.'
            USING ERRCODE = 'P0002';
    END IF;

    IF v_target_deleted_at IS NOT NULL THEN
        RAISE EXCEPTION 'Retired profiles cannot be modified.'
            USING ERRCODE = '23514';
    END IF;

    IF v_target_role <> 'owner' THEN
        RAISE EXCEPTION 'Only owner accounts can be marked as verified owners.'
            USING ERRCODE = '22023';
    END IF;

    UPDATE public.profiles
    SET is_verified_owner = p_is_verified_owner
    WHERE public.profiles.id = p_target_user_id
    RETURNING public.profiles.updated_at
    INTO v_updated_at;

    RETURN QUERY
    SELECT
        p_target_user_id,
        v_target_role,
        v_target_active,
        p_is_verified_owner,
        v_updated_at;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_set_verified_owner(uuid, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_set_verified_owner(uuid, boolean) FROM anon;
GRANT EXECUTE ON FUNCTION public.admin_set_verified_owner(uuid, boolean) TO authenticated;


-- Harden view permissions on read-only view public.public_property_listings
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
ON TABLE public.public_property_listings
FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE public.public_property_listings TO anon, authenticated;

COMMIT;
