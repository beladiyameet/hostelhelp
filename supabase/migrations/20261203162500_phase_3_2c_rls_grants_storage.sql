-- ============================================================================
-- HostelHelp - Phase 3.2C: Row Level Security, Column Grants, Safe View & Storage Policies
-- Source of Truth:
--   - docs/phase-3-2c-audit-report.md (approved specification)
--   - supabase/migrations/20261202175000_phase_3_2a_database_foundation.sql
--   - supabase/migrations/20261202180500_phase_3_2b_functions_triggers_indexes.sql
--
-- Security Architecture:
--   - ENABLE ROW LEVEL SECURITY on all 16 public tables (NEVER FORCE ROW LEVEL
--     SECURITY so postgres-owned SECURITY DEFINER helpers/triggers and
--     ON DELETE CASCADE internals do not recurse or fail).
--   - Split TO anon and TO authenticated policies cleanly so anon never evaluates
--     public.is_admin() or queries private tables (inquiries/conversations).
--   - Enforce Option A on profiles (authenticated cannot update role,
--     is_verified_owner, is_active, deleted_at, email, id, created_at).
--   - Enforce strict column-level UPDATE on properties (authenticated cannot
--     update owner_id, published_at, id, created_at, updated_at).
--   - Create public_property_listings WITH (security_invoker = true).
--   - Configure property-images (private), verification-evidence (private),
--     and avatars (public) Storage buckets + storage.objects policies without
--     altering Supabase-managed storage.objects table ownership/settings.
--
-- Migration Execution Notice:
--   - Version-controlled, one-time migration intended to run sequentially after
--     Phase 3.2A and Phase 3.2B via the Supabase migration runner.
--   - Raw manual re-execution will fail on duplicate CREATE POLICY definitions
--     because policy creation is intentionally not wrapped in DROP POLICY.
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. SCHEMA, TABLE & COLUMN PRIVILEGES
-- ============================================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC, anon, authenticated;

GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;

-- Catalogs
GRANT SELECT (id, name, slug, state, tagline, is_launch_city, is_active, display_order) ON public.cities TO anon;
GRANT SELECT (id, name, slug, state, tagline, is_launch_city, is_active, display_order, created_at, updated_at) ON public.cities TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.cities TO authenticated;

GRANT SELECT (id, city_id, name, short_name, slug, locality, latitude, longitude, is_active) ON public.colleges TO anon;
GRANT SELECT (id, city_id, name, short_name, slug, locality, latitude, longitude, is_active, created_at, updated_at) ON public.colleges TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.colleges TO authenticated;

GRANT SELECT (id, name, slug, category, icon_name, is_active) ON public.amenities TO anon;
GRANT SELECT (id, name, slug, category, icon_name, is_active, created_at) ON public.amenities TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.amenities TO authenticated;

-- Private & Public Profiles (Option A locks protected profiles columns)
GRANT SELECT (id, full_name, email, phone, role, user_type, city_id, college_id, organization_name, is_verified_owner, is_active, deleted_at, created_at, updated_at) ON public.profiles TO authenticated;
GRANT UPDATE (full_name, phone, user_type, city_id, college_id, organization_name) ON public.profiles TO authenticated;

GRANT SELECT (id, host_display_name, avatar_url, is_verified_owner) ON public.public_profiles TO anon;
GRANT SELECT (id, display_name, host_display_name, avatar_url, user_type, is_verified_owner, created_at, updated_at) ON public.public_profiles TO authenticated;
GRANT UPDATE (display_name, host_display_name, avatar_url) ON public.public_profiles TO authenticated;

-- Listings, Rooms, Images, Amenities
GRANT SELECT (id, owner_id, city_id, nearby_college_id, title, slug, description, property_type, gender_policy, locality, address_line, postal_code, nearby_landmark, latitude, longitude, is_available, status, is_verified, published_at, archived_at) ON public.properties TO anon;
GRANT SELECT (id, owner_id, city_id, nearby_college_id, title, slug, description, property_type, gender_policy, locality, address_line, postal_code, nearby_landmark, latitude, longitude, is_available, status, is_verified, published_at, archived_at, created_at, updated_at) ON public.properties TO authenticated;
-- Strict column-level INSERT: excludes is_verified, published_at, archived_at,
-- created_at, and updated_at while retaining owner_id and status for trigger-guarded
-- owner inserts (overwritten to draft + auth.uid()) and authenticated admin inserts.
GRANT INSERT (id, owner_id, city_id, nearby_college_id, title, slug, description, property_type, gender_policy, locality, address_line, postal_code, nearby_landmark, latitude, longitude, is_available, status) ON public.properties TO authenticated;
GRANT DELETE ON public.properties TO authenticated;
GRANT UPDATE (city_id, nearby_college_id, title, slug, description, property_type, gender_policy, locality, address_line, postal_code, nearby_landmark, latitude, longitude, is_available, status, is_verified, archived_at) ON public.properties TO authenticated;

GRANT SELECT (id, property_id, label, room_type, sharing_capacity, is_ac, has_attached_bath, monthly_rent_inr, security_deposit_inr, available_beds, is_available, sort_order, archived_at) ON public.room_options TO anon;
GRANT SELECT (id, property_id, label, room_type, sharing_capacity, is_ac, has_attached_bath, monthly_rent_inr, security_deposit_inr, total_beds, available_beds, is_available, sort_order, archived_at, created_at, updated_at) ON public.room_options TO authenticated;
GRANT INSERT, DELETE ON public.room_options TO authenticated;
GRANT UPDATE (label, room_type, sharing_capacity, is_ac, has_attached_bath, monthly_rent_inr, security_deposit_inr, total_beds, available_beds, is_available, sort_order, archived_at) ON public.room_options TO authenticated;

GRANT SELECT (id, property_id, storage_path, caption, alt_text, is_cover, sort_order, created_at) ON public.property_images TO anon;
GRANT SELECT (id, property_id, storage_path, caption, alt_text, is_cover, sort_order, created_at) ON public.property_images TO authenticated;
GRANT INSERT, DELETE ON public.property_images TO authenticated;
GRANT UPDATE (storage_path, caption, alt_text, is_cover, sort_order) ON public.property_images TO authenticated;

GRANT SELECT (property_id, amenity_id, notes) ON public.property_amenities TO anon;
GRANT SELECT (property_id, amenity_id, notes, created_at) ON public.property_amenities TO authenticated;
GRANT INSERT (property_id, amenity_id, notes) ON public.property_amenities TO authenticated;
GRANT UPDATE (notes) ON public.property_amenities TO authenticated;
GRANT DELETE ON public.property_amenities TO authenticated;

-- Private Workflow Tables (zero anon grants)
GRANT SELECT, DELETE ON public.favourites TO authenticated;
GRANT INSERT (id, seeker_id, property_id) ON public.favourites TO authenticated;

GRANT SELECT ON public.inquiries TO authenticated;
-- Strict column-level INSERT: excludes owner_id, status, created_at, updated_at
-- (derived/enforced by validate_inquiry_before_insert()).
GRANT INSERT (id, property_id, room_option_id, seeker_id, preferred_move_in_date, occupant_count, initial_message) ON public.inquiries TO authenticated;
GRANT UPDATE (status) ON public.inquiries TO authenticated;

GRANT SELECT ON public.conversations TO authenticated;

GRANT SELECT ON public.messages TO authenticated;
GRANT INSERT (id, conversation_id, sender_id, body) ON public.messages TO authenticated;

GRANT SELECT ON public.verification_records TO authenticated;
GRANT INSERT (id, property_id, submitted_by, evidence_notes, evidence_storage_paths) ON public.verification_records TO authenticated;
GRANT UPDATE (decision, checklist, review_notes, reviewed_by, reviewed_at) ON public.verification_records TO authenticated;

GRANT SELECT ON public.reports TO authenticated;
GRANT INSERT (id, property_id, reporter_id, reason, details) ON public.reports TO authenticated;
GRANT UPDATE (status, reviewed_by, resolution_notes) ON public.reports TO authenticated;

GRANT SELECT ON public.notifications TO authenticated;
GRANT UPDATE (is_read, read_at) ON public.notifications TO authenticated;

-- ============================================================================
-- 2. ENABLE ROW LEVEL SECURITY (ALL 16 PUBLIC TABLES, NO FORCE)
-- ============================================================================

ALTER TABLE public.cities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.colleges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.amenities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.public_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.property_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.property_amenities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favourites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.verification_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 3. NON-RECURSIVE PUBLIC TABLE RLS POLICIES
-- ============================================================================

-- cities
CREATE POLICY cities_anon_select ON public.cities
    FOR SELECT TO anon
    USING (is_active = true);

CREATE POLICY cities_auth_select ON public.cities
    FOR SELECT TO authenticated
    USING (is_active = true OR public.is_admin());

CREATE POLICY cities_admin_insert ON public.cities
    FOR INSERT TO authenticated
    WITH CHECK (public.is_admin());

CREATE POLICY cities_admin_update ON public.cities
    FOR UPDATE TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

CREATE POLICY cities_admin_delete ON public.cities
    FOR DELETE TO authenticated
    USING (public.is_admin());

-- colleges
CREATE POLICY colleges_anon_select ON public.colleges
    FOR SELECT TO anon
    USING (is_active = true);

CREATE POLICY colleges_auth_select ON public.colleges
    FOR SELECT TO authenticated
    USING (is_active = true OR public.is_admin());

CREATE POLICY colleges_admin_insert ON public.colleges
    FOR INSERT TO authenticated
    WITH CHECK (public.is_admin());

CREATE POLICY colleges_admin_update ON public.colleges
    FOR UPDATE TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

CREATE POLICY colleges_admin_delete ON public.colleges
    FOR DELETE TO authenticated
    USING (public.is_admin());

-- amenities
CREATE POLICY amenities_anon_select ON public.amenities
    FOR SELECT TO anon
    USING (is_active = true);

CREATE POLICY amenities_auth_select ON public.amenities
    FOR SELECT TO authenticated
    USING (is_active = true OR public.is_admin());

CREATE POLICY amenities_admin_insert ON public.amenities
    FOR INSERT TO authenticated
    WITH CHECK (public.is_admin());

CREATE POLICY amenities_admin_update ON public.amenities
    FOR UPDATE TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

CREATE POLICY amenities_admin_delete ON public.amenities
    FOR DELETE TO authenticated
    USING (public.is_admin());

-- profiles
CREATE POLICY profiles_auth_select ON public.profiles
    FOR SELECT TO authenticated
    USING (id = auth.uid() OR public.is_admin());

CREATE POLICY profiles_auth_update ON public.profiles
    FOR UPDATE TO authenticated
    USING (id = auth.uid() OR public.is_admin())
    WITH CHECK (
        (id = auth.uid() AND is_active = true AND deleted_at IS NULL)
        OR public.is_admin()
    );

-- public_profiles
CREATE POLICY public_profiles_anon_select ON public.public_profiles
    FOR SELECT TO anon
    USING (
        EXISTS (
            SELECT 1
            FROM public.properties p
            WHERE p.owner_id = public_profiles.id
              AND p.status = 'approved'
              AND p.is_available = true
              AND p.archived_at IS NULL
              AND public.property_has_available_room(p.id)
        )
    );

CREATE POLICY public_profiles_auth_select ON public.public_profiles
    FOR SELECT TO authenticated
    USING (
        id = auth.uid()
        OR public.is_admin()
        OR EXISTS (
            SELECT 1
            FROM public.properties p
            WHERE p.owner_id = public_profiles.id
              AND p.status = 'approved'
              AND p.is_available = true
              AND p.archived_at IS NULL
              AND public.property_has_available_room(p.id)
        )
        OR EXISTS (
            SELECT 1
            FROM public.conversations c
            WHERE (c.seeker_id = auth.uid() AND c.owner_id = public_profiles.id)
               OR (c.owner_id = auth.uid() AND c.seeker_id = public_profiles.id)
        )
    );

CREATE POLICY public_profiles_auth_update ON public.public_profiles
    FOR UPDATE TO authenticated
    USING (id = auth.uid() OR public.is_admin())
    WITH CHECK (id = auth.uid() OR public.is_admin());

-- properties
CREATE POLICY properties_anon_select ON public.properties
    FOR SELECT TO anon
    USING (
        status = 'approved'
        AND is_available = true
        AND archived_at IS NULL
        AND public.property_has_available_room(id)
    );

CREATE POLICY properties_auth_select ON public.properties
    FOR SELECT TO authenticated
    USING (
        (
            status = 'approved'
            AND is_available = true
            AND archived_at IS NULL
            AND public.property_has_available_room(id)
        )
        OR owner_id = auth.uid()
        OR public.is_admin()
    );

CREATE POLICY properties_auth_insert ON public.properties
    FOR INSERT TO authenticated
    WITH CHECK (owner_id = auth.uid() OR public.is_admin());

CREATE POLICY properties_auth_update ON public.properties
    FOR UPDATE TO authenticated
    USING (owner_id = auth.uid() OR public.is_admin())
    WITH CHECK (owner_id = auth.uid() OR public.is_admin());

CREATE POLICY properties_auth_delete ON public.properties
    FOR DELETE TO authenticated
    USING (owner_id = auth.uid() OR public.is_admin());

-- room_options
CREATE POLICY room_options_anon_select ON public.room_options
    FOR SELECT TO anon
    USING (
        is_available = true
        AND available_beds > 0
        AND archived_at IS NULL
        AND EXISTS (
            SELECT 1
            FROM public.properties p
            WHERE p.id = room_options.property_id
              AND p.status = 'approved'
              AND p.is_available = true
              AND p.archived_at IS NULL
        )
    );

CREATE POLICY room_options_auth_select ON public.room_options
    FOR SELECT TO authenticated
    USING (
        (
            is_available = true
            AND available_beds > 0
            AND archived_at IS NULL
            AND EXISTS (
                SELECT 1
                FROM public.properties p
                WHERE p.id = room_options.property_id
                  AND p.status = 'approved'
                  AND p.is_available = true
                  AND p.archived_at IS NULL
            )
        )
        OR EXISTS (
            SELECT 1
            FROM public.properties p
            WHERE p.id = room_options.property_id
              AND p.owner_id = auth.uid()
        )
        OR public.is_admin()
        OR EXISTS (
            SELECT 1
            FROM public.inquiries i
            WHERE i.room_option_id = room_options.id
              AND i.seeker_id = auth.uid()
        )
    );

CREATE POLICY room_options_auth_insert ON public.room_options
    FOR INSERT TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1
            FROM public.properties p
            WHERE p.id = room_options.property_id
              AND p.owner_id = auth.uid()
        )
        OR public.is_admin()
    );

CREATE POLICY room_options_auth_update ON public.room_options
    FOR UPDATE TO authenticated
    USING (
        EXISTS (
            SELECT 1
            FROM public.properties p
            WHERE p.id = room_options.property_id
              AND p.owner_id = auth.uid()
        )
        OR public.is_admin()
    )
    WITH CHECK (
        EXISTS (
            SELECT 1
            FROM public.properties p
            WHERE p.id = room_options.property_id
              AND p.owner_id = auth.uid()
        )
        OR public.is_admin()
    );

CREATE POLICY room_options_auth_delete ON public.room_options
    FOR DELETE TO authenticated
    USING (
        EXISTS (
            SELECT 1
            FROM public.properties p
            WHERE p.id = room_options.property_id
              AND p.owner_id = auth.uid()
        )
        OR public.is_admin()
    );

-- property_images
CREATE POLICY property_images_anon_select ON public.property_images
    FOR SELECT TO anon
    USING (
        EXISTS (
            SELECT 1
            FROM public.properties p
            WHERE p.id = property_images.property_id
              AND p.status = 'approved'
              AND p.is_available = true
              AND p.archived_at IS NULL
              AND public.property_has_available_room(p.id)
        )
    );

CREATE POLICY property_images_auth_select ON public.property_images
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1
            FROM public.properties p
            WHERE p.id = property_images.property_id
              AND (
                  (
                      p.status = 'approved'
                      AND p.is_available = true
                      AND p.archived_at IS NULL
                      AND public.property_has_available_room(p.id)
                  )
                  OR p.owner_id = auth.uid()
              )
        )
        OR public.is_admin()
    );

CREATE POLICY property_images_auth_insert ON public.property_images
    FOR INSERT TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1
            FROM public.properties p
            WHERE p.id = property_images.property_id
              AND p.owner_id = auth.uid()
        )
    );

CREATE POLICY property_images_auth_update ON public.property_images
    FOR UPDATE TO authenticated
    USING (
        EXISTS (
            SELECT 1
            FROM public.properties p
            WHERE p.id = property_images.property_id
              AND p.owner_id = auth.uid()
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1
            FROM public.properties p
            WHERE p.id = property_images.property_id
              AND p.owner_id = auth.uid()
        )
    );

CREATE POLICY property_images_auth_delete ON public.property_images
    FOR DELETE TO authenticated
    USING (
        EXISTS (
            SELECT 1
            FROM public.properties p
            WHERE p.id = property_images.property_id
              AND p.owner_id = auth.uid()
        )
        OR public.is_admin()
    );

-- property_amenities
CREATE POLICY property_amenities_anon_select ON public.property_amenities
    FOR SELECT TO anon
    USING (
        EXISTS (
            SELECT 1
            FROM public.properties p
            WHERE p.id = property_amenities.property_id
              AND p.status = 'approved'
              AND p.is_available = true
              AND p.archived_at IS NULL
              AND public.property_has_available_room(p.id)
        )
    );

CREATE POLICY property_amenities_auth_select ON public.property_amenities
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1
            FROM public.properties p
            WHERE p.id = property_amenities.property_id
              AND (
                  (
                      p.status = 'approved'
                      AND p.is_available = true
                      AND p.archived_at IS NULL
                      AND public.property_has_available_room(p.id)
                  )
                  OR p.owner_id = auth.uid()
              )
        )
        OR public.is_admin()
    );

CREATE POLICY property_amenities_auth_insert ON public.property_amenities
    FOR INSERT TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1
            FROM public.properties p
            WHERE p.id = property_amenities.property_id
              AND p.owner_id = auth.uid()
        )
        OR public.is_admin()
    );

CREATE POLICY property_amenities_auth_update ON public.property_amenities
    FOR UPDATE TO authenticated
    USING (
        EXISTS (
            SELECT 1
            FROM public.properties p
            WHERE p.id = property_amenities.property_id
              AND p.owner_id = auth.uid()
        )
        OR public.is_admin()
    )
    WITH CHECK (
        EXISTS (
            SELECT 1
            FROM public.properties p
            WHERE p.id = property_amenities.property_id
              AND p.owner_id = auth.uid()
        )
        OR public.is_admin()
    );

CREATE POLICY property_amenities_auth_delete ON public.property_amenities
    FOR DELETE TO authenticated
    USING (
        EXISTS (
            SELECT 1
            FROM public.properties p
            WHERE p.id = property_amenities.property_id
              AND p.owner_id = auth.uid()
        )
        OR public.is_admin()
    );

-- favourites
CREATE POLICY favourites_auth_select ON public.favourites
    FOR SELECT TO authenticated
    USING (seeker_id = auth.uid() OR public.is_admin());

CREATE POLICY favourites_auth_insert ON public.favourites
    FOR INSERT TO authenticated
    WITH CHECK (
        seeker_id = auth.uid()
        AND EXISTS (
            SELECT 1
            FROM public.profiles pr
            WHERE pr.id = auth.uid()
              AND pr.role = 'seeker'
              AND pr.is_active = true
              AND pr.deleted_at IS NULL
        )
        AND EXISTS (
            SELECT 1
            FROM public.properties p
            WHERE p.id = favourites.property_id
              AND p.status = 'approved'
              AND p.is_available = true
              AND p.archived_at IS NULL
              AND public.property_has_available_room(p.id)
        )
    );

CREATE POLICY favourites_auth_delete ON public.favourites
    FOR DELETE TO authenticated
    USING (seeker_id = auth.uid());

-- inquiries
CREATE POLICY inquiries_auth_select ON public.inquiries
    FOR SELECT TO authenticated
    USING (seeker_id = auth.uid() OR owner_id = auth.uid() OR public.is_admin());

CREATE POLICY inquiries_auth_insert ON public.inquiries
    FOR INSERT TO authenticated
    WITH CHECK (seeker_id = auth.uid());

CREATE POLICY inquiries_auth_update ON public.inquiries
    FOR UPDATE TO authenticated
    USING (seeker_id = auth.uid() OR owner_id = auth.uid() OR public.is_admin())
    WITH CHECK (seeker_id = auth.uid() OR owner_id = auth.uid() OR public.is_admin());

-- conversations
CREATE POLICY conversations_auth_select ON public.conversations
    FOR SELECT TO authenticated
    USING (seeker_id = auth.uid() OR owner_id = auth.uid() OR public.is_admin());

-- messages
CREATE POLICY messages_auth_select ON public.messages
    FOR SELECT TO authenticated
    USING (
        public.is_admin()
        OR EXISTS (
            SELECT 1
            FROM public.conversations c
            WHERE c.id = messages.conversation_id
              AND auth.uid() IN (c.seeker_id, c.owner_id)
        )
    );

CREATE POLICY messages_auth_insert ON public.messages
    FOR INSERT TO authenticated
    WITH CHECK (
        sender_id = auth.uid()
        AND EXISTS (
            SELECT 1
            FROM public.conversations c
            WHERE c.id = messages.conversation_id
              AND auth.uid() IN (c.seeker_id, c.owner_id)
        )
    );

-- verification_records
CREATE POLICY verification_records_auth_select ON public.verification_records
    FOR SELECT TO authenticated
    USING (submitted_by = auth.uid() OR public.is_admin());

CREATE POLICY verification_records_auth_insert ON public.verification_records
    FOR INSERT TO authenticated
    WITH CHECK (
        submitted_by = auth.uid()
        AND decision = 'pending'
        AND EXISTS (
            SELECT 1
            FROM public.properties p
            WHERE p.id = verification_records.property_id
              AND p.owner_id = auth.uid()
        )
    );

CREATE POLICY verification_records_auth_update ON public.verification_records
    FOR UPDATE TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

-- reports
CREATE POLICY reports_auth_select ON public.reports
    FOR SELECT TO authenticated
    USING (reporter_id = auth.uid() OR public.is_admin());

CREATE POLICY reports_auth_insert ON public.reports
    FOR INSERT TO authenticated
    WITH CHECK (
        reporter_id = auth.uid()
        AND EXISTS (
            SELECT 1
            FROM public.properties p
            WHERE p.id = reports.property_id
        )
    );

CREATE POLICY reports_auth_update ON public.reports
    FOR UPDATE TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

-- notifications
CREATE POLICY notifications_auth_select ON public.notifications
    FOR SELECT TO authenticated
    USING (user_id = auth.uid());

CREATE POLICY notifications_auth_update ON public.notifications
    FOR UPDATE TO authenticated
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

-- ============================================================================
-- 4. SAFE PUBLIC PROPERTY VIEW (WITH security_invoker = true)
-- ============================================================================

CREATE OR REPLACE VIEW public.public_property_listings
WITH (security_invoker = true)
AS
SELECT
    p.id,
    p.owner_id,
    p.city_id,
    p.nearby_college_id,
    p.title,
    p.slug,
    p.description,
    p.property_type,
    p.gender_policy,
    p.locality,
    p.address_line,
    p.postal_code,
    p.nearby_landmark,
    p.latitude,
    p.longitude,
    p.is_available,
    p.is_verified,
    p.published_at,
    c.name AS city_name,
    c.slug AS city_slug,
    c.state AS city_state,
    col.name AS college_name,
    col.short_name AS college_short_name,
    col.slug AS college_slug,
    pp.host_display_name,
    pp.avatar_url AS host_avatar_url,
    pp.is_verified_owner,
    rooms.starting_rent_inr,
    rooms.total_available_beds,
    rooms.available_room_count,
    img.cover_image_path
FROM public.properties p
JOIN public.cities c
    ON c.id = p.city_id
LEFT JOIN public.colleges col
    ON col.id = p.nearby_college_id
JOIN public.public_profiles pp
    ON pp.id = p.owner_id
JOIN LATERAL (
    SELECT
        pg_catalog.min(ro.monthly_rent_inr)::integer AS starting_rent_inr,
        pg_catalog.sum(ro.available_beds)::integer AS total_available_beds,
        pg_catalog.count(ro.id)::integer AS available_room_count
    FROM public.room_options ro
    WHERE ro.property_id = p.id
      AND ro.is_available = true
      AND ro.available_beds > 0
      AND ro.archived_at IS NULL
) rooms ON true
LEFT JOIN LATERAL (
    SELECT pi.storage_path AS cover_image_path
    FROM public.property_images pi
    WHERE pi.property_id = p.id
    ORDER BY pi.is_cover DESC, pi.sort_order ASC, pi.created_at ASC
    LIMIT 1
) img ON true
WHERE p.status = 'approved'
  AND p.is_available = true
  AND p.archived_at IS NULL
  AND public.property_has_available_room(p.id);

REVOKE ALL ON public.public_property_listings FROM PUBLIC;
GRANT SELECT ON public.public_property_listings TO anon, authenticated, service_role;

-- ============================================================================
-- 5. SUPABASE STORAGE BUCKETS & POLICIES
--    Note: Supabase manages RLS enablement/ownership on storage.objects via
--    supabase_storage_admin; do not execute ALTER TABLE storage.objects here.
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
    ('property-images', 'property-images', false, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
    ('verification-evidence', 'verification-evidence', false, 10485760, ARRAY['image/jpeg', 'image/png', 'application/pdf']),
    ('avatars', 'avatars', true, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE SET
    public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Bucket 1: property-images (private; direct SELECT owner/admin only; no client UPDATE/upsert)
CREATE POLICY property_images_storage_insert ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (
        bucket_id = 'property-images'
        AND auth.role() = 'authenticated'
        AND pg_catalog.array_length(storage.foldername(name), 1) = 2
        AND COALESCE(storage.filename(name), '') <> ''
        AND (storage.foldername(name))[1] = auth.uid()::text
        AND (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        AND EXISTS (
            SELECT 1
            FROM public.profiles pr
            WHERE pr.id = auth.uid()
              AND pr.role = 'owner'
              AND pr.is_active = true
              AND pr.deleted_at IS NULL
        )
        AND EXISTS (
            SELECT 1
            FROM public.properties p
            WHERE p.id = ((storage.foldername(name))[2])::uuid
              AND p.owner_id = auth.uid()
              AND p.archived_at IS NULL
              AND p.status IN ('draft', 'pending', 'rejected')
        )
        AND NOT EXISTS (
            SELECT 1
            FROM public.verification_records vr
            WHERE vr.property_id = ((storage.foldername(name))[2])::uuid
              AND vr.decision = 'pending'
        )
    );

CREATE POLICY property_images_storage_select ON storage.objects
    FOR SELECT TO authenticated
    USING (
        bucket_id = 'property-images'
        AND (
            public.is_admin()
            OR (
                auth.role() = 'authenticated'
                AND pg_catalog.array_length(storage.foldername(name), 1) = 2
                AND (storage.foldername(name))[1] = auth.uid()::text
                AND (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                AND EXISTS (
                    SELECT 1
                    FROM public.properties p
                    WHERE p.id = ((storage.foldername(name))[2])::uuid
                      AND p.owner_id = auth.uid()
                )
            )
        )
    );

CREATE POLICY property_images_storage_delete ON storage.objects
    FOR DELETE TO authenticated
    USING (
        bucket_id = 'property-images'
        AND NOT EXISTS (
            SELECT 1
            FROM public.property_images pi
            WHERE pi.storage_path = storage.objects.name
        )
        AND (
            public.is_admin()
            OR (
                auth.role() = 'authenticated'
                AND pg_catalog.array_length(storage.foldername(name), 1) = 2
                AND COALESCE(storage.filename(name), '') <> ''
                AND (storage.foldername(name))[1] = auth.uid()::text
                AND (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                AND EXISTS (
                    SELECT 1
                    FROM public.profiles pr
                    WHERE pr.id = auth.uid()
                      AND pr.role = 'owner'
                      AND pr.is_active = true
                      AND pr.deleted_at IS NULL
                )
                AND EXISTS (
                    SELECT 1
                    FROM public.properties p
                    WHERE p.id = ((storage.foldername(name))[2])::uuid
                      AND p.owner_id = auth.uid()
                      AND p.archived_at IS NULL
                      AND p.status <> 'suspended'
                )
                AND NOT EXISTS (
                    SELECT 1
                    FROM public.verification_records vr
                    WHERE vr.property_id = ((storage.foldername(name))[2])::uuid
                      AND vr.decision = 'pending'
                )
            )
        )
    );

-- Bucket 2: verification-evidence (private; immutable; referenced evidence cannot be deleted)
CREATE POLICY verification_evidence_storage_insert ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (
        bucket_id = 'verification-evidence'
        AND auth.role() = 'authenticated'
        AND pg_catalog.array_length(storage.foldername(name), 1) = 2
        AND COALESCE(storage.filename(name), '') <> ''
        AND (storage.foldername(name))[1] = auth.uid()::text
        AND (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        AND EXISTS (
            SELECT 1
            FROM public.profiles pr
            WHERE pr.id = auth.uid()
              AND pr.role = 'owner'
              AND pr.is_active = true
              AND pr.deleted_at IS NULL
        )
        AND EXISTS (
            SELECT 1
            FROM public.properties p
            WHERE p.id = ((storage.foldername(name))[2])::uuid
              AND p.owner_id = auth.uid()
              AND p.archived_at IS NULL
              AND p.status IN ('draft', 'pending', 'rejected')
        )
        AND NOT EXISTS (
            SELECT 1
            FROM public.verification_records vr
            WHERE vr.property_id = ((storage.foldername(name))[2])::uuid
              AND vr.decision = 'pending'
        )
    );

CREATE POLICY verification_evidence_storage_select ON storage.objects
    FOR SELECT TO authenticated
    USING (
        bucket_id = 'verification-evidence'
        AND (
            public.is_admin()
            OR (
                auth.role() = 'authenticated'
                AND pg_catalog.array_length(storage.foldername(name), 1) = 2
                AND (storage.foldername(name))[1] = auth.uid()::text
                AND (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                AND EXISTS (
                    SELECT 1
                    FROM public.properties p
                    WHERE p.id = ((storage.foldername(name))[2])::uuid
                      AND p.owner_id = auth.uid()
                )
            )
        )
    );

CREATE POLICY verification_evidence_storage_delete_owner ON storage.objects
    FOR DELETE TO authenticated
    USING (
        bucket_id = 'verification-evidence'
        AND auth.role() = 'authenticated'
        AND pg_catalog.array_length(storage.foldername(name), 1) = 2
        AND COALESCE(storage.filename(name), '') <> ''
        AND (storage.foldername(name))[1] = auth.uid()::text
        AND (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        AND EXISTS (
            SELECT 1
            FROM public.profiles pr
            WHERE pr.id = auth.uid()
              AND pr.role = 'owner'
              AND pr.is_active = true
              AND pr.deleted_at IS NULL
        )
        AND EXISTS (
            SELECT 1
            FROM public.properties p
            WHERE p.id = ((storage.foldername(name))[2])::uuid
              AND p.owner_id = auth.uid()
              AND p.archived_at IS NULL
              AND p.status <> 'suspended'
        )
        AND NOT EXISTS (
            SELECT 1
            FROM public.verification_records vr
            WHERE vr.property_id = ((storage.foldername(name))[2])::uuid
              AND storage.objects.name = ANY(vr.evidence_storage_paths)
        )
    );

CREATE POLICY verification_evidence_storage_delete_admin ON storage.objects
    FOR DELETE TO authenticated
    USING (
        bucket_id = 'verification-evidence'
        AND public.is_admin()
        AND NOT EXISTS (
            SELECT 1
            FROM public.verification_records vr
            WHERE storage.objects.name = ANY(vr.evidence_storage_paths)
        )
    );

-- Bucket 3: avatars (public bucket; owner-scoped writes under {user_id}/*)
CREATE POLICY avatars_storage_select_anon ON storage.objects
    FOR SELECT TO anon
    USING (bucket_id = 'avatars');

CREATE POLICY avatars_storage_select_auth ON storage.objects
    FOR SELECT TO authenticated
    USING (bucket_id = 'avatars');

CREATE POLICY avatars_storage_insert ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (
        bucket_id = 'avatars'
        AND auth.role() = 'authenticated'
        AND pg_catalog.array_length(storage.foldername(name), 1) = 1
        AND COALESCE(storage.filename(name), '') <> ''
        AND (storage.foldername(name))[1] = auth.uid()::text
        AND EXISTS (
            SELECT 1
            FROM public.profiles pr
            WHERE pr.id = auth.uid()
              AND pr.is_active = true
              AND pr.deleted_at IS NULL
        )
    );

CREATE POLICY avatars_storage_update ON storage.objects
    FOR UPDATE TO authenticated
    USING (
        bucket_id = 'avatars'
        AND auth.role() = 'authenticated'
        AND pg_catalog.array_length(storage.foldername(name), 1) = 1
        AND (storage.foldername(name))[1] = auth.uid()::text
        AND EXISTS (
            SELECT 1
            FROM public.profiles pr
            WHERE pr.id = auth.uid()
              AND pr.is_active = true
              AND pr.deleted_at IS NULL
        )
    )
    WITH CHECK (
        bucket_id = 'avatars'
        AND auth.role() = 'authenticated'
        AND pg_catalog.array_length(storage.foldername(name), 1) = 1
        AND COALESCE(storage.filename(name), '') <> ''
        AND (storage.foldername(name))[1] = auth.uid()::text
        AND EXISTS (
            SELECT 1
            FROM public.profiles pr
            WHERE pr.id = auth.uid()
              AND pr.is_active = true
              AND pr.deleted_at IS NULL
        )
    );

CREATE POLICY avatars_storage_delete ON storage.objects
    FOR DELETE TO authenticated
    USING (
        bucket_id = 'avatars'
        AND auth.role() = 'authenticated'
        AND pg_catalog.array_length(storage.foldername(name), 1) = 1
        AND (storage.foldername(name))[1] = auth.uid()::text
        AND EXISTS (
            SELECT 1
            FROM public.profiles pr
            WHERE pr.id = auth.uid()
              AND pr.is_active = true
              AND pr.deleted_at IS NULL
        )
    );

COMMIT;

