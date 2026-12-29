-- ============================================================================
-- HostelHelp - Phase 3.2C Reproducible Security & RLS Verification Suite
--
-- Prerequisites:
--   1. Target database must have Phase 3.2A, Phase 3.2B, and Phase 3.2C applied
--      in sequence:
--        - supabase/migrations/20261202175000_phase_3_2a_database_foundation.sql
--        - supabase/migrations/20261202180500_phase_3_2b_functions_triggers_indexes.sql
--        - supabase/migrations/20261203162500_phase_3_2c_rls_grants_storage.sql
--   2. Requires Supabase roles/schemas (anon, authenticated, service_role, auth.*,
--      storage.*): runs directly against local Supabase (`supabase start`) or a
--      disposable PostgreSQL 18+ cluster with an auth + storage compatibility shim.
--   3. Execute with ON_ERROR_STOP=1 as a privileged DB role (postgres / supabase_admin):
--        psql -v ON_ERROR_STOP=1 -f supabase/tests/phase-3-2c-security.sql
--   4. Runs entirely inside BEGIN ... ROLLBACK and leaves zero persistent test rows.
-- ============================================================================

\set ON_ERROR_STOP on

BEGIN;

CREATE TEMP TABLE verify_log (
    seq serial PRIMARY KEY,
    area text NOT NULL,
    test_id text NOT NULL,
    status text NOT NULL,
    detail text NOT NULL
);

CREATE OR REPLACE FUNCTION pg_temp.record(p_area text, p_id text, p_ok boolean, p_detail text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    INSERT INTO verify_log(area, test_id, status, detail)
    VALUES (p_area, p_id, CASE WHEN p_ok THEN 'PASS' ELSE 'FAIL' END, p_detail);
    IF NOT p_ok THEN
        RAISE EXCEPTION '[FAIL] % (%) : %', p_id, p_area, p_detail;
    END IF;
END;
$$;

CREATE OR REPLACE FUNCTION pg_temp.switch_ctx(p_role text, p_uid uuid DEFAULT NULL)
RETURNS void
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
    ELSIF p_role = 'service_role' THEN
        PERFORM set_config('request.jwt.claim.role', 'service_role', true);
        PERFORM set_config('request.jwt.claim.sub', '', true);
        PERFORM set_config('request.jwt.claims', '{"role":"service_role"}', true);
        EXECUTE 'SET LOCAL ROLE service_role';
    ELSE
        RAISE EXCEPTION 'Unknown role context: %', p_role;
    END IF;
END;
$$;

-- ============================================================================
-- 1. CATALOG, RLS FLAGS, POLICY COUNTS, VIEW & EFFECTIVE PRIVILEGES
-- ============================================================================
DO $$
DECLARE
    v_total int;
    v_rls int;
    v_force int;
    v_pub_pols int;
    v_stor_pols int;
    v_stor_policy_names text[];
    v_view_opts text[];
    v_hidden_view_cols int;
    v_buckets int;
    v_pub_privs int;
    v_priv_ok boolean;
BEGIN
    SELECT count(*),
           count(*) FILTER (WHERE c.relrowsecurity),
           count(*) FILTER (WHERE c.relforcerowsecurity)
      INTO v_total, v_rls, v_force
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public' AND c.relkind = 'r';

    PERFORM pg_temp.record('Catalog', 'T01_RLS_REQUIRED_AND_ALL_PUBLIC_TABLES',
        (v_total = v_rls AND NOT EXISTS (
            SELECT unnest(ARRAY[
                'amenities','cities','colleges','conversations','email_dispatch_logs','favourites',
                'inquiries','messages','notification_preferences','notifications','owner_reply_templates',
                'profiles','properties','property_amenities','property_images','property_visit_history',
                'property_visits','public_profiles','reports','room_alerts','room_options','saved_searches',
                'support_messages','support_tickets','verification_records','visit_reminders_sent'
            ]) EXCEPT SELECT tablename::text FROM pg_tables WHERE schemaname='public' AND rowsecurity
        ) AND v_force = 0),
        format('total=%s rls=%s force=%s', v_total, v_rls, v_force));

    SELECT count(*) INTO v_pub_pols FROM pg_policies WHERE schemaname = 'public';
    SELECT count(*) INTO v_stor_pols FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects';
    SELECT array_agg(policyname ORDER BY policyname)
      INTO v_stor_policy_names
      FROM pg_policies
     WHERE schemaname = 'storage' AND tablename = 'objects';
    PERFORM pg_temp.record('Catalog', 'T02_POLICY_COUNTS',
        (
            v_pub_pols = 94
            AND v_stor_pols = 16
            AND v_stor_policy_names = ARRAY[
                'avatars_storage_delete',
                'avatars_storage_insert',
                'avatars_storage_select_anon',
                'avatars_storage_select_auth',
                'avatars_storage_update',
                'hh_require_active',
                'hh_scanned_insert',
                'hh_scanned_update',
                'property_images_public_approved_storage_select',
                'property_images_storage_delete',
                'property_images_storage_insert',
                'property_images_storage_select',
                'verification_evidence_storage_delete_admin',
                'verification_evidence_storage_delete_owner',
                'verification_evidence_storage_insert',
                'verification_evidence_storage_select'
            ]::text[]
        ),
        format('public_policies=%s storage_policies=%s storage_names=%s',
               v_pub_pols, v_stor_pols, v_stor_policy_names));

    SELECT c.reloptions INTO v_view_opts
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public' AND c.relname = 'public_property_listings' AND c.relkind = 'v';

    SELECT count(*) INTO v_hidden_view_cols
      FROM information_schema.columns
     WHERE table_schema = 'public'
       AND table_name = 'public_property_listings'
       AND column_name IN ('phone', 'email', 'full_name', 'deleted_at', 'status', 'archived_at', 'created_at', 'updated_at', 'total_beds');

    PERFORM pg_temp.record('View', 'T03_PUBLIC_VIEW_SECURITY_INVOKER',
        (v_view_opts @> ARRAY['security_invoker=true'] AND v_hidden_view_cols = 0),
        format('reloptions=%s hidden_cols=%s', v_view_opts, v_hidden_view_cols));

    SELECT count(*) INTO v_buckets
      FROM storage.buckets
     WHERE (id = 'property-images' AND public = false AND file_size_limit = 5242880 AND allowed_mime_types = ARRAY['image/jpeg','image/png','image/webp'])
        OR (id = 'verification-evidence' AND public = false AND file_size_limit = 10485760 AND allowed_mime_types = ARRAY['image/jpeg','image/png','application/pdf'])
        OR (id = 'avatars' AND public = true AND file_size_limit = 2097152 AND allowed_mime_types = ARRAY['image/jpeg','image/png','image/webp']);

    PERFORM pg_temp.record('Storage', 'T04_STORAGE_BUCKETS',
        (v_buckets = 3),
        format('matched_buckets=%s', v_buckets));

    SELECT count(*) INTO v_pub_privs
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public'
       AND c.relkind IN ('r', 'v')
       AND has_table_privilege('public', c.oid, 'SELECT, INSERT, UPDATE, DELETE');

    PERFORM pg_temp.record('Grants', 'T05_ZERO_PUBLIC_TABLE_GRANTS',
        (v_pub_privs = 0),
        format('public_priv_relations=%s', v_pub_privs));

    v_priv_ok := (
        -- profiles Option A
        NOT has_table_privilege('authenticated', 'public.profiles', 'UPDATE')
        AND NOT has_column_privilege('authenticated', 'public.profiles', 'role', 'UPDATE')
        AND NOT has_column_privilege('authenticated', 'public.profiles', 'is_verified_owner', 'UPDATE')
        AND NOT has_column_privilege('authenticated', 'public.profiles', 'is_active', 'UPDATE')
        AND NOT has_column_privilege('authenticated', 'public.profiles', 'deleted_at', 'UPDATE')
        AND has_column_privilege('authenticated', 'public.profiles', 'full_name', 'UPDATE')
        -- properties UPDATE + narrowed INSERT
        AND NOT has_table_privilege('authenticated', 'public.properties', 'UPDATE')
        AND NOT has_column_privilege('authenticated', 'public.properties', 'owner_id', 'UPDATE')
        AND NOT has_column_privilege('authenticated', 'public.properties', 'published_at', 'UPDATE')
        AND NOT has_column_privilege('authenticated', 'public.properties', 'id', 'UPDATE')
        AND NOT has_column_privilege('authenticated', 'public.properties', 'created_at', 'UPDATE')
        AND NOT has_column_privilege('authenticated', 'public.properties', 'updated_at', 'UPDATE')
        AND NOT has_table_privilege('authenticated', 'public.properties', 'INSERT')
        AND has_column_privilege('authenticated', 'public.properties', 'owner_id', 'INSERT')
        AND has_column_privilege('authenticated', 'public.properties', 'status', 'INSERT')
        AND NOT has_column_privilege('authenticated', 'public.properties', 'is_verified', 'INSERT')
        AND NOT has_column_privilege('authenticated', 'public.properties', 'published_at', 'INSERT')
        AND NOT has_column_privilege('authenticated', 'public.properties', 'archived_at', 'INSERT')
        AND NOT has_column_privilege('authenticated', 'public.properties', 'created_at', 'INSERT')
        AND NOT has_column_privilege('authenticated', 'public.properties', 'updated_at', 'INSERT')
        -- inquiries narrowed INSERT
        AND NOT has_table_privilege('authenticated', 'public.inquiries', 'INSERT')
        AND has_column_privilege('authenticated', 'public.inquiries', 'seeker_id', 'INSERT')
        AND NOT has_column_privilege('authenticated', 'public.inquiries', 'owner_id', 'INSERT')
        AND NOT has_column_privilege('authenticated', 'public.inquiries', 'status', 'INSERT')
        AND NOT has_column_privilege('authenticated', 'public.inquiries', 'created_at', 'INSERT')
        AND NOT has_column_privilege('authenticated', 'public.inquiries', 'updated_at', 'INSERT')
        -- anon hidden columns & notifications read-only updates
        AND NOT has_column_privilege('anon', 'public.public_profiles', 'display_name', 'SELECT')
        AND NOT has_column_privilege('anon', 'public.room_options', 'total_beds', 'SELECT')
        AND NOT has_column_privilege('anon', 'public.properties', 'created_at', 'SELECT')
        AND NOT has_column_privilege('authenticated', 'public.notifications', 'title', 'UPDATE')
        AND has_column_privilege('authenticated', 'public.notifications', 'is_read', 'UPDATE')
    );

    PERFORM pg_temp.record('Grants', 'T06_EFFECTIVE_COLUMN_PRIVILEGES', v_priv_ok, 'Verified protected column grants via has_column_privilege');
END
$$;

-- ============================================================================
-- 2. SEED ISOLATED FIXTURES
-- ============================================================================
DO $$
DECLARE
    c_ahm uuid := '11111111-1111-4111-8111-111111111101';
    c_inact uuid := '11111111-1111-4111-8111-111111111102';
    col_ld uuid := '22222222-2222-4222-8222-222222222201';
    am_wifi uuid := '33333333-3333-4333-8333-333333333301';

    u_seeker1 uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
    u_seeker2 uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2';
    u_owner1  uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1';
    u_owner2  uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2';
    u_admin1  uuid := 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1';

    p_pub      uuid := 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1';
    p_draft    uuid := 'dddddddd-dddd-4ddd-8ddd-ddddddddddd2';
    p_pend     uuid := 'dddddddd-dddd-4ddd-8ddd-ddddddddddd3';
    p_rej      uuid := 'dddddddd-dddd-4ddd-8ddd-ddddddddddd4';
    p_chg      uuid := 'dddddddd-dddd-4ddd-8ddd-ddddddddddd5';
    p_susp     uuid := 'dddddddd-dddd-4ddd-8ddd-ddddddddddd6';
    p_arch     uuid := 'dddddddd-dddd-4ddd-8ddd-ddddddddddd7';
    p_o2_pub   uuid := 'dddddddd-dddd-4ddd-8ddd-ddddddddddd9';
    p_cascade  uuid := 'dddddddd-dddd-4ddd-8ddd-ddddddddddda';

    r_pub_ok   uuid := 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1';
    r_draft    uuid := 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee3';
    r_pend     uuid := 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee4';
    r_o2_pub   uuid := 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee5';
    r_cascade  uuid := 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee6';

    vr_pend uuid := 'ffffffff-ffff-4fff-8fff-fffffffffff1';
    vr_chg  uuid := 'ffffffff-ffff-4fff-8fff-fffffffffff2';
    vr_rej  uuid := 'ffffffff-ffff-4fff-8fff-fffffffffff3';
    vr_app  uuid := 'ffffffff-ffff-4fff-8fff-fffffffffff4';
    vr_susp uuid := 'ffffffff-ffff-4fff-8fff-fffffffffff5';
    vr_o2   uuid := 'ffffffff-ffff-4fff-8fff-fffffffffff6';
BEGIN
    INSERT INTO public.cities(id, name, slug, state, tagline, is_launch_city, is_active, display_order) VALUES
      (c_ahm, 'Fixture City', 'fixture-city', 'Gujarat', 'Launch city', true, true, 1),
      (c_inact, 'OldCity', 'oldcity', 'Gujarat', 'Inactive', false, false, 99);

    INSERT INTO public.colleges(id, city_id, name, short_name, slug, locality, latitude, longitude, is_active) VALUES
      (col_ld, c_ahm, 'L.D. College of Engineering', 'LDCE', 'ldce', 'Navrangpura', 23.0338, 72.5466, true);

    INSERT INTO public.amenities(id, name, slug, category, icon_name, is_active) VALUES
      (am_wifi, 'Fixture Wi-Fi', 'fixture-wifi', 'utility', 'wifi', true);

    INSERT INTO auth.users(id, email, raw_user_meta_data) VALUES
      (u_seeker1, 'sec_s1@example.test', '{"role":"seeker","user_type":"student","full_name":"Seeker One","display_name":"SeekerOne"}'::jsonb),
      (u_seeker2, 'sec_s2@example.test', '{"role":"seeker","user_type":"working_professional","full_name":"Seeker Two","display_name":"SeekerTwo"}'::jsonb),
      (u_owner1,  'sec_o1@example.test', '{"role":"owner","full_name":"Owner One","display_name":"OwnerOne","host_display_name":"OwnerOne Host"}'::jsonb),
      (u_owner2,  'sec_o2@example.test', '{"role":"owner","full_name":"Owner Two","display_name":"OwnerTwo","host_display_name":"OwnerTwo Host"}'::jsonb),
      (u_admin1,  'sec_ad@example.test', '{"role":"owner","full_name":"Admin One","display_name":"AdminOne"}'::jsonb);

    UPDATE public.profiles SET role = 'admin', user_type = NULL WHERE id = u_admin1;
    UPDATE public.profiles SET is_verified_owner = true WHERE id IN (u_owner1, u_owner2);

    INSERT INTO public.notifications(id, user_id, type, title, body) VALUES
      ('99999999-9999-4999-8999-999999999901', u_seeker1, 'system', 'Welcome', 'Hello Seeker 1');

    INSERT INTO public.properties(id, owner_id, city_id, nearby_college_id, title, slug, description, property_type, gender_policy, locality, address_line, postal_code, is_available, status, is_verified, published_at, archived_at) VALUES
      (p_pub,     u_owner1, c_ahm, col_ld, 'Sunrise Boys Hostel',     'sec-sunrise-boys',  'Clean student accommodation near LDCE campus.', 'hostel', 'boys',  'Navrangpura', '12 University Rd', '380009', true,  'approved',  true,  now() - interval '2 days', NULL),
      (p_draft,   u_owner1, c_ahm, col_ld, 'Draft Student PG',        'sec-draft-pg',      'Draft listing waiting for owner completion.',   'pg',     'co_ed', 'Paldi',       '22 Paldi Rd',      '380007', false, 'draft',     false, NULL, NULL),
      (p_pend,    u_owner1, c_ahm, col_ld, 'Pending Review Hostel',   'sec-pending-hostel','Submitted listing currently under admin review.','hostel','girls', 'Vastrapur',   '33 Lake Rd',       '380015', false, 'pending',   false, NULL, NULL),
      (p_rej,     u_owner1, c_ahm, col_ld, 'Rejected Hostel Listing', 'sec-rejected-host', 'Rejected listing awaiting owner updates.',      'hostel', 'co_ed', 'Bopal',       '44 Main St',       '380058', false, 'rejected',  false, NULL, NULL),
      (p_chg,     u_owner1, c_ahm, col_ld, 'Changes Requested PG',    'sec-changes-pg',    'Listing where admin requested changes.',        'pg',     'co_ed', 'Thaltej',     '55 Cross Rd',      '380054', false, 'draft',     false, NULL, NULL),
      (p_susp,    u_owner1, c_ahm, col_ld, 'Suspended PG Listing',    'sec-suspended-pg',  'Listing suspended by moderation policy.',       'pg',     'boys',  'Gota',        '66 Highway Rd',    '382481', false, 'suspended', false, now() - interval '10 days', NULL),
      (p_arch,    u_owner1, c_ahm, col_ld, 'Archived Old Hostel',     'sec-archived-host', 'Archived listing hidden from public search.',   'hostel', 'boys',  'Satellite',   '77 Ring Rd',       '380015', false, 'approved',  true,  now() - interval '20 days', now() - interval '1 day'),
      (p_o2_pub,  u_owner2, c_ahm, col_ld, 'Owner2 Public Hostel',    'sec-o2-public',     'Approved listing owned by second hostel owner.','hostel','co_ed', 'Memnagar',    '99 Campus Rd',     '380052', true,  'approved',  true,  now() - interval '1 day', NULL),
      (p_cascade, u_owner1, c_ahm, col_ld, 'Cascade Test Draft',      'sec-cascade-draft', 'Disposable draft for F-08 cascade delete test.','pg',     'co_ed', 'Ellisbridge', '10 Riverfront',    '380006', false, 'draft',     false, NULL, NULL);

    INSERT INTO public.room_options(id, property_id, label, room_type, sharing_capacity, monthly_rent_inr, security_deposit_inr, total_beds, available_beds, is_available, sort_order) VALUES
      (r_pub_ok,  p_pub,     'Twin AC',      'twin_sharing', 2, 8500, 8500, 10, 4, true, 1),
      (r_draft,   p_draft,   'Draft Twin',   'twin_sharing', 2, 7000, 7000,  4, 2, true, 1),
      (r_pend,    p_pend,    'Pending Twin', 'twin_sharing', 2, 7500, 7500,  4, 2, true, 1),
      (r_o2_pub,  p_o2_pub,  'O2 Twin',      'twin_sharing', 2, 9000, 9000,  8, 3, true, 1),
      (r_cascade, p_cascade, 'Cascade Twin', 'twin_sharing', 2, 6500, 6500,  4, 2, true, 1);

    INSERT INTO public.property_images(id, property_id, storage_path, caption, alt_text, is_cover, sort_order) VALUES
      ('77777777-7777-4777-8777-777777777701', p_pub,     u_owner1 || '/' || p_pub     || '/cover.jpg',   'Front', 'Front exterior', true, 1),
      ('77777777-7777-4777-8777-777777777702', p_draft,   u_owner1 || '/' || p_draft   || '/draft.jpg',   'Draft', 'Draft room',     true, 1),
      ('77777777-7777-4777-8777-777777777703', p_pend,    u_owner1 || '/' || p_pend    || '/pend.jpg',    'Pend',  'Pending room',   true, 1),
      ('77777777-7777-4777-8777-777777777704', p_cascade, u_owner1 || '/' || p_cascade || '/cascade.jpg', 'Casc',  'Cascade room',   true, 1),
      ('77777777-7777-4777-8777-777777777705', p_o2_pub,  u_owner2 || '/' || p_o2_pub  || '/cover.jpg',   'O2',    'Owner2 exterior',true, 1);

    INSERT INTO public.verification_records(id, property_id, submitted_by, reviewed_by, decision, evidence_notes, evidence_storage_paths, review_notes, reviewed_at) VALUES
      (vr_pend, p_pend,   u_owner1, NULL,     'pending',           'Pending evidence',  ARRAY[u_owner1 || '/' || p_pend || '/ev_pend.pdf'], NULL, NULL),
      (vr_chg,  p_chg,    u_owner1, u_admin1, 'changes_requested', 'Changes evidence',  ARRAY[u_owner1 || '/' || p_chg  || '/ev_chg.pdf'],  'Clarify bill',   now() - interval '1 day'),
      (vr_rej,  p_rej,    u_owner1, u_admin1, 'rejected',          'Rejected evidence', ARRAY[u_owner1 || '/' || p_rej  || '/ev_rej.pdf'],  'Mismatch',       now() - interval '2 days'),
      (vr_app,  p_pub,    u_owner1, u_admin1, 'approved',          'Approved evidence', ARRAY[u_owner1 || '/' || p_pub  || '/ev_app.pdf'],  'Verified',       now() - interval '2 days'),
      (vr_susp, p_susp,   u_owner1, u_admin1, 'suspended',         'Suspend evidence',  ARRAY[u_owner1 || '/' || p_susp || '/ev_susp.pdf'], 'Policy breach',  now() - interval '1 day'),
      (vr_o2,   p_o2_pub, u_owner2, u_admin1, 'approved',          'O2 evidence',       ARRAY[u_owner2 || '/' || p_o2_pub || '/ev_o2.pdf'], 'Verified',       now() - interval '1 day');

    INSERT INTO storage.objects(bucket_id, name, owner) VALUES
      ('property-images',       u_owner1 || '/' || p_draft   || '/draft.jpg',   u_owner1),
      ('property-images',       u_owner1 || '/' || p_draft   || '/unref.jpg',   u_owner1),
      ('verification-evidence', u_owner1 || '/' || p_pend    || '/ev_pend.pdf', u_owner1),
      ('verification-evidence', u_owner1 || '/' || p_chg     || '/ev_chg.pdf',  u_owner1),
      ('verification-evidence', u_owner1 || '/' || p_rej     || '/ev_rej.pdf',  u_owner1),
      ('verification-evidence', u_owner1 || '/' || p_pub     || '/ev_app.pdf',  u_owner1),
      ('verification-evidence', u_owner1 || '/' || p_susp    || '/ev_susp.pdf', u_owner1),
      ('verification-evidence', u_owner1 || '/' || p_draft   || '/ev_unref.pdf',u_owner1);
END
$$;

-- ============================================================================
-- 3. ANON VISIBILITY & PRIVATE TABLE DENIAL
-- ============================================================================
DO $$
DECLARE
    v_cnt int;
    v_code text;
    v_tbl text;
BEGIN
    PERFORM pg_temp.switch_ctx('anon', NULL);
    SELECT count(*) INTO v_cnt FROM public.public_property_listings
    WHERE id::text LIKE 'dddddddd-dddd-4ddd-8ddd-ddddddddddd%';
    PERFORM pg_temp.switch_ctx('postgres', NULL);
    PERFORM pg_temp.record('Anon', 'T07_ANON_PUBLIC_VIEW', (v_cnt = 2), format('public_listings=%s', v_cnt));

    FOREACH v_tbl IN ARRAY ARRAY['profiles','favourites','inquiries','conversations','messages','verification_records','reports','notifications'] LOOP
        v_code := 'OK';
        BEGIN
            PERFORM pg_temp.switch_ctx('anon', NULL);
            EXECUTE format('SELECT count(*) FROM public.%I', v_tbl);
        EXCEPTION WHEN insufficient_privilege THEN
            v_code := SQLSTATE;
        END;
        PERFORM pg_temp.switch_ctx('postgres', NULL);
        PERFORM pg_temp.record('Anon', 'T08_ANON_PRIV_' || v_tbl, (v_code = '42501'), format('sqlstate=%s', v_code));
    END LOOP;

    v_code := 'OK';
    BEGIN
        PERFORM pg_temp.switch_ctx('anon', NULL);
        EXECUTE 'SELECT * FROM public.properties';
    EXCEPTION WHEN insufficient_privilege THEN
        v_code := SQLSTATE;
    END;
    PERFORM pg_temp.switch_ctx('postgres', NULL);
    PERFORM pg_temp.record('Anon', 'T09_ANON_SELECT_STAR_PROPS', (v_code = '42501'), format('sqlstate=%s', v_code));
END
$$;

-- ============================================================================
-- 4. SEEKER ISOLATION, NARROWED INQUIRY INSERT, UNREAD & READ RPC
-- ============================================================================
DO $$
DECLARE
    u_seeker1 uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
    u_seeker2 uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2';
    u_owner1  uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1';
    p_pub     uuid := 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1';
    p_draft   uuid := 'dddddddd-dddd-4ddd-8ddd-ddddddddddd2';
    r_pub_ok  uuid := 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1';
    v_inq_id  uuid := '12345678-1234-4123-8123-123456789002';
    v_conv_id uuid;
    v_owner_derived uuid;
    v_status_derived text;
    v_unread int;
    v_cnt int;
    v_code text;
BEGIN
    -- Narrowed seeker inquiry INSERT (no owner_id, status, created_at, updated_at supplied)
    PERFORM pg_temp.switch_ctx('authenticated', u_seeker1);
    INSERT INTO public.inquiries(id, property_id, room_option_id, seeker_id, occupant_count, initial_message)
    VALUES (v_inq_id, p_pub, r_pub_ok, u_seeker1, 1, 'Hello, checking availability for next semester.');
    SELECT owner_id, status INTO v_owner_derived, v_status_derived FROM public.inquiries WHERE id = v_inq_id;
    SELECT id INTO v_conv_id FROM public.conversations WHERE inquiry_id = v_inq_id;
    PERFORM pg_temp.switch_ctx('postgres', NULL);

    PERFORM pg_temp.record('Seeker', 'T10_NARROWED_INQUIRY_INSERT',
        (v_owner_derived = u_owner1 AND v_status_derived = 'open' AND v_conv_id IS NOT NULL),
        format('owner=%s status=%s conv=%s', v_owner_derived, v_status_derived, v_conv_id));

    -- Forged inquiry INSERT fields rejected at grant layer (status, owner_id, created_at)
    v_code := 'OK';
    BEGIN
        PERFORM pg_temp.switch_ctx('authenticated', u_seeker2);
        INSERT INTO public.inquiries(property_id, room_option_id, seeker_id, occupant_count, initial_message, status)
        VALUES (p_pub, r_pub_ok, u_seeker2, 1, 'Attempting forged status on inquiry.', 'closed');
    EXCEPTION WHEN insufficient_privilege THEN
        v_code := SQLSTATE;
    END;
    PERFORM pg_temp.switch_ctx('postgres', NULL);
    PERFORM pg_temp.record('Seeker', 'T11A_INQUIRY_FORGED_STATUS_BLOCKED', (v_code = '42501'), format('sqlstate=%s', v_code));

    v_code := 'OK';
    BEGIN
        PERFORM pg_temp.switch_ctx('authenticated', u_seeker2);
        INSERT INTO public.inquiries(property_id, room_option_id, seeker_id, owner_id, occupant_count, initial_message)
        VALUES (p_pub, r_pub_ok, u_seeker2, u_owner1, 1, 'Attempting forged owner_id on inquiry.');
    EXCEPTION WHEN insufficient_privilege THEN
        v_code := SQLSTATE;
    END;
    PERFORM pg_temp.switch_ctx('postgres', NULL);
    PERFORM pg_temp.record('Seeker', 'T11B_INQUIRY_FORGED_OWNER_BLOCKED', (v_code = '42501'), format('sqlstate=%s', v_code));

    v_code := 'OK';
    BEGIN
        PERFORM pg_temp.switch_ctx('authenticated', u_seeker2);
        INSERT INTO public.inquiries(property_id, room_option_id, seeker_id, occupant_count, initial_message, created_at)
        VALUES (p_pub, r_pub_ok, u_seeker2, 1, 'Attempting forged timestamp on inquiry.', '2020-01-01Z');
    EXCEPTION WHEN insufficient_privilege THEN
        v_code := SQLSTATE;
    END;
    PERFORM pg_temp.switch_ctx('postgres', NULL);
    PERFORM pg_temp.record('Seeker', 'T11C_INQUIRY_FORGED_TIMESTAMP_BLOCKED', (v_code = '42501'), format('sqlstate=%s', v_code));

    -- Message reply + mark_conversation_messages_read + Seeker2 isolation
    PERFORM pg_temp.switch_ctx('authenticated', u_owner1);
    INSERT INTO public.messages(conversation_id, sender_id, body) VALUES (v_conv_id, u_owner1, 'Room is available.');
    PERFORM pg_temp.switch_ctx('authenticated', u_seeker1);
    PERFORM public.mark_conversation_messages_read(v_conv_id);
    SELECT seeker_unread_count INTO v_unread FROM public.conversations WHERE id = v_conv_id;
    PERFORM pg_temp.switch_ctx('authenticated', u_seeker2);
    SELECT count(*) INTO v_cnt FROM public.conversations;
    PERFORM pg_temp.switch_ctx('postgres', NULL);

    PERFORM pg_temp.record('Seeker', 'T12_CHAT_READ_RPC_AND_ISOLATION',
        (v_unread = 0 AND v_cnt = 0),
        format('unread=%s seeker2_convs=%s', v_unread, v_cnt));

    -- Option A, favourite draft denial & notification lock
    v_code := 'OK';
    BEGIN
        PERFORM pg_temp.switch_ctx('authenticated', u_seeker1);
        UPDATE public.profiles SET role = 'admin' WHERE id = u_seeker1;
    EXCEPTION WHEN insufficient_privilege THEN
        v_code := SQLSTATE;
    END;
    PERFORM pg_temp.switch_ctx('postgres', NULL);
    PERFORM pg_temp.record('Seeker', 'T13_PROFILE_ROLE_LOCK', (v_code = '42501'), format('sqlstate=%s', v_code));

    v_code := 'OK';
    BEGIN
        PERFORM pg_temp.switch_ctx('authenticated', u_seeker1);
        INSERT INTO public.favourites(seeker_id, property_id) VALUES (u_seeker1, p_draft);
    EXCEPTION WHEN insufficient_privilege THEN
        v_code := SQLSTATE;
    END;
    PERFORM pg_temp.switch_ctx('postgres', NULL);
    PERFORM pg_temp.record('Seeker', 'T14A_FAV_DRAFT_BLOCKED', (v_code = '42501'), format('sqlstate=%s', v_code));

    PERFORM pg_temp.switch_ctx('authenticated', u_seeker1);
    UPDATE public.notifications SET is_read = true, read_at = now() WHERE user_id = u_seeker1;
    PERFORM pg_temp.switch_ctx('postgres', NULL);

    v_code := 'OK';
    BEGIN
        PERFORM pg_temp.switch_ctx('authenticated', u_seeker1);
        UPDATE public.notifications SET title = 'Forged' WHERE user_id = u_seeker1;
    EXCEPTION WHEN insufficient_privilege THEN
        v_code := SQLSTATE;
    END;
    PERFORM pg_temp.switch_ctx('postgres', NULL);
    PERFORM pg_temp.record('Seeker', 'T14B_NOTIFICATION_TITLE_LOCKED', (v_code = '42501'), format('sqlstate=%s', v_code));
END
$$;

-- ============================================================================
-- 5. OWNER & ADMIN INSERT / MODERATION / SERVICE_ROLE TRANSFER BOUNDARIES
-- ============================================================================
DO $$
DECLARE
    u_owner1 uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1';
    u_owner2 uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2';
    u_admin1 uuid := 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1';
    c_ahm    uuid := '11111111-1111-4111-8111-111111111101';
    col_ld   uuid := '22222222-2222-4222-8222-222222222201';
    p_draft  uuid := 'dddddddd-dddd-4ddd-8ddd-ddddddddddd2';
    p_pend   uuid := 'dddddddd-dddd-4ddd-8ddd-ddddddddddd3';
    p_o2_pub uuid := 'dddddddd-dddd-4ddd-8ddd-ddddddddddd9';
    p_own_ins uuid := 'dddddddd-dddd-4ddd-8ddd-dddddddddddc';
    p_adm_ins uuid := 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
    p_adm_mod uuid := 'dddddddd-dddd-4ddd-8ddd-ddddddddddde';
    vr_adm    uuid := 'ffffffff-ffff-4fff-8fff-fffffffffffd';
    v_real_owner uuid;
    v_stat text;
    v_ver boolean;
    v_pub timestamptz;
    v_cnt int;
    v_code text;
BEGIN
    -- Owner INSERT with spoofed owner_id -> overwritten to auth.uid(), defaults enforced
    PERFORM pg_temp.switch_ctx('authenticated', u_owner1);
    INSERT INTO public.properties(id, owner_id, city_id, title, slug, description, property_type, gender_policy, locality, address_line, status)
    VALUES (p_own_ins, u_owner2, c_ahm, 'Owner Narrow Insert', 'sec-owner-narrow-ins', 'Testing owner narrowed insert behavior.', 'pg', 'co_ed', 'Paldi', '1 Main Rd', 'draft');
    SELECT owner_id, status, is_verified, published_at INTO v_real_owner, v_stat, v_ver, v_pub
      FROM public.properties WHERE id = p_own_ins;
    PERFORM pg_temp.switch_ctx('postgres', NULL);

    PERFORM pg_temp.record('Owner', 'T15_OWNER_INSERT_OVERWRITES_OWNER_ID',
        (v_real_owner = u_owner1 AND v_stat = 'draft' AND v_ver = false AND v_pub IS NULL),
        format('owner=%s status=%s ver=%s pub=%s', v_real_owner, v_stat, v_ver, v_pub));

    -- Owner forged INSERT checks (status='approved', is_verified, published_at)
    v_code := 'OK';
    BEGIN
        PERFORM pg_temp.switch_ctx('authenticated', u_owner1);
        INSERT INTO public.properties(owner_id, city_id, title, slug, description, property_type, gender_policy, locality, address_line, status)
        VALUES (u_owner1, c_ahm, 'Forged Approved', 'sec-forged-app', 'Attempt approved insert as owner.', 'hostel', 'boys', 'Paldi', '2 Main Rd', 'approved');
    EXCEPTION WHEN insufficient_privilege THEN
        v_code := SQLSTATE;
    END;
    PERFORM pg_temp.switch_ctx('postgres', NULL);
    PERFORM pg_temp.record('Owner', 'T16_OWNER_FORGED_APPROVED_BLOCKED', (v_code = '42501'), format('sqlstate=%s', v_code));

    v_code := 'OK';
    BEGIN
        PERFORM pg_temp.switch_ctx('authenticated', u_owner1);
        INSERT INTO public.properties(owner_id, city_id, title, slug, description, property_type, gender_policy, locality, address_line, is_verified)
        VALUES (u_owner1, c_ahm, 'Forged Verified', 'sec-forged-ver', 'Attempt is_verified insert as owner.', 'hostel', 'boys', 'Paldi', '3 Main Rd', true);
    EXCEPTION WHEN insufficient_privilege THEN
        v_code := SQLSTATE;
    END;
    PERFORM pg_temp.switch_ctx('postgres', NULL);
    PERFORM pg_temp.record('Owner', 'T17_OWNER_FORGED_IS_VERIFIED_GRANT_DENIED', (v_code = '42501'), format('sqlstate=%s', v_code));

    v_code := 'OK';
    BEGIN
        PERFORM pg_temp.switch_ctx('authenticated', u_owner1);
        INSERT INTO public.properties(owner_id, city_id, title, slug, description, property_type, gender_policy, locality, address_line, published_at)
        VALUES (u_owner1, c_ahm, 'Forged Published', 'sec-forged-pub', 'Attempt published_at insert as owner.', 'hostel', 'boys', 'Paldi', '4 Main Rd', now());
    EXCEPTION WHEN insufficient_privilege THEN
        v_code := SQLSTATE;
    END;
    PERFORM pg_temp.switch_ctx('postgres', NULL);
    PERFORM pg_temp.record('Owner', 'T18_OWNER_FORGED_PUBLISHED_AT_GRANT_DENIED', (v_code = '42501'), format('sqlstate=%s', v_code));

    -- Owner cross-owner visibility, self-approval, and freeze checks
    PERFORM pg_temp.switch_ctx('authenticated', u_owner2);
    SELECT count(*) INTO v_cnt FROM public.properties WHERE owner_id = u_owner1 AND status <> 'approved';
    PERFORM pg_temp.switch_ctx('postgres', NULL);
    PERFORM pg_temp.record('Owner', 'T19A_OWNER2_PRIVATE_PROPS_HIDDEN', (v_cnt = 0), format('visible=%s', v_cnt));

    v_code := 'OK';
    BEGIN
        PERFORM pg_temp.switch_ctx('authenticated', u_owner1);
        UPDATE public.properties SET status = 'approved', is_verified = true WHERE id = p_draft;
    EXCEPTION WHEN insufficient_privilege THEN
        v_code := SQLSTATE;
    END;
    PERFORM pg_temp.switch_ctx('postgres', NULL);
    PERFORM pg_temp.record('Owner', 'T19B_OWNER_SELF_APPROVE_BLOCKED', (v_code = '42501'), format('sqlstate=%s', v_code));

    v_code := 'OK';
    BEGIN
        PERFORM pg_temp.switch_ctx('authenticated', u_owner1);
        UPDATE public.properties SET title = 'Edit During Freeze' WHERE id = p_pend;
    EXCEPTION WHEN insufficient_privilege THEN
        v_code := SQLSTATE;
    END;
    PERFORM pg_temp.switch_ctx('postgres', NULL);
    PERFORM pg_temp.record('Owner', 'T20_OWNER_PENDING_FREEZE_BLOCKED', (v_code = '42501'), format('sqlstate=%s', v_code));

    -- Admin narrowed INSERT on behalf of owner1 works; direct approved INSERT & is_verified/owner_id tamper blocked
    PERFORM pg_temp.switch_ctx('authenticated', u_admin1);
    INSERT INTO public.properties(id, owner_id, city_id, nearby_college_id, title, slug, description, property_type, gender_policy, locality, address_line, is_available, status)
    VALUES (p_adm_ins, u_owner1, c_ahm, col_ld, 'Admin Created Draft', 'sec-admin-created', 'Admin creating a draft listing for owner.', 'hostel', 'boys', 'Paldi', '5 Main Rd', false, 'draft');
    SELECT owner_id, status, is_verified INTO v_real_owner, v_stat, v_ver FROM public.properties WHERE id = p_adm_ins;
    PERFORM pg_temp.switch_ctx('postgres', NULL);

    PERFORM pg_temp.record('Admin', 'T21A_ADMIN_INSERT_FOR_OWNER_ALLOWED',
        (v_real_owner = u_owner1 AND v_stat = 'draft' AND v_ver = false),
        format('owner=%s status=%s ver=%s', v_real_owner, v_stat, v_ver));

    v_code := 'OK';
    BEGIN
        PERFORM pg_temp.switch_ctx('authenticated', u_admin1);
        INSERT INTO public.properties(owner_id, city_id, title, slug, description, property_type, gender_policy, locality, address_line, status)
        VALUES (u_owner1, c_ahm, 'Admin Direct Approved', 'sec-admin-dir-app', 'Admin attempting direct approved insert.', 'hostel', 'boys', 'Paldi', '6 Main Rd', 'approved');
    EXCEPTION WHEN check_violation THEN
        v_code := SQLSTATE;
    END;
    PERFORM pg_temp.switch_ctx('postgres', NULL);
    PERFORM pg_temp.record('Admin', 'T21B_ADMIN_DIRECT_APPROVED_INSERT_BLOCKED', (v_code = '23514'), format('sqlstate=%s', v_code));

    v_code := 'OK';
    BEGIN
        PERFORM pg_temp.switch_ctx('authenticated', u_admin1);
        UPDATE public.properties SET owner_id = u_owner2 WHERE id = p_o2_pub;
    EXCEPTION WHEN insufficient_privilege THEN
        v_code := SQLSTATE;
    END;
    PERFORM pg_temp.switch_ctx('postgres', NULL);
    PERFORM pg_temp.record('Admin', 'T22_ADMIN_OWNER_TRANSFER_BLOCKED', (v_code = '42501'), format('sqlstate=%s', v_code));

    -- Admin moderation approval on dedicated pending listing
    INSERT INTO public.properties(id, owner_id, city_id, nearby_college_id, title, slug, description, property_type, gender_policy, locality, address_line, is_available, status, is_verified)
    VALUES (p_adm_mod, u_owner1, c_ahm, col_ld, 'Admin Mod Target', 'sec-admin-mod', 'Listing pending verification approval test.', 'hostel', 'boys', 'Navrangpura', '15 Test Rd', false, 'pending', false);
    INSERT INTO public.room_options(property_id, label, room_type, sharing_capacity, monthly_rent_inr, security_deposit_inr, total_beds, available_beds, is_available)
    VALUES (p_adm_mod, 'Target Twin', 'twin_sharing', 2, 8000, 8000, 4, 2, true);
    INSERT INTO public.property_images(property_id, storage_path, caption, alt_text, is_cover)
    VALUES (p_adm_mod, u_owner1 || '/' || p_adm_mod || '/c.jpg', 'Cover', 'Cover', true);
    INSERT INTO public.verification_records(id, property_id, submitted_by, decision, evidence_notes, evidence_storage_paths)
    VALUES (vr_adm, p_adm_mod, u_owner1, 'pending', 'Proof', ARRAY[u_owner1 || '/' || p_adm_mod || '/ev.pdf']);

    PERFORM pg_temp.switch_ctx('authenticated', u_admin1);
    UPDATE public.verification_records SET decision = 'approved', reviewed_by = u_admin1, review_notes = 'Verified' WHERE id = vr_adm;
    UPDATE public.properties SET status = 'approved', is_verified = true, is_available = true WHERE id = p_adm_mod;
    PERFORM pg_temp.switch_ctx('postgres', NULL);
    SELECT status, is_verified INTO v_stat, v_ver FROM public.properties WHERE id = p_adm_mod;
    PERFORM pg_temp.record('Admin', 'T23_ADMIN_MODERATION_APPROVED', (v_stat = 'approved' AND v_ver = true), format('status=%s ver=%s', v_stat, v_ver));

    -- service_role atomic ownership transfer
    PERFORM pg_temp.switch_ctx('service_role', NULL);
    UPDATE public.properties
       SET owner_id = u_owner1, status = 'draft', is_verified = false, is_available = false, published_at = NULL
     WHERE id = p_o2_pub;
    PERFORM pg_temp.switch_ctx('postgres', NULL);
    SELECT owner_id, status, is_verified, published_at INTO v_real_owner, v_stat, v_ver, v_pub FROM public.properties WHERE id = p_o2_pub;
    PERFORM pg_temp.record('ServiceRole', 'T24_SERVICE_ROLE_TRANSFER_OK',
        (v_real_owner = u_owner1 AND v_stat = 'draft' AND v_ver = false AND v_pub IS NULL),
        format('owner=%s status=%s ver=%s pub=%s', v_real_owner, v_stat, v_ver, v_pub));
END
$$;

-- ============================================================================
-- 6. STORAGE UPLOADS, REFERENCED DELETE LOCKS & 3.2B / F-08 REGRESSIONS
-- ============================================================================
DO $$
DECLARE
    u_owner1  uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1';
    u_owner2  uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2';
    u_admin1  uuid := 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1';
    p_pub     uuid := 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1';
    p_draft   uuid := 'dddddddd-dddd-4ddd-8ddd-ddddddddddd2';
    p_pend    uuid := 'dddddddd-dddd-4ddd-8ddd-ddddddddddd3';
    p_rej     uuid := 'dddddddd-dddd-4ddd-8ddd-ddddddddddd4';
    p_chg     uuid := 'dddddddd-dddd-4ddd-8ddd-ddddddddddd5';
    p_susp    uuid := 'dddddddd-dddd-4ddd-8ddd-ddddddddddd6';
    p_arch    uuid := 'dddddddd-dddd-4ddd-8ddd-ddddddddddd7';
    p_cascade uuid := 'dddddddd-dddd-4ddd-8ddd-ddddddddddda';
    v_rows int;
    v_still int;
    v_cnt int;
    v_ev_path text;
    v_code text;
BEGIN
    -- Only the server can write after scanning. Owners may reserve their own draft.
    PERFORM pg_temp.switch_ctx('authenticated', u_owner1);
    IF public.reserve_scanned_upload(p_draft) IS NOT TRUE THEN
        RAISE EXCEPTION 'draft upload reservation denied';
    END IF;
    BEGIN
        INSERT INTO storage.objects(bucket_id, name, owner)
        VALUES ('property-images', u_owner1 || '/' || p_draft || '/sec_ok.jpg', u_owner1);
        RAISE EXCEPTION 'unscanned direct upload accepted';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    PERFORM pg_temp.switch_ctx('postgres', NULL);
    PERFORM pg_temp.record('Storage', 'T24B_DRAFT_RESERVATION_ONLY', true, 'direct upload denied');

    FOREACH v_ev_path IN ARRAY ARRAY[
        u_owner1 || '/' || p_pend || '/blocked_pend.jpg',
        u_owner1 || '/' || p_pub  || '/blocked_pub.jpg',
        u_owner1 || '/' || p_susp || '/blocked_susp.jpg',
        u_owner1 || '/' || p_arch || '/blocked_arch.jpg',
        u_owner2 || '/' || p_draft || '/blocked_xowner.jpg'
    ] LOOP
        v_code := 'OK';
        BEGIN
            PERFORM pg_temp.switch_ctx('authenticated', u_owner1);
            INSERT INTO storage.objects(bucket_id, name, owner) VALUES ('property-images', v_ev_path, u_owner1);
        EXCEPTION WHEN insufficient_privilege THEN
            v_code := SQLSTATE;
        END;
        PERFORM pg_temp.switch_ctx('postgres', NULL);
        PERFORM pg_temp.record('Storage', 'T24C_PI_BLOCK_' || split_part(v_ev_path, '/', 3), (v_code = '42501'), format('sqlstate=%s', v_code));
    END LOOP;

    -- Referenced property-images blocked for both Owner and HTTP Admin
    PERFORM pg_temp.switch_ctx('authenticated', u_owner1);
    BEGIN
        DELETE FROM storage.objects WHERE bucket_id = 'property-images' AND name = u_owner1 || '/' || p_draft || '/draft.jpg';
        GET DIAGNOSTICS v_rows = ROW_COUNT;
    EXCEPTION WHEN OTHERS THEN
        IF SQLERRM NOT LIKE 'Direct deletion from storage tables is not allowed.%' THEN RAISE; END IF;
        -- Managed Storage can reject the statement before RLS. Verify retention below.
        v_rows := 0;
    END;
    PERFORM pg_temp.switch_ctx('authenticated', u_admin1);
    BEGIN
        DELETE FROM storage.objects WHERE bucket_id = 'property-images' AND name = u_owner1 || '/' || p_draft || '/draft.jpg';
        GET DIAGNOSTICS v_still = ROW_COUNT;
    EXCEPTION WHEN OTHERS THEN
        IF SQLERRM NOT LIKE 'Direct deletion from storage tables is not allowed.%' THEN RAISE; END IF;
        -- Managed Storage can reject the statement before RLS. Verify retention below.
        v_still := 0;
    END;
    PERFORM pg_temp.switch_ctx('postgres', NULL);
    SELECT count(*) INTO v_cnt FROM storage.objects WHERE bucket_id = 'property-images' AND name = u_owner1 || '/' || p_draft || '/draft.jpg';
    PERFORM pg_temp.record('Storage', 'T25_PI_REF_DELETE_OWNER_AND_ADMIN_BLOCKED',
        (v_rows = 0 AND v_still = 0 AND v_cnt = 1),
        format('owner_del=%s admin_del=%s remaining=%s', v_rows, v_still, v_cnt));

    -- Referenced verification-evidence blocked across all 5 decision states for Owner and Admin
    FOREACH v_ev_path IN ARRAY ARRAY[
        u_owner1 || '/' || p_pend || '/ev_pend.pdf',
        u_owner1 || '/' || p_chg  || '/ev_chg.pdf',
        u_owner1 || '/' || p_rej  || '/ev_rej.pdf',
        u_owner1 || '/' || p_pub  || '/ev_app.pdf',
        u_owner1 || '/' || p_susp || '/ev_susp.pdf'
    ] LOOP
        PERFORM pg_temp.switch_ctx('authenticated', u_owner1);
        BEGIN
            DELETE FROM storage.objects WHERE bucket_id = 'verification-evidence' AND name = v_ev_path;
            GET DIAGNOSTICS v_rows = ROW_COUNT;
        EXCEPTION WHEN OTHERS THEN
            IF SQLERRM NOT LIKE 'Direct deletion from storage tables is not allowed.%' THEN RAISE; END IF;
            -- Managed Storage can reject the statement before RLS. Verify retention below.
            v_rows := 0;
        END;
        PERFORM pg_temp.switch_ctx('authenticated', u_admin1);
        BEGIN
            DELETE FROM storage.objects WHERE bucket_id = 'verification-evidence' AND name = v_ev_path;
            GET DIAGNOSTICS v_still = ROW_COUNT;
        EXCEPTION WHEN OTHERS THEN
            IF SQLERRM NOT LIKE 'Direct deletion from storage tables is not allowed.%' THEN RAISE; END IF;
            -- Managed Storage can reject the statement before RLS. Verify retention below.
            v_still := 0;
        END;
        PERFORM pg_temp.switch_ctx('postgres', NULL);
        SELECT count(*) INTO v_cnt FROM storage.objects WHERE bucket_id = 'verification-evidence' AND name = v_ev_path;
        PERFORM pg_temp.record('Storage', 'T26_VE_REF_DEL_LOCK_' || split_part(v_ev_path, '/', 3),
            (v_rows = 0 AND v_still = 0 AND v_cnt = 1),
            format('owner_del=%s admin_del=%s remaining=%s', v_rows, v_still, v_cnt));
    END LOOP;

    -- F-08 ON DELETE CASCADE under RLS ON
    PERFORM pg_temp.switch_ctx('authenticated', u_owner1);
    DELETE FROM public.properties WHERE id = p_cascade;
    PERFORM pg_temp.switch_ctx('postgres', NULL);
    SELECT count(*) INTO v_cnt FROM public.room_options WHERE property_id = p_cascade;
    SELECT count(*) + v_cnt INTO v_cnt FROM public.property_images WHERE property_id = p_cascade;
    PERFORM pg_temp.record('Regression', 'T27_F08_CASCADE_UNDER_RLS', (v_cnt = 0), format('orphan_children=%s', v_cnt));

    -- History delete still blocked
    v_code := 'OK';
    BEGIN
        PERFORM pg_temp.switch_ctx('authenticated', u_owner1);
        DELETE FROM public.properties WHERE id = p_pub;
    EXCEPTION WHEN OTHERS THEN
        v_code := SQLSTATE;
    END;
    PERFORM pg_temp.switch_ctx('postgres', NULL);
    PERFORM pg_temp.record('Regression', 'T28_PROP_HISTORY_DELETE_BLOCKED', (v_code = '23503'), format('sqlstate=%s', v_code));
END
$$;

SELECT area, test_id, status, detail FROM verify_log ORDER BY seq;

SELECT count(*) AS total_tests,
       count(*) FILTER (WHERE status = 'PASS') AS passed_tests,
       count(*) FILTER (WHERE status = 'FAIL') AS failed_tests
FROM verify_log;

ROLLBACK;
