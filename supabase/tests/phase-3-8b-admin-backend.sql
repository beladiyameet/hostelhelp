-- HostelHelp - Phase 3.8B Admin Backend verification suite
\set ON_ERROR_STOP on

BEGIN;

CREATE TEMP TABLE phase_38b_test_log (
    seq serial PRIMARY KEY,
    area text NOT NULL,
    test_id text NOT NULL,
    passed boolean NOT NULL,
    detail text NOT NULL
);

CREATE OR REPLACE FUNCTION pg_temp.record_test(
    p_area text,
    p_test_id text,
    p_passed boolean,
    p_detail text
) RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
    INSERT INTO pg_temp.phase_38b_test_log(area, test_id, passed, detail)
    VALUES (p_area, p_test_id, p_passed, p_detail);
    IF NOT p_passed THEN
        RAISE EXCEPTION '[FAIL] % (%) : %', p_test_id, p_area, p_detail;
    END IF;
END;
$$;

CREATE OR REPLACE FUNCTION pg_temp.switch_ctx(
    p_role text,
    p_uid uuid DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
    EXECUTE 'RESET ROLE';
    IF p_role = 'postgres' THEN
        PERFORM set_config('request.jwt.claim.role', '', true);
        PERFORM set_config('request.jwt.claim.sub', '', true);
        PERFORM set_config('request.jwt.claims', '{}', true);
    ELSIF p_role = 'anon' THEN
        PERFORM set_config('request.jwt.claim.role', 'anon', true);
        PERFORM set_config('request.jwt.claim.sub', '', true);
        PERFORM set_config('request.jwt.claims', '{"role":"anon"}', true);
        EXECUTE 'SET LOCAL ROLE anon';
    ELSIF p_role = 'authenticated' THEN
        PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
        -- One transaction-local session per synthetic identity, reused across role switches.
        INSERT INTO auth.sessions(id,user_id,created_at)
        VALUES (p_uid,p_uid,clock_timestamp()) ON CONFLICT (id) DO NOTHING;
        PERFORM set_config('request.jwt.claim.sub', p_uid::text, true);
        PERFORM set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', p_uid::text, 'session_id', p_uid::text, 'aal', 'aal1',
            'amr', json_build_array(json_build_object('method','password','timestamp',floor(extract(epoch from now()))::bigint)))::text, true);
        EXECUTE 'SET LOCAL ROLE authenticated';
    ELSE
        RAISE EXCEPTION 'Unknown role context: %', p_role;
    END IF;
END;
$$;

DO $$
DECLARE
    v_owner uuid := 'a1000000-0000-4000-8000-000000000001';
    v_admin1 uuid := 'a2000000-0000-4000-8000-000000000001';
    v_admin2 uuid := 'a2000000-0000-4000-8000-000000000002';
    v_seeker uuid := 'a3000000-0000-4000-8000-000000000001';
    v_city uuid := 'b1000000-0000-4000-8000-000000000001';
    v_college uuid := 'b2000000-0000-4000-8000-000000000001';
    v_property_approved uuid := 'c1000000-0000-4000-8000-000000000001';
    v_property_rejected uuid := 'c1000000-0000-4000-8000-000000000002';
    v_property_changes uuid := 'c1000000-0000-4000-8000-000000000003';
    v_property_stale uuid := 'c1000000-0000-4000-8000-000000000004';
    v_property_rollback uuid := 'c1000000-0000-4000-8000-000000000005';
    v_property_resubmit uuid := 'c1000000-0000-4000-8000-000000000006';
    v_vr_approved uuid := 'd1000000-0000-4000-8000-000000000001';
    v_vr_rejected uuid := 'd1000000-0000-4000-8000-000000000002';
    v_vr_changes uuid := 'd1000000-0000-4000-8000-000000000003';
    v_vr_stale uuid := 'd1000000-0000-4000-8000-000000000004';
    v_vr_rollback uuid := 'd1000000-0000-4000-8000-000000000005';
    v_vr_resubmit uuid := 'd1000000-0000-4000-8000-000000000006';
BEGIN
    INSERT INTO auth.users(id, email, raw_user_meta_data) VALUES
        (v_owner, 'phase38-owner@example.test', '{"role":"owner","full_name":"Phase Owner","display_name":"Phase Owner"}'::jsonb),
        (v_admin1, 'phase38-admin1@example.test', '{"role":"owner","full_name":"Phase Admin 1","display_name":"Phase Admin 1"}'::jsonb),
        (v_admin2, 'phase38-admin2@example.test', '{"role":"owner","full_name":"Phase Admin 2","display_name":"Phase Admin 2"}'::jsonb),
        (v_seeker, 'phase38-seeker@example.test', '{"role":"seeker","user_type":"student","full_name":"Phase Seeker","display_name":"Phase Seeker"}'::jsonb);

    UPDATE public.profiles
    SET role = 'admin', user_type = NULL
    WHERE id IN (v_admin1, v_admin2);
    UPDATE public.public_profiles
    SET host_display_name = 'Phase Owner'
    WHERE id = v_owner;

    INSERT INTO public.cities(id, name, slug, state, is_active)
    VALUES (v_city, 'Phase 38 City', 'phase-38-city', 'Gujarat', true);
    INSERT INTO public.colleges(id, city_id, name, short_name, slug, locality, is_active)
    VALUES (v_college, v_city, 'Phase 38 College', 'P38C', 'phase-38-college', 'Phase Area', true);

    INSERT INTO public.properties(
        id, owner_id, city_id, nearby_college_id, title, slug, description,
        property_type, gender_policy, locality, address_line, status, is_verified
    )
    VALUES
        (v_property_approved, v_owner, v_city, v_college, 'Approve Property', 'phase-approve-property', 'Approved property test listing', 'hostel', 'co_ed', 'Phase Area', '1 Test Road', 'pending', false),
        (v_property_rejected, v_owner, v_city, v_college, 'Reject Property', 'phase-reject-property', 'Rejected property test listing', 'pg', 'co_ed', 'Phase Area', '2 Test Road', 'pending', false),
        (v_property_changes, v_owner, v_city, v_college, 'Changes Property', 'phase-changes-property', 'Changes property test listing', 'hostel', 'co_ed', 'Phase Area', '3 Test Road', 'pending', false),
        (v_property_stale, v_owner, v_city, v_college, 'Stale Property', 'phase-stale-property', 'Stale property test listing', 'hostel', 'co_ed', 'Phase Area', '4 Test Road', 'pending', false),
        (v_property_rollback, v_owner, v_city, v_college, 'Rollback Property', 'phase-rollback-property', 'Rollback property test listing', 'hostel', 'co_ed', 'Phase Area', '5 Test Road', 'pending', false),
        (v_property_resubmit, v_owner, v_city, v_college, 'Resubmit Property', 'phase-resubmit-property', 'Resubmit property test listing', 'hostel', 'co_ed', 'Phase Area', '6 Test Road', 'rejected', false);

    INSERT INTO public.room_options(
        id, property_id, label, room_type, sharing_capacity,
        monthly_rent_inr, security_deposit_inr, total_beds, available_beds, is_available
    )
    VALUES
        ('e1000000-0000-4000-8000-000000000001', v_property_approved, 'Approved Room', 'twin_sharing', 2, 5000, 5000, 4, 4, true),
        ('e1000000-0000-4000-8000-000000000002', v_property_rejected, 'Rejected Room', 'twin_sharing', 2, 5000, 5000, 4, 4, true),
        ('e1000000-0000-4000-8000-000000000003', v_property_changes, 'Changes Room', 'twin_sharing', 2, 5000, 5000, 4, 4, true),
        ('e1000000-0000-4000-8000-000000000004', v_property_stale, 'Stale Room', 'twin_sharing', 2, 5000, 5000, 4, 4, true),
        ('e1000000-0000-4000-8000-000000000006', v_property_resubmit, 'Resubmit Room', 'twin_sharing', 2, 5000, 5000, 4, 4, true);

    INSERT INTO public.property_images(id, property_id, storage_path, is_cover)
    VALUES
        ('f1000000-0000-4000-8000-000000000001', v_property_approved, v_owner::text || '/' || v_property_approved::text || '/approved.jpg', true),
        ('f1000000-0000-4000-8000-000000000002', v_property_rejected, v_owner::text || '/' || v_property_rejected::text || '/rejected.jpg', true),
        ('f1000000-0000-4000-8000-000000000003', v_property_changes, v_owner::text || '/' || v_property_changes::text || '/changes.jpg', true),
        ('f1000000-0000-4000-8000-000000000004', v_property_stale, v_owner::text || '/' || v_property_stale::text || '/stale.jpg', true),
        ('f1000000-0000-4000-8000-000000000006', v_property_resubmit, v_owner::text || '/' || v_property_resubmit::text || '/resubmit.jpg', true);

    INSERT INTO public.verification_records(
        id, property_id, submitted_by, decision, evidence_notes, evidence_storage_paths
    )
    VALUES
        (v_vr_approved, v_property_approved, v_owner, 'pending', 'approved evidence', ARRAY[v_owner::text || '/' || v_property_approved::text || '/approved.pdf']),
        (v_vr_rejected, v_property_rejected, v_owner, 'pending', 'rejected evidence', ARRAY[v_owner::text || '/' || v_property_rejected::text || '/rejected.pdf']),
        (v_vr_changes, v_property_changes, v_owner, 'pending', 'changes evidence', ARRAY[v_owner::text || '/' || v_property_changes::text || '/changes.pdf']),
        (v_vr_stale, v_property_stale, v_owner, 'pending', 'stale evidence', ARRAY[v_owner::text || '/' || v_property_stale::text || '/stale.pdf']),
        (v_vr_rollback, v_property_rollback, v_owner, 'pending', 'rollback evidence', ARRAY[v_owner::text || '/' || v_property_rollback::text || '/rollback.pdf']),
        (v_vr_resubmit, v_property_resubmit, v_owner, 'changes_requested', 'resubmit evidence', ARRAY[v_owner::text || '/' || v_property_resubmit::text || '/resubmit.pdf']);
END;
$$;

-- Unauthenticated and non-admin callers are denied.
DO $$
DECLARE
    v_denied boolean := false;
BEGIN
    BEGIN
        PERFORM pg_temp.switch_ctx('anon');
        PERFORM public.review_property_verification(
            'd1000000-0000-4000-8000-000000000001',
            'c1000000-0000-4000-8000-000000000001',
            'approved'
        );
    EXCEPTION WHEN insufficient_privilege OR object_not_in_prerequisite_state THEN
        v_denied := true;
    END;
    PERFORM pg_temp.switch_ctx('postgres');
    PERFORM pg_temp.record_test('Database review', 'T01_ANON_DENIED', v_denied, 'Anon execute must be denied');
END;
$$;

DO $$
DECLARE
    v_denied boolean := false;
BEGIN
    BEGIN
        PERFORM pg_temp.switch_ctx('authenticated', 'a3000000-0000-4000-8000-000000000001');
        PERFORM public.review_property_verification(
            'd1000000-0000-4000-8000-000000000001',
            'c1000000-0000-4000-8000-000000000001',
            'approved'
        );
    EXCEPTION WHEN insufficient_privilege OR object_not_in_prerequisite_state THEN
        v_denied := true;
    END;
    PERFORM pg_temp.switch_ctx('postgres');
    PERFORM pg_temp.record_test('Database review', 'T02_SEEKER_DENIED', v_denied, 'Non-admin execute must be denied');
END;
$$;

-- Admin approval and reviewer identity.
SELECT pg_temp.switch_ctx('authenticated', 'a2000000-0000-4000-8000-000000000001');
SELECT * FROM public.review_property_verification(
    'd1000000-0000-4000-8000-000000000001',
    'c1000000-0000-4000-8000-000000000001',
    'approved',
    'All evidence verified',
    '{"property_identity":"passed","owner_identity":"passed"}'::jsonb
);

SELECT pg_temp.switch_ctx('postgres');
DO $$
BEGIN
    PERFORM pg_temp.record_test(
        'Database review',
        'T03_APPROVE_SYNC',
        EXISTS (
            SELECT 1 FROM public.properties p
            JOIN public.verification_records vr ON vr.property_id = p.id
            WHERE p.id = 'c1000000-0000-4000-8000-000000000001'
              AND p.status = 'approved'
              AND p.is_verified
              AND vr.id = 'd1000000-0000-4000-8000-000000000001'
              AND vr.decision = 'approved'
              AND vr.reviewed_by = 'a2000000-0000-4000-8000-000000000001'
        ),
        'Approve decision must synchronize property and verification records'
    );
END;
$$;

-- Reject and changes_requested decisions.
SELECT pg_temp.switch_ctx('authenticated', 'a2000000-0000-4000-8000-000000000001');
SELECT * FROM public.review_property_verification(
    'd1000000-0000-4000-8000-000000000002',
    'c1000000-0000-4000-8000-000000000002',
    'rejected',
    'Evidence does not match'
);
SELECT * FROM public.review_property_verification(
    'd1000000-0000-4000-8000-000000000003',
    'c1000000-0000-4000-8000-000000000003',
    'changes_requested',
    'Please update the address and evidence'
);
SELECT pg_temp.switch_ctx('postgres');

DO $$
BEGIN
    PERFORM pg_temp.record_test(
        'Database review',
        'T04_REJECT_AND_CHANGES',
        EXISTS (
            SELECT 1 FROM public.properties p
            JOIN public.verification_records vr ON vr.property_id = p.id
            WHERE p.id = 'c1000000-0000-4000-8000-000000000002'
              AND p.status = 'rejected'
              AND vr.decision = 'rejected'
        ) AND EXISTS (
            SELECT 1 FROM public.properties p
            JOIN public.verification_records vr ON vr.property_id = p.id
            WHERE p.id = 'c1000000-0000-4000-8000-000000000003'
              AND p.status = 'rejected'
              AND vr.decision = 'changes_requested'
        ),
        'Reject and changes_requested must synchronize property status'
    );
END;
$$;

-- Owner edit and resubmission after changes_requested.
SELECT pg_temp.switch_ctx('authenticated', 'a1000000-0000-4000-8000-000000000001');
UPDATE public.properties
SET title = 'Resubmitted Phase Property', status = 'pending'
WHERE id = 'c1000000-0000-4000-8000-000000000003';
SELECT pg_temp.switch_ctx('postgres');

INSERT INTO public.verification_records(
    id, property_id, submitted_by, decision, evidence_notes, evidence_storage_paths
) VALUES (
    'd1000000-0000-4000-8000-000000000007',
    'c1000000-0000-4000-8000-000000000003',
    'a1000000-0000-4000-8000-000000000001',
    'pending',
    'Fresh resubmission',
    ARRAY['a1000000-0000-4000-8000-000000000001/c1000000-0000-4000-8000-000000000003/fresh.pdf']
);

DO $$
BEGIN
    PERFORM pg_temp.record_test(
        'Database review',
        'T05_RESUBMISSION',
        EXISTS (
            SELECT 1 FROM public.properties p
            JOIN public.verification_records vr ON vr.property_id = p.id
            WHERE p.id = 'c1000000-0000-4000-8000-000000000003'
              AND p.status = 'pending'
              AND vr.id = 'd1000000-0000-4000-8000-000000000007'
              AND vr.decision = 'pending'
        ),
        'Owner must be able to edit and create a fresh verification record'
    );
END;
$$;

-- Invalid relationship and stale submission checks.
SELECT pg_temp.switch_ctx('authenticated', 'a2000000-0000-4000-8000-000000000001');
DO $$
DECLARE
    v_rejected boolean := false;
BEGIN
    BEGIN
        PERFORM public.review_property_verification(
            'd1000000-0000-4000-8000-000000000004',
            'c1000000-0000-4000-8000-000000000001',
            'approved'
        );
    EXCEPTION WHEN invalid_parameter_value OR check_violation THEN
        v_rejected := true;
    END;
    PERFORM pg_temp.switch_ctx('postgres');
    PERFORM pg_temp.record_test(
        'Database review',
        'T06_INVALID_RELATIONSHIP',
        v_rejected,
        'Verification/property mismatch must be rejected'
    );
END;
$$;

DO $$
DECLARE
    v_stale_rejected boolean := false;
BEGIN
    PERFORM pg_temp.switch_ctx('postgres');
    UPDATE public.verification_records
    SET created_at = pg_catalog.now() - interval '2 days'
    WHERE id = 'd1000000-0000-4000-8000-000000000004';
    UPDATE public.properties
    SET title = 'Updated After Submission'
    WHERE id = 'c1000000-0000-4000-8000-000000000004';
    PERFORM pg_temp.switch_ctx('authenticated', 'a2000000-0000-4000-8000-000000000001');
    BEGIN
        PERFORM public.review_property_verification(
            'd1000000-0000-4000-8000-000000000004',
            'c1000000-0000-4000-8000-000000000004',
            'approved'
        );
    EXCEPTION WHEN OTHERS THEN
        v_stale_rejected := true;
    END;
    PERFORM pg_temp.switch_ctx('postgres');
    PERFORM pg_temp.record_test(
        'Database review',
        'T07_STALE_REJECTED',
        v_stale_rejected,
        'A verification created before a property update must not be approved'
    );
END;
$$;

-- Rollback: failed property approval must roll back verification decision.
SELECT pg_temp.switch_ctx('authenticated', 'a2000000-0000-4000-8000-000000000001');
DO $$
DECLARE
    v_failed boolean := false;
BEGIN
    BEGIN
        PERFORM public.review_property_verification(
            'd1000000-0000-4000-8000-000000000005',
            'c1000000-0000-4000-8000-000000000005',
            'approved'
        );
    EXCEPTION WHEN check_violation OR insufficient_privilege THEN
        v_failed := true;
    END;
END;
$$;
SELECT pg_temp.switch_ctx('postgres');
DO $$
BEGIN
    PERFORM pg_temp.record_test(
        'Database review',
        'T08_APPROVAL_ROLLBACK',
        EXISTS (
            SELECT 1 FROM public.verification_records
            WHERE id = 'd1000000-0000-4000-8000-000000000005'
              AND decision = 'pending'
        ),
        'Verification decision must roll back if property approval fails'
    );
END;
$$;

-- Account management RPC checks.
SELECT pg_temp.switch_ctx('authenticated', 'a2000000-0000-4000-8000-000000000001');
SELECT * FROM public.admin_set_account_active('a3000000-0000-4000-8000-000000000001', false, 'Fixture suspension', true);
SELECT pg_temp.switch_ctx('postgres');
DO $$
BEGIN
    PERFORM pg_temp.record_test(
        'Account management',
        'T09_DB_SUSPEND',
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = 'a3000000-0000-4000-8000-000000000001'
              AND is_active = false
        ),
        'Admin must suspend another account in profiles'
    );
END;
$$;

SELECT pg_temp.switch_ctx('authenticated', 'a2000000-0000-4000-8000-000000000001');
SELECT * FROM public.admin_set_account_active('a3000000-0000-4000-8000-000000000001', true);
SELECT pg_temp.switch_ctx('postgres');

DO $$
DECLARE
    v_self_blocked boolean := false;
BEGIN
    BEGIN
        PERFORM pg_temp.switch_ctx('authenticated', 'a2000000-0000-4000-8000-000000000001');
        PERFORM public.admin_set_account_active('a2000000-0000-4000-8000-000000000001', false, 'Fixture suspension', true);
    EXCEPTION WHEN insufficient_privilege THEN
        v_self_blocked := true;
    END;
    PERFORM pg_temp.switch_ctx('postgres');
    PERFORM pg_temp.record_test(
        'Account management',
        'T10_SELF_SUSPEND_BLOCKED',
        v_self_blocked,
        'Admin cannot suspend themselves'
    );
END;
$$;

-- One of two active admins can be suspended.
SELECT pg_temp.switch_ctx('authenticated', 'a2000000-0000-4000-8000-000000000001');
SELECT * FROM public.admin_set_account_active('a2000000-0000-4000-8000-000000000002', false, 'Fixture suspension', true);
SELECT pg_temp.switch_ctx('postgres');

DO $$
BEGIN
    PERFORM pg_temp.record_test(
        'Account management',
        'T11_SECOND_ACTIVE_ADMIN_SUSPEND',
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = 'a2000000-0000-4000-8000-000000000002'
              AND is_active = false
        ),
        'One active admin can suspend another while another active admin remains'
    );
END;
$$;

SELECT pg_temp.switch_ctx('authenticated', 'a2000000-0000-4000-8000-000000000001');
SELECT * FROM public.admin_set_account_active('a2000000-0000-4000-8000-000000000002', true);
SELECT pg_temp.switch_ctx('postgres');

-- Verify the last-admin guard source and that the only independently reachable
-- runtime branch is account self-modification protection.
DO $$
BEGIN
    PERFORM pg_temp.record_test(
        'Account management',
        'T12_LAST_ADMIN_GUARD_PRESENT',
        EXISTS (
            SELECT 1 FROM pg_proc p
            JOIN pg_namespace n ON n.oid = p.pronamespace
            WHERE n.nspname = 'hh_access'
              AND p.proname = 'admin_set_account_active'
              AND pg_get_functiondef(p.oid) LIKE '%last active administrator account%'
        ),
        'SECURITY DEFINER account RPC contains last-active-admin protection'
    );
END;
$$;

-- Seeker cannot use account-management RPCs.
DO $$
DECLARE
    v_denied boolean := false;
BEGIN
    BEGIN
        PERFORM pg_temp.switch_ctx('authenticated', 'a3000000-0000-4000-8000-000000000001');
        PERFORM public.admin_set_account_active(
            'a1000000-0000-4000-8000-000000000001',
            false
        );
    EXCEPTION WHEN insufficient_privilege OR raise_exception THEN
        v_denied := true;
    END;
    PERFORM pg_temp.switch_ctx('postgres');
    PERFORM pg_temp.record_test(
        'Account management',
        'T13_SEEKER_ACCOUNT_MANAGEMENT_DENIED',
        v_denied,
        'Non-admin cannot suspend or reactivate accounts'
    );
END;
$$;

-- Admin catalog mutations through RLS.
SELECT pg_temp.switch_ctx('authenticated', 'a2000000-0000-4000-8000-000000000001');
INSERT INTO public.cities(id, name, slug, state, is_active)
VALUES (
    'b3000000-0000-4000-8000-000000000001',
    'Catalog City',
    'catalog-city',
    'Gujarat',
    true
);
UPDATE public.cities
SET name = 'Catalog City Updated', is_active = false
WHERE id = 'b3000000-0000-4000-8000-000000000001';

INSERT INTO public.colleges(id, city_id, name, short_name, slug, locality, is_active)
VALUES (
    'b4000000-0000-4000-8000-000000000001',
    'b3000000-0000-4000-8000-000000000001',
    'Catalog College',
    'CC',
    'catalog-college',
    'Catalog Area',
    true
);
UPDATE public.colleges
SET name = 'Catalog College Updated', is_active = false
WHERE id = 'b4000000-0000-4000-8000-000000000001';

INSERT INTO public.amenities(id, name, slug, category, is_active)
VALUES (
    'b5000000-0000-4000-8000-000000000001',
    'Catalog Amenity',
    'catalog-amenity',
    'utility',
    true
);
UPDATE public.amenities
SET name = 'Catalog Amenity Updated', is_active = false
WHERE id = 'b5000000-0000-4000-8000-000000000001';
SELECT pg_temp.switch_ctx('postgres');

DO $$
BEGIN
    PERFORM pg_temp.record_test(
        'Catalog',
        'T14_ADMIN_CATALOG_MUTATIONS',
        EXISTS (
            SELECT 1 FROM public.cities
            WHERE id = 'b3000000-0000-4000-8000-000000000001'
              AND name = 'Catalog City Updated'
              AND is_active = false
        ) AND EXISTS (
            SELECT 1 FROM public.colleges
            WHERE id = 'b4000000-0000-4000-8000-000000000001'
              AND name = 'Catalog College Updated'
              AND is_active = false
        ) AND EXISTS (
            SELECT 1 FROM public.amenities
            WHERE id = 'b5000000-0000-4000-8000-000000000001'
              AND name = 'Catalog Amenity Updated'
              AND is_active = false
        ),
        'Admin RLS permits create and deactivate operations for all catalog entities'
    );
END;
$$;

SELECT pg_temp.switch_ctx('authenticated', 'a3000000-0000-4000-8000-000000000001');
DO $$
DECLARE
    v_denied boolean := false;
BEGIN
    BEGIN
        INSERT INTO public.amenities(id, name, slug, category, is_active)
        VALUES (
            'b5000000-0000-4000-8000-000000000002',
            'Denied Amenity',
            'denied-amenity',
            'utility',
            true
        );
    EXCEPTION WHEN insufficient_privilege THEN
        v_denied := true;
    END;
    PERFORM pg_temp.switch_ctx('postgres');
    PERFORM pg_temp.record_test(
        'Catalog',
        'T15_SEEKER_CATALOG_DENIED',
        v_denied,
        'Seeker cannot mutate catalog records'
    );
END;
$$;
SELECT pg_temp.switch_ctx('postgres');

SELECT * FROM pg_temp.phase_38b_test_log ORDER BY seq;
ROLLBACK;
