-- ============================================================================
-- HostelHelp - Phase 3.2B: Database Functions, Triggers & Secondary Indexes
-- Source of Truth:
--   - supabase/migrations/20261202175000_phase_3_2a_database_foundation.sql
--   - docs/database-design.md, docs/rls-planning.md, docs/database-decisions.md
--
-- Scope (Phase 3.2B Only):
--   - Security & privilege context helpers (is_admin, is_service_role_or_db_admin,
--     property_has_available_room)
--   - Timestamp & lifecycle triggers (profiles, public_profiles, properties,
--     room_options, inquiries, conversations, messages, verification_records,
--     reports)
--   - Trusted RPC function (mark_conversation_messages_read)
--   - Secondary performance indexes (non-redundant with Phase 3.2A)
--
-- Explicitly deferred to Phase 3.2C+:
--   - Row Level Security (ENABLE ROW LEVEL SECURITY & CREATE POLICY)
--   - Column-level REVOKE statements & public_property_listings view
--   - Supabase Storage buckets & storage.objects policies
--
-- Privilege & Security Architecture:
--   - This migration must execute as a trusted database owner role (e.g., postgres)
--     so SECURITY DEFINER functions are owned by that privileged role.
--   - All functions enforce SET search_path = '' with fully schema-qualified
--     object references (public.*, auth.*, pg_catalog.*).
--   - SECURITY DEFINER functions NEVER inspect CURRENT_USER to identify callers
--     (because CURRENT_USER inside SECURITY DEFINER is always the function owner).
--     Instead, they inspect Supabase's verified JWT role (auth.role(), auth.uid()),
--     public.is_admin(), and SESSION_USER when auth.role() IS NULL.
--   - Pure table-write guard triggers on system-managed tables (conversations,
--     messages, history deletes, public_profiles) run as SECURITY INVOKER so
--     CURRENT_USER reflects direct client calls ('anon'/'authenticated') vs.
--     trusted internal SECURITY DEFINER functions ('postgres') or service_role.
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. SECURITY & PRIVILEGE CONTEXT HELPERS
-- ============================================================================

-- Identifies ONLY verified Supabase service_role JWT requests or direct
-- database superuser/migration sessions (where no PostgREST JWT role is set).
-- Never trusts client-editable metadata or CURRENT_USER inside SECURITY DEFINER.
CREATE OR REPLACE FUNCTION public.is_service_role_or_db_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
    SELECT COALESCE(auth.role(), '') = 'service_role'
        OR (
            auth.role() IS NULL
            AND SESSION_USER IN ('postgres', 'supabase_admin')
        );
$$;

REVOKE ALL ON FUNCTION public.is_service_role_or_db_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_service_role_or_db_admin() TO authenticated, service_role;

-- Non-recursive admin verification helper for triggers and future RLS policies.
-- Requires a verified authenticated JWT (auth.role() = 'authenticated') and an
-- active, non-retired admin row in public.profiles.
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT COALESCE(auth.role(), '') = 'authenticated'
       AND auth.uid() IS NOT NULL
       AND EXISTS (
           SELECT 1
           FROM public.profiles p
           WHERE p.id = auth.uid()
             AND p.role = 'admin'
             AND p.is_active = true
             AND p.deleted_at IS NULL
       );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_admin() FROM anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- Non-recursive availability check verifying BOTH public property eligibility
-- and at least one available, non-archived room option. Returns false if called
-- directly on draft, rejected, suspended, unavailable, or archived properties.
CREATE OR REPLACE FUNCTION public.property_has_available_room(p_property_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT p_property_id IS NOT NULL
       AND EXISTS (
           SELECT 1
           FROM public.properties p
           WHERE p.id = p_property_id
             AND p.status = 'approved'
             AND p.is_available = true
             AND p.archived_at IS NULL
       )
       AND EXISTS (
           SELECT 1
           FROM public.room_options ro
           WHERE ro.property_id = p_property_id
             AND ro.is_available = true
             AND ro.available_beds > 0
             AND ro.archived_at IS NULL
       );
$$;

REVOKE ALL ON FUNCTION public.property_has_available_room(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.property_has_available_room(uuid) TO anon, authenticated;

-- ============================================================================
-- 2. SHARED TIMESTAMP TRIGGER FUNCTION
-- ============================================================================

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
    NEW.updated_at := pg_catalog.now();
    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC;

-- ============================================================================
-- 3. PROFILE MANAGEMENT FUNCTIONS & TRIGGERS
-- ============================================================================

-- Creates private profiles and non-PII public_profiles rows upon auth.users signup.
-- Permits ONLY 'seeker' (default) and 'owner'. Rejects 'admin' or invalid roles.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_role text;
    v_raw_user_type text;
    v_user_type text;
    v_email text;
    v_full_name text;
    v_display_name text;
    v_host_display_name text;
BEGIN
    v_role := pg_catalog.lower(
        pg_catalog.btrim(
            COALESCE(
                NULLIF(NEW.raw_user_meta_data ->> 'role', ''),
                'seeker'
            )
        )
    );

    IF v_role NOT IN ('seeker', 'owner') THEN
        RAISE EXCEPTION 'Public signup permits only seeker or owner roles.'
            USING ERRCODE = '42501';
    END IF;

    IF v_role = 'seeker' THEN
        v_raw_user_type := pg_catalog.lower(
            pg_catalog.btrim(
                COALESCE(NEW.raw_user_meta_data ->> 'user_type', '')
            )
        );
        IF v_raw_user_type = '' THEN
            v_user_type := 'student';
        ELSIF v_raw_user_type IN ('student', 'working_professional') THEN
            v_user_type := v_raw_user_type;
        ELSE
            RAISE EXCEPTION 'Invalid seeker user_type: %.', v_raw_user_type
                USING ERRCODE = '22023';
        END IF;
    ELSE
        -- user_type is reserved strictly for seekers
        v_user_type := NULL;
    END IF;

    v_email := pg_catalog.btrim(COALESCE(NEW.email, ''));
    IF v_email = '' THEN
        RAISE EXCEPTION 'Authenticated user email is required to create profile.'
            USING ERRCODE = '23502';
    END IF;

    v_full_name := pg_catalog.btrim(
        COALESCE(NEW.raw_user_meta_data ->> 'full_name', '')
    );
    IF pg_catalog.char_length(v_full_name) < 2 THEN
        v_full_name := pg_catalog.split_part(v_email, '@', 1);
        IF pg_catalog.char_length(pg_catalog.btrim(v_full_name)) < 2 THEN
            v_full_name := 'HostelHelp User';
        END IF;
    END IF;

    v_display_name := pg_catalog.btrim(
        COALESCE(NEW.raw_user_meta_data ->> 'display_name', '')
    );
    IF pg_catalog.char_length(v_display_name) < 2 THEN
        v_display_name := pg_catalog.split_part(v_full_name, ' ', 1);
        IF pg_catalog.char_length(pg_catalog.btrim(v_display_name)) < 2 THEN
            v_display_name := v_full_name;
        END IF;
    END IF;

    IF v_role = 'owner' THEN
        v_host_display_name := NULLIF(
            pg_catalog.btrim(COALESCE(NEW.raw_user_meta_data ->> 'host_display_name', '')),
            ''
        );
        IF v_host_display_name IS NOT NULL AND pg_catalog.char_length(v_host_display_name) < 2 THEN
            v_host_display_name := NULL;
        END IF;
    ELSE
        v_host_display_name := NULL;
    END IF;

    INSERT INTO public.profiles (
        id,
        full_name,
        email,
        role,
        user_type,
        is_verified_owner,
        is_active
    )
    VALUES (
        NEW.id,
        v_full_name,
        v_email,
        v_role,
        v_user_type,
        false,
        true
    );

    INSERT INTO public.public_profiles (
        id,
        display_name,
        host_display_name,
        user_type,
        is_verified_owner
    )
    VALUES (
        NEW.id,
        v_display_name,
        v_host_display_name,
        v_user_type,
        false
    );

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC;

CREATE TRIGGER trg_auth_users_after_insert_profile
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_user();

-- Blocks ordinary clients from modifying protected columns on profiles.
CREATE OR REPLACE FUNCTION public.protect_profiles_before_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_is_privileged boolean;
    v_uid uuid;
BEGIN
    v_is_privileged := (
        public.is_service_role_or_db_admin()
        OR public.is_admin()
    );

    IF NOT v_is_privileged THEN
        v_uid := auth.uid();
        IF COALESCE(auth.role(), '') <> 'authenticated'
           OR v_uid IS NULL
           OR OLD.id IS NULL
           OR v_uid <> OLD.id
        THEN
            RAISE EXCEPTION 'Only the authenticated account owner may update their profile.'
                USING ERRCODE = '42501';
        END IF;

        IF OLD.is_active <> true OR OLD.deleted_at IS NOT NULL THEN
            RAISE EXCEPTION 'Inactive or retired profiles cannot be modified directly.'
                USING ERRCODE = '42501';
        END IF;

        IF NEW.id IS DISTINCT FROM OLD.id
           OR NEW.email IS DISTINCT FROM OLD.email
           OR NEW.role IS DISTINCT FROM OLD.role
           OR NEW.is_verified_owner IS DISTINCT FROM OLD.is_verified_owner
           OR NEW.is_active IS DISTINCT FROM OLD.is_active
           OR NEW.deleted_at IS DISTINCT FROM OLD.deleted_at
           OR NEW.created_at IS DISTINCT FROM OLD.created_at
        THEN
            RAISE EXCEPTION 'Protected profile fields cannot be modified directly.'
                USING ERRCODE = '42501';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.protect_profiles_before_update() FROM PUBLIC;

CREATE TRIGGER trg_10_profiles_before_update_protect
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.protect_profiles_before_update();

-- One-way sync from profiles -> public_profiles for user_type, is_verified_owner,
-- and account retirement PII scrubbing (avoids trigger recursion).
CREATE OR REPLACE FUNCTION public.sync_public_profile_from_profile()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF NEW.deleted_at IS NOT NULL AND OLD.deleted_at IS NULL THEN
        UPDATE public.public_profiles
        SET display_name = 'Deleted User',
            host_display_name = CASE
                WHEN host_display_name IS NOT NULL THEN 'Former Host'
                ELSE NULL
            END,
            avatar_url = NULL,
            user_type = NEW.user_type,
            is_verified_owner = false
        WHERE id = NEW.id;
    ELSIF NEW.user_type IS DISTINCT FROM OLD.user_type
       OR NEW.is_verified_owner IS DISTINCT FROM OLD.is_verified_owner
    THEN
        UPDATE public.public_profiles
        SET user_type = NEW.user_type,
            is_verified_owner = NEW.is_verified_owner
        WHERE id = NEW.id;
    END IF;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.sync_public_profile_from_profile() FROM PUBLIC;

CREATE TRIGGER trg_20_profiles_after_update_sync_public
    AFTER UPDATE OF user_type, is_verified_owner, deleted_at ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.sync_public_profile_from_profile();

-- SECURITY INVOKER guard: allows sync_public_profile_from_profile (running as
-- postgres via SECURITY DEFINER), service_role, or verified admins to update
-- synced fields while blocking direct client manipulation.
CREATE OR REPLACE FUNCTION public.protect_public_profiles_before_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    v_is_privileged boolean;
    v_uid uuid;
    v_role text;
    v_is_active boolean;
    v_deleted_at timestamptz;
BEGIN
    v_is_privileged := (
        CURRENT_USER IN ('postgres', 'supabase_admin', 'service_role')
        OR public.is_service_role_or_db_admin()
        OR public.is_admin()
    );

    IF NOT v_is_privileged THEN
        v_uid := auth.uid();
        IF COALESCE(auth.role(), '') <> 'authenticated'
           OR v_uid IS NULL
           OR OLD.id IS NULL
           OR v_uid <> OLD.id
        THEN
            RAISE EXCEPTION 'Only the authenticated profile owner may update public profile display fields.'
                USING ERRCODE = '42501';
        END IF;

        IF NEW.id IS DISTINCT FROM OLD.id
           OR NEW.user_type IS DISTINCT FROM OLD.user_type
           OR NEW.is_verified_owner IS DISTINCT FROM OLD.is_verified_owner
           OR NEW.created_at IS DISTINCT FROM OLD.created_at
        THEN
            RAISE EXCEPTION 'Protected public_profiles fields cannot be modified directly.'
                USING ERRCODE = '42501';
        END IF;

        SELECT p.role, p.is_active, p.deleted_at
        INTO v_role, v_is_active, v_deleted_at
        FROM public.profiles p
        WHERE p.id = NEW.id;

        IF v_is_active IS DISTINCT FROM true OR v_deleted_at IS NOT NULL THEN
            RAISE EXCEPTION 'Active, non-retired profile required to update public profile details.'
                USING ERRCODE = '42501';
        END IF;

        IF NEW.host_display_name IS NOT NULL AND v_role IS DISTINCT FROM 'owner' THEN
            RAISE EXCEPTION 'Only property owners may set host_display_name.'
                USING ERRCODE = '42501';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.protect_public_profiles_before_update() FROM PUBLIC;

CREATE TRIGGER trg_10_public_profiles_before_update_protect
    BEFORE UPDATE ON public.public_profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.protect_public_profiles_before_update();

-- ============================================================================
-- 4. PROPERTY PROTECTION FUNCTIONS & TRIGGERS
-- ============================================================================

CREATE OR REPLACE FUNCTION public.guard_properties_before_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_is_privileged boolean;
    v_uid uuid;
    v_owner_ok boolean;
BEGIN
    v_is_privileged := (
        public.is_service_role_or_db_admin()
        OR public.is_admin()
    );

    IF NEW.archived_at IS NOT NULL AND NEW.is_available = true THEN
        RAISE EXCEPTION 'Archived properties cannot be marked available.'
            USING ERRCODE = '23514';
    END IF;

    IF NOT v_is_privileged THEN
        v_uid := auth.uid();
        IF COALESCE(auth.role(), '') <> 'authenticated' OR v_uid IS NULL THEN
            RAISE EXCEPTION 'Authentication required to create a property.'
                USING ERRCODE = '42501';
        END IF;

        SELECT EXISTS (
            SELECT 1
            FROM public.profiles p
            WHERE p.id = v_uid
              AND p.role = 'owner'
              AND p.is_active = true
              AND p.deleted_at IS NULL
        ) INTO v_owner_ok;

        IF NOT v_owner_ok THEN
            RAISE EXCEPTION 'Only active owner accounts may create property listings.'
                USING ERRCODE = '42501';
        END IF;

        -- Never trust client-supplied owner_id, verification, or moderation state
        NEW.owner_id := v_uid;
        NEW.is_verified := false;
        NEW.published_at := NULL;
        NEW.archived_at := NULL;

        IF NEW.status <> 'draft' THEN
            RAISE EXCEPTION 'New owner listings must start in draft status before adding rooms and photos.'
                USING ERRCODE = '42501';
        END IF;
    ELSIF NOT public.is_service_role_or_db_admin() THEN
        -- Admins inserting properties directly cannot bypass verification prerequisites
        IF NEW.status = 'approved' OR NEW.is_verified = true THEN
            RAISE EXCEPTION 'New properties cannot be inserted directly as approved or verified before images, rooms, and verification exist.'
                USING ERRCODE = '23514';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_properties_before_insert() FROM PUBLIC;

CREATE TRIGGER trg_10_properties_before_insert_guard
    BEFORE INSERT ON public.properties
    FOR EACH ROW
    EXECUTE FUNCTION public.guard_properties_before_insert();

CREATE OR REPLACE FUNCTION public.guard_properties_before_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_is_privileged boolean;
    v_uid uuid;
    v_owner_active boolean;
    v_host_name text;
    v_has_image boolean;
    v_has_room boolean;
    v_has_any_room boolean;
    v_has_pending_verification boolean;
    v_latest_verification_decision text;
    v_latest_verification_created_at timestamptz;
    v_material_changed boolean;
BEGIN
    v_is_privileged := (
        public.is_service_role_or_db_admin()
        OR public.is_admin()
    );

    IF NEW.archived_at IS NOT NULL AND NEW.is_available = true THEN
        RAISE EXCEPTION 'Archived properties cannot be marked available.'
            USING ERRCODE = '23514';
    END IF;

    v_material_changed := (
        NEW.title IS DISTINCT FROM OLD.title
        OR NEW.slug IS DISTINCT FROM OLD.slug
        OR NEW.description IS DISTINCT FROM OLD.description
        OR NEW.property_type IS DISTINCT FROM OLD.property_type
        OR NEW.gender_policy IS DISTINCT FROM OLD.gender_policy
        OR NEW.city_id IS DISTINCT FROM OLD.city_id
        OR NEW.nearby_college_id IS DISTINCT FROM OLD.nearby_college_id
        OR NEW.locality IS DISTINCT FROM OLD.locality
        OR NEW.address_line IS DISTINCT FROM OLD.address_line
        OR NEW.postal_code IS DISTINCT FROM OLD.postal_code
        OR NEW.nearby_landmark IS DISTINCT FROM OLD.nearby_landmark
        OR NEW.latitude IS DISTINCT FROM OLD.latitude
        OR NEW.longitude IS DISTINCT FROM OLD.longitude
    );

    IF NOT v_is_privileged THEN
        v_uid := auth.uid();
        IF COALESCE(auth.role(), '') <> 'authenticated'
           OR v_uid IS NULL
           OR OLD.owner_id IS NULL
           OR v_uid <> OLD.owner_id
        THEN
            RAISE EXCEPTION 'Only the property owner may update property details.'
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
            RAISE EXCEPTION 'Active, non-retired owner account required to update properties.'
                USING ERRCODE = '42501';
        END IF;

        IF NEW.id IS DISTINCT FROM OLD.id
           OR NEW.owner_id IS DISTINCT FROM OLD.owner_id
           OR NEW.published_at IS DISTINCT FROM OLD.published_at
           OR NEW.created_at IS DISTINCT FROM OLD.created_at
        THEN
            RAISE EXCEPTION 'Owners cannot modify property ownership or publication timestamps.'
                USING ERRCODE = '42501';
        END IF;

        -- Owners can never grant themselves verification; moving an approved listing
        -- back to draft/pending clears is_verified automatically.
        IF NEW.is_verified = true AND OLD.is_verified = false THEN
            RAISE EXCEPTION 'Owners cannot set is_verified.'
                USING ERRCODE = '42501';
        END IF;

        IF OLD.status = 'suspended' THEN
            RAISE EXCEPTION 'Suspended listings cannot be modified by owners.'
                USING ERRCODE = '42501';
        END IF;

        -- Review-queue freeze: while a pending verification submission awaits
        -- admin review, block owner property mutations so the reviewed snapshot
        -- cannot change mid-review and pending records cannot be orphaned.
        SELECT EXISTS (
            SELECT 1
            FROM public.verification_records vr
            WHERE vr.property_id = OLD.id
              AND vr.decision = 'pending'
        ) INTO v_has_pending_verification;

        IF v_has_pending_verification THEN
            RAISE EXCEPTION 'Property is frozen while a pending verification submission is awaiting admin review.'
                USING ERRCODE = '42501';
        END IF;

        IF NEW.status IS DISTINCT FROM OLD.status
           AND NEW.status NOT IN ('draft', 'pending')
        THEN
            RAISE EXCEPTION 'Owners cannot approve, reject, or suspend listings.'
                USING ERRCODE = '42501';
        END IF;

        IF OLD.archived_at IS NOT NULL AND NEW.archived_at IS NULL THEN
            IF OLD.status = 'suspended' THEN
                RAISE EXCEPTION 'Suspended archived listings cannot be restored by owners.'
                    USING ERRCODE = '42501';
            END IF;
            IF OLD.status = 'approved' AND NEW.status = 'approved' THEN
                RAISE EXCEPTION 'Unarchiving a previously approved property requires admin re-review (set status to draft or pending).'
                    USING ERRCODE = '42501';
            END IF;
        END IF;

        -- Safe updates on approved properties: only is_available and archived_at
        -- (plus pulling status back to draft/pending). Material edits cannot
        -- retain status = 'approved'.
        IF OLD.status = 'approved' AND v_material_changed AND NEW.status = 'approved' THEN
            RAISE EXCEPTION 'Material property changes require admin re-review; set status to draft or pending instead of retaining approved.'
                USING ERRCODE = '42501';
        END IF;

        IF OLD.status = 'approved' AND NEW.status IN ('draft', 'pending') THEN
            NEW.is_verified := false;
        ELSIF NEW.is_verified IS DISTINCT FROM OLD.is_verified THEN
            RAISE EXCEPTION 'Owners cannot directly modify is_verified.'
                USING ERRCODE = '42501';
        END IF;

        IF NEW.status = 'pending' AND OLD.status IS DISTINCT FROM 'pending' THEN
            IF NEW.archived_at IS NOT NULL THEN
                RAISE EXCEPTION 'Archived properties cannot be submitted for review.'
                    USING ERRCODE = '23514';
            END IF;

            SELECT pp.host_display_name INTO v_host_name
            FROM public.public_profiles pp
            WHERE pp.id = NEW.owner_id;

            IF v_host_name IS NULL OR pg_catalog.char_length(pg_catalog.btrim(v_host_name)) < 2 THEN
                RAISE EXCEPTION 'Owner host_display_name is required before submitting a property.'
                    USING ERRCODE = '23514';
            END IF;

            SELECT EXISTS (
                SELECT 1
                FROM public.property_images pi
                WHERE pi.property_id = NEW.id
            ) INTO v_has_image;

            IF NOT v_has_image THEN
                RAISE EXCEPTION 'At least one property image is required before submission.'
                    USING ERRCODE = '23514';
            END IF;

            SELECT EXISTS (
                SELECT 1
                FROM public.room_options ro
                WHERE ro.property_id = NEW.id
                  AND ro.is_available = true
                  AND ro.available_beds > 0
                  AND ro.archived_at IS NULL
            ) INTO v_has_room;

            IF NOT v_has_room THEN
                RAISE EXCEPTION 'At least one available room option is required before submission.'
                    USING ERRCODE = '23514';
            END IF;
        END IF;
    ELSE
        -- Clear is_verified when an admin transitions an approved listing to a
        -- non-approved state (e.g., suspended/rejected/draft/pending) so the
        -- approval prerequisite check does not falsely fire during suspension.
        IF NEW.status IS DISTINCT FROM OLD.status
           AND NEW.status IN ('draft', 'pending', 'rejected', 'suspended')
        THEN
            NEW.is_verified := false;
        END IF;

        IF NEW.status <> 'approved' AND NEW.is_verified = true THEN
            RAISE EXCEPTION 'Non-approved properties cannot remain marked as verified.'
                USING ERRCODE = '23514';
        END IF;

        -- Privileged/admin approval requires non-archived property, >= 1 image,
        -- >= 1 non-archived room option (room availability/beds are checked separately
        -- at submission and in public listing/inquiry visibility, not to block admin
        -- approval of listings with 0 current available beds), and latest verification
        -- decision = 'approved'.
        IF NEW.status = 'approved' OR NEW.is_verified = true THEN
            IF NEW.archived_at IS NOT NULL THEN
                RAISE EXCEPTION 'Archived properties cannot be approved or marked verified.'
                    USING ERRCODE = '23514';
            END IF;

            SELECT EXISTS (
                SELECT 1
                FROM public.property_images pi
                WHERE pi.property_id = NEW.id
            ) INTO v_has_image;

            IF NOT v_has_image THEN
                RAISE EXCEPTION 'Property approval requires at least one property image.'
                    USING ERRCODE = '23514';
            END IF;

            SELECT EXISTS (
                SELECT 1
                FROM public.room_options ro
                WHERE ro.property_id = NEW.id
                  AND ro.archived_at IS NULL
            ) INTO v_has_any_room;

            IF NOT v_has_any_room THEN
                RAISE EXCEPTION 'Property approval requires at least one active (non-archived) room option.'
                    USING ERRCODE = '23514';
            END IF;

            SELECT vr.decision, vr.created_at
            INTO v_latest_verification_decision, v_latest_verification_created_at
            FROM public.verification_records vr
            WHERE vr.property_id = NEW.id
            ORDER BY vr.created_at DESC, vr.id DESC
            LIMIT 1;

            IF v_latest_verification_decision IS DISTINCT FROM 'approved' THEN
                RAISE EXCEPTION 'Property approval requires the latest verification_records entry to have decision = approved.'
                    USING ERRCODE = '23514';
            END IF;

            IF (OLD.status IS DISTINCT FROM 'approved' OR (NEW.is_verified = true AND OLD.is_verified = false))
               AND v_latest_verification_created_at < OLD.updated_at
            THEN
                RAISE EXCEPTION 'Latest verification approval is based on a submission created before subsequent property updates; submit a fresh verification record.'
                    USING ERRCODE = '23514';
            END IF;
        END IF;

        IF NEW.status = 'approved' AND OLD.status IS DISTINCT FROM 'approved' THEN
            NEW.published_at := COALESCE(OLD.published_at, pg_catalog.now());
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_properties_before_update() FROM PUBLIC;

CREATE TRIGGER trg_10_properties_before_update_guard
    BEFORE UPDATE ON public.properties
    FOR EACH ROW
    EXECUTE FUNCTION public.guard_properties_before_update();

CREATE OR REPLACE FUNCTION public.prevent_property_delete_with_history()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_uid uuid;
    v_owner_active boolean;
BEGIN
    IF public.is_service_role_or_db_admin() THEN
        RETURN OLD;
    END IF;

    IF NOT public.is_admin() THEN
        v_uid := auth.uid();
        IF COALESCE(auth.role(), '') <> 'authenticated'
           OR v_uid IS NULL
           OR OLD.owner_id IS NULL
           OR v_uid <> OLD.owner_id
        THEN
            RAISE EXCEPTION 'Only the active property owner may delete a draft property.'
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
            RAISE EXCEPTION 'Active owner account required to delete a property.'
                USING ERRCODE = '42501';
        END IF;
    END IF;

    IF OLD.status <> 'draft'
       OR EXISTS (SELECT 1 FROM public.inquiries i WHERE i.property_id = OLD.id)
       OR EXISTS (SELECT 1 FROM public.conversations c WHERE c.property_id = OLD.id)
       OR EXISTS (SELECT 1 FROM public.verification_records v WHERE v.property_id = OLD.id)
       OR EXISTS (SELECT 1 FROM public.reports r WHERE r.property_id = OLD.id)
    THEN
        RAISE EXCEPTION 'Properties with submission, inquiry, verification, or report history cannot be deleted; archive the property using archived_at instead.'
            USING ERRCODE = '23503';
    END IF;

    RETURN OLD;
END;
$$;

REVOKE ALL ON FUNCTION public.prevent_property_delete_with_history() FROM PUBLIC;

CREATE TRIGGER trg_10_properties_before_delete_protect
    BEFORE DELETE ON public.properties
    FOR EACH ROW
    EXECUTE FUNCTION public.prevent_property_delete_with_history();

-- On admin-authorized ownership transfer, closes open inquiries with the prior
-- owner and notifies affected seekers without exposing prior messages to the
-- new owner (historical inquiries/conversations retain the original owner_id).
CREATE OR REPLACE FUNCTION public.handle_property_owner_transfer()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_inquiry record;
BEGIN
    FOR v_inquiry IN
        UPDATE public.inquiries
        SET status = 'closed'
        WHERE property_id = NEW.id
          AND status IN ('open', 'responded', 'visit_scheduled')
        RETURNING id, seeker_id
    LOOP
        INSERT INTO public.notifications (
            user_id,
            type,
            title,
            body,
            entity_type,
            entity_id
        )
        VALUES (
            v_inquiry.seeker_id,
            'system',
            'Inquiry closed after property ownership change',
            'This property changed management. Historical messages remain private; you may submit a fresh inquiry to the new host.',
            'inquiry',
            v_inquiry.id
        );
    END LOOP;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_property_owner_transfer() FROM PUBLIC;

CREATE TRIGGER trg_20_properties_after_update_owner_transfer
    AFTER UPDATE OF owner_id ON public.properties
    FOR EACH ROW
    WHEN (NEW.owner_id IS DISTINCT FROM OLD.owner_id)
    EXECUTE FUNCTION public.handle_property_owner_transfer();

-- ============================================================================
-- 5. ROOM AVAILABILITY FUNCTIONS & TRIGGERS
-- ============================================================================

CREATE OR REPLACE FUNCTION public.validate_room_options_before_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_is_privileged boolean;
    v_uid uuid;
    v_owner_active boolean;
    v_prop_owner_id uuid;
    v_prop_status text;
    v_prop_archived_at timestamptz;
    v_has_pending_verification boolean;
    v_material_changed boolean;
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

    -- Lock parent property row first to prevent concurrency/deadlock anomalies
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

        -- Review-queue freeze: block material room-option additions/changes while a
        -- pending verification submission is awaiting review (safe bed-count and
        -- availability toggles stay permitted).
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

        -- On approved properties, safe updates (available_beds, is_available,
        -- sort_order, and archiving via archived_at) are permitted; material
        -- room changes require moving the parent property to draft or pending.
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
                OR NEW.total_beds IS DISTINCT FROM OLD.total_beds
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
$$;

REVOKE ALL ON FUNCTION public.validate_room_options_before_write() FROM PUBLIC;

CREATE TRIGGER trg_10_room_options_before_write_validate
    BEFORE INSERT OR UPDATE ON public.room_options
    FOR EACH ROW
    EXECUTE FUNCTION public.validate_room_options_before_write();

CREATE OR REPLACE FUNCTION public.prevent_room_option_delete_with_inquiries()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_is_privileged boolean;
    v_uid uuid;
    v_owner_active boolean;
    v_prop_owner_id uuid;
    v_prop_status text;
    v_has_pending_verification boolean;
    v_remaining_rooms integer;
BEGIN
    IF public.is_service_role_or_db_admin() THEN
        RETURN OLD;
    END IF;

    v_is_privileged := public.is_admin();

    SELECT p.owner_id, p.status
    INTO v_prop_owner_id, v_prop_status
    FROM public.properties p
    WHERE p.id = OLD.property_id
    FOR UPDATE;

    -- Parent-missing cascade path: allowed only when the parent property row was
    -- already authorized and deleted by prevent_property_delete_with_history()
    -- and PostgreSQL's ON DELETE CASCADE RI trigger invokes us at depth > 1.
    IF v_prop_owner_id IS NULL AND pg_catalog.pg_trigger_depth() > 1 THEN
        IF EXISTS (
            SELECT 1
            FROM public.inquiries i
            WHERE i.room_option_id = OLD.id
        ) THEN
            RAISE EXCEPTION 'Room options referenced by inquiries cannot be deleted; archive using archived_at instead.'
                USING ERRCODE = '23503';
        END IF;

        RETURN OLD;
    END IF;

    IF NOT v_is_privileged THEN
        v_uid := auth.uid();
        IF COALESCE(auth.role(), '') <> 'authenticated'
           OR v_uid IS NULL
           OR v_prop_owner_id IS NULL
           OR v_uid <> v_prop_owner_id
        THEN
            RAISE EXCEPTION 'Only the property owner may delete room options.'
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
            RAISE EXCEPTION 'Active owner account required to delete room options.'
                USING ERRCODE = '42501';
        END IF;

        IF v_prop_status = 'suspended' THEN
            RAISE EXCEPTION 'Room options on suspended properties cannot be deleted by owners.'
                USING ERRCODE = '42501';
        END IF;

        SELECT EXISTS (
            SELECT 1
            FROM public.verification_records vr
            WHERE vr.property_id = OLD.property_id
              AND vr.decision = 'pending'
        ) INTO v_has_pending_verification;

        IF v_has_pending_verification THEN
            RAISE EXCEPTION 'Room options cannot be deleted while a pending verification submission is awaiting review.'
                USING ERRCODE = '42501';
        END IF;
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.inquiries i
        WHERE i.room_option_id = OLD.id
    ) THEN
        RAISE EXCEPTION 'Room options referenced by inquiries cannot be deleted; archive using archived_at instead.'
            USING ERRCODE = '23503';
    END IF;

    IF v_prop_status IN ('approved', 'pending') THEN
        SELECT pg_catalog.count(*)::integer INTO v_remaining_rooms
        FROM public.room_options ro
        WHERE ro.property_id = OLD.property_id
          AND ro.id <> OLD.id
          AND ro.archived_at IS NULL;

        IF v_remaining_rooms < 1 THEN
            RAISE EXCEPTION 'Approved and pending properties must retain at least one active room option.'
                USING ERRCODE = '23514';
        END IF;
    END IF;

    RETURN OLD;
END;
$$;

REVOKE ALL ON FUNCTION public.prevent_room_option_delete_with_inquiries() FROM PUBLIC;

CREATE TRIGGER trg_10_room_options_before_delete_protect
    BEFORE DELETE ON public.room_options
    FOR EACH ROW
    EXECUTE FUNCTION public.prevent_room_option_delete_with_inquiries();

-- ============================================================================
-- 5B. PROPERTY IMAGES OWNERSHIP & MODERATION TRIGGERS
-- ============================================================================

CREATE OR REPLACE FUNCTION public.guard_property_images_before_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_is_privileged boolean;
    v_uid uuid;
    v_prop_owner_id uuid;
    v_prop_status text;
    v_prop_archived_at timestamptz;
    v_owner_active boolean;
    v_has_pending_verification boolean;
BEGIN
    v_is_privileged := (
        public.is_service_role_or_db_admin()
        OR public.is_admin()
    );

    SELECT p.owner_id, p.status, p.archived_at
    INTO v_prop_owner_id, v_prop_status, v_prop_archived_at
    FROM public.properties p
    WHERE p.id = NEW.property_id
    FOR UPDATE;

    IF v_prop_owner_id IS NULL THEN
        RAISE EXCEPTION 'Referenced property does not exist.'
            USING ERRCODE = '23503';
    END IF;

    IF NOT v_is_privileged THEN
        v_uid := auth.uid();
        IF COALESCE(auth.role(), '') <> 'authenticated'
           OR v_uid IS NULL
           OR v_uid <> v_prop_owner_id
        THEN
            RAISE EXCEPTION 'Only the property owner may manage property images.'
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
            RAISE EXCEPTION 'Active owner account required to manage property images.'
                USING ERRCODE = '42501';
        END IF;

        IF v_prop_archived_at IS NOT NULL OR v_prop_status = 'suspended' THEN
            RAISE EXCEPTION 'Images cannot be added or modified on archived or suspended properties.'
                USING ERRCODE = '42501';
        END IF;

        IF TG_OP = 'UPDATE' AND (
            NEW.id IS DISTINCT FROM OLD.id
            OR NEW.property_id IS DISTINCT FROM OLD.property_id
            OR NEW.created_at IS DISTINCT FROM OLD.created_at
        ) THEN
            RAISE EXCEPTION 'Property image identity, property linkage, and creation timestamp cannot be modified.'
                USING ERRCODE = '42501';
        END IF;

        -- Review-queue freeze: block owner image inserts, replacements, and cover
        -- changes while a pending verification submission awaits admin review.
        SELECT EXISTS (
            SELECT 1
            FROM public.verification_records vr
            WHERE vr.property_id = NEW.property_id
              AND vr.decision = 'pending'
        ) INTO v_has_pending_verification;

        IF v_has_pending_verification THEN
            IF TG_OP = 'INSERT' THEN
                RAISE EXCEPTION 'Property images cannot be added while a pending verification submission is awaiting review.'
                    USING ERRCODE = '42501';
            ELSIF NEW.storage_path IS DISTINCT FROM OLD.storage_path
               OR NEW.is_cover IS DISTINCT FROM OLD.is_cover
            THEN
                RAISE EXCEPTION 'Property image files and cover selection cannot be changed while a pending verification submission is awaiting review.'
                    USING ERRCODE = '42501';
            END IF;
        END IF;

        -- Adding or replacing image files on approved listings requires admin review;
        -- metadata adjustments (caption, alt_text, sort_order, is_cover) stay allowed.
        IF v_prop_status = 'approved' THEN
            IF TG_OP = 'INSERT' THEN
                RAISE EXCEPTION 'Adding new images to an approved property requires moving the property to draft or pending for review.'
                    USING ERRCODE = '42501';
            ELSIF NEW.storage_path IS DISTINCT FROM OLD.storage_path THEN
                RAISE EXCEPTION 'Replacing image files on an approved property requires moving the property to draft or pending for review.'
                    USING ERRCODE = '42501';
            END IF;
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_property_images_before_write() FROM PUBLIC;

CREATE TRIGGER trg_10_property_images_before_write_guard
    BEFORE INSERT OR UPDATE ON public.property_images
    FOR EACH ROW
    EXECUTE FUNCTION public.guard_property_images_before_write();

CREATE OR REPLACE FUNCTION public.guard_property_images_before_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_is_privileged boolean;
    v_uid uuid;
    v_owner_active boolean;
    v_prop_owner_id uuid;
    v_prop_status text;
    v_prop_archived_at timestamptz;
    v_has_pending_verification boolean;
    v_remaining_images integer;
BEGIN
    v_is_privileged := (
        public.is_service_role_or_db_admin()
        OR public.is_admin()
    );

    SELECT p.owner_id, p.status, p.archived_at
    INTO v_prop_owner_id, v_prop_status, v_prop_archived_at
    FROM public.properties p
    WHERE p.id = OLD.property_id
    FOR UPDATE;

    -- Parent-missing cascade path: allowed only when the parent property row was
    -- already authorized and deleted by prevent_property_delete_with_history()
    -- and PostgreSQL's ON DELETE CASCADE RI trigger invokes us at depth > 1.
    IF v_prop_owner_id IS NULL AND pg_catalog.pg_trigger_depth() > 1 THEN
        RETURN OLD;
    END IF;

    IF NOT v_is_privileged THEN
        v_uid := auth.uid();
        IF COALESCE(auth.role(), '') <> 'authenticated'
           OR v_uid IS NULL
           OR v_prop_owner_id IS NULL
           OR v_uid <> v_prop_owner_id
        THEN
            RAISE EXCEPTION 'Only the property owner may delete property images.'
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
            RAISE EXCEPTION 'Active owner account required to delete property images.'
                USING ERRCODE = '42501';
        END IF;

        IF v_prop_archived_at IS NOT NULL OR v_prop_status = 'suspended' THEN
            RAISE EXCEPTION 'Images on archived or suspended properties cannot be deleted by owners.'
                USING ERRCODE = '42501';
        END IF;

        SELECT EXISTS (
            SELECT 1
            FROM public.verification_records vr
            WHERE vr.property_id = OLD.property_id
              AND vr.decision = 'pending'
        ) INTO v_has_pending_verification;

        IF v_has_pending_verification THEN
            RAISE EXCEPTION 'Property images cannot be deleted while a pending verification submission is awaiting review.'
                USING ERRCODE = '42501';
        END IF;
    END IF;

    IF NOT public.is_service_role_or_db_admin()
       AND v_prop_status IN ('approved', 'pending')
    THEN
        SELECT pg_catalog.count(*)::integer INTO v_remaining_images
        FROM public.property_images pi
        WHERE pi.property_id = OLD.property_id
          AND pi.id <> OLD.id;

        IF v_remaining_images < 1 THEN
            RAISE EXCEPTION 'Approved and pending properties must retain at least one image.'
                USING ERRCODE = '23514';
        END IF;
    END IF;

    RETURN OLD;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_property_images_before_delete() FROM PUBLIC;

CREATE TRIGGER trg_10_property_images_before_delete_protect
    BEFORE DELETE ON public.property_images
    FOR EACH ROW
    EXECUTE FUNCTION public.guard_property_images_before_delete();

-- ============================================================================
-- 6. INQUIRY VALIDATION & CONVERSATION CREATION
-- ============================================================================

CREATE OR REPLACE FUNCTION public.validate_inquiry_before_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_is_service boolean;
    v_uid uuid;
    v_seeker_valid boolean;
    v_prop_owner_id uuid;
    v_prop_status text;
    v_prop_available boolean;
    v_prop_archived_at timestamptz;
    v_room public.room_options%ROWTYPE;
    v_has_eligible_room boolean;
BEGIN
    v_is_service := public.is_service_role_or_db_admin();

    IF NOT v_is_service THEN
        v_uid := auth.uid();
        IF COALESCE(auth.role(), '') <> 'authenticated' OR v_uid IS NULL THEN
            RAISE EXCEPTION 'Authentication required to submit an inquiry.'
                USING ERRCODE = '42501';
        END IF;
        -- Never trust client-supplied seeker_id or initial status
        NEW.seeker_id := v_uid;
        NEW.status := 'open';
    END IF;

    -- Only active seeker accounts may submit inquiries
    SELECT EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.id = NEW.seeker_id
          AND p.role = 'seeker'
          AND p.is_active = true
          AND p.deleted_at IS NULL
    ) INTO v_seeker_valid;

    IF NOT v_seeker_valid THEN
        RAISE EXCEPTION 'Only active seeker accounts may submit inquiries.'
            USING ERRCODE = '42501';
    END IF;

    -- Verify parent property is publicly eligible
    SELECT p.owner_id, p.status, p.is_available, p.archived_at
    INTO v_prop_owner_id, v_prop_status, v_prop_available, v_prop_archived_at
    FROM public.properties p
    WHERE p.id = NEW.property_id;

    IF v_prop_owner_id IS NULL THEN
        RAISE EXCEPTION 'Referenced property does not exist.'
            USING ERRCODE = '23503';
    END IF;

    IF v_prop_status <> 'approved' OR v_prop_available <> true OR v_prop_archived_at IS NOT NULL THEN
        RAISE EXCEPTION 'Inquiries are allowed only for approved, available, non-archived properties.'
            USING ERRCODE = '23514';
    END IF;

    -- Always derive owner_id from properties; never trust client owner_id
    NEW.owner_id := v_prop_owner_id;

    IF NEW.seeker_id = NEW.owner_id THEN
        RAISE EXCEPTION 'Users cannot submit an inquiry for their own property.'
            USING ERRCODE = '23514';
    END IF;

    -- Validate room option and occupant_count
    IF NEW.room_option_id IS NOT NULL THEN
        SELECT * INTO v_room
        FROM public.room_options ro
        WHERE ro.id = NEW.room_option_id;

        IF v_room.id IS NULL OR v_room.property_id <> NEW.property_id THEN
            RAISE EXCEPTION 'Selected room option does not belong to the inquired property.'
                USING ERRCODE = '23503';
        END IF;

        IF v_room.archived_at IS NOT NULL OR v_room.is_available <> true THEN
            RAISE EXCEPTION 'Selected room option is unavailable or archived.'
                USING ERRCODE = '23514';
        END IF;

        IF v_room.available_beds < NEW.occupant_count OR v_room.sharing_capacity < NEW.occupant_count THEN
            RAISE EXCEPTION 'Selected room option cannot accommodate % occupant(s).', NEW.occupant_count
                USING ERRCODE = '23514';
        END IF;
    ELSE
        SELECT EXISTS (
            SELECT 1
            FROM public.room_options ro
            WHERE ro.property_id = NEW.property_id
              AND ro.archived_at IS NULL
              AND ro.is_available = true
              AND ro.available_beds >= NEW.occupant_count
              AND ro.sharing_capacity >= NEW.occupant_count
        ) INTO v_has_eligible_room;

        IF NOT v_has_eligible_room THEN
            RAISE EXCEPTION 'No available room option on this property can accommodate % occupant(s).', NEW.occupant_count
                USING ERRCODE = '23514';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.validate_inquiry_before_insert() FROM PUBLIC;

CREATE TRIGGER trg_10_inquiries_before_insert_validate
    BEFORE INSERT ON public.inquiries
    FOR EACH ROW
    EXECUTE FUNCTION public.validate_inquiry_before_insert();

-- Restricts inquiry updates by seekers (withdraw only) and owners (status progression only).
-- Allowed inquiry transitions (forward-only for ordinary participants):
--   Seeker: active ('open' | 'responded' | 'visit_scheduled') -> 'withdrawn'
--   Owner : 'open' -> 'responded' | 'visit_scheduled' | 'closed'
--           'responded' -> 'visit_scheduled' | 'closed'
--           'visit_scheduled' -> 'closed'
-- Terminal states ('closed', 'withdrawn'), backward transitions, and repeated
-- no-op transitions are rejected; admin / service_role / transfer cleanup remain allowed.
CREATE OR REPLACE FUNCTION public.guard_inquiry_before_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_is_privileged boolean;
    v_uid uuid;
    v_participant_active boolean;
BEGIN
    v_is_privileged := (
        public.is_service_role_or_db_admin()
        OR public.is_admin()
    );

    IF NOT v_is_privileged THEN
        v_uid := auth.uid();
        IF COALESCE(auth.role(), '') <> 'authenticated' OR v_uid IS NULL THEN
            RAISE EXCEPTION 'Authentication required to update an inquiry.'
                USING ERRCODE = '42501';
        END IF;

        IF v_uid IS DISTINCT FROM OLD.seeker_id AND v_uid IS DISTINCT FROM OLD.owner_id THEN
            RAISE EXCEPTION 'Only inquiry participants may update inquiry status.'
                USING ERRCODE = '42501';
        END IF;

        SELECT EXISTS (
            SELECT 1
            FROM public.profiles pr
            WHERE pr.id = v_uid
              AND pr.is_active = true
              AND pr.deleted_at IS NULL
              AND (
                  (v_uid = OLD.seeker_id AND pr.role = 'seeker')
                  OR (v_uid = OLD.owner_id AND pr.role = 'owner')
              )
        ) INTO v_participant_active;

        IF NOT v_participant_active THEN
            RAISE EXCEPTION 'Active, non-retired participant account required to update inquiry status.'
                USING ERRCODE = '42501';
        END IF;

        IF NEW.id IS DISTINCT FROM OLD.id
           OR NEW.property_id IS DISTINCT FROM OLD.property_id
           OR NEW.room_option_id IS DISTINCT FROM OLD.room_option_id
           OR NEW.seeker_id IS DISTINCT FROM OLD.seeker_id
           OR NEW.owner_id IS DISTINCT FROM OLD.owner_id
           OR NEW.preferred_move_in_date IS DISTINCT FROM OLD.preferred_move_in_date
           OR NEW.occupant_count IS DISTINCT FROM OLD.occupant_count
           OR NEW.initial_message IS DISTINCT FROM OLD.initial_message
           OR NEW.created_at IS DISTINCT FROM OLD.created_at
        THEN
            RAISE EXCEPTION 'Only inquiry status may be updated.'
                USING ERRCODE = '42501';
        END IF;

        IF v_uid = OLD.seeker_id THEN
            IF OLD.status NOT IN ('open', 'responded', 'visit_scheduled') OR NEW.status <> 'withdrawn' THEN
                RAISE EXCEPTION 'Seekers may only withdraw an active inquiry.'
                    USING ERRCODE = '42501';
            END IF;
        ELSIF v_uid = OLD.owner_id THEN
            IF NOT (
                (OLD.status = 'open' AND NEW.status IN ('responded', 'visit_scheduled', 'closed'))
                OR (OLD.status = 'responded' AND NEW.status IN ('visit_scheduled', 'closed'))
                OR (OLD.status = 'visit_scheduled' AND NEW.status = 'closed')
            ) THEN
                RAISE EXCEPTION 'Invalid owner inquiry status transition from % to %.', OLD.status, NEW.status
                    USING ERRCODE = '42501';
            END IF;
        ELSE
            RAISE EXCEPTION 'Only inquiry participants may update inquiry status.'
                USING ERRCODE = '42501';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_inquiry_before_update() FROM PUBLIC;

CREATE TRIGGER trg_10_inquiries_before_update_guard
    BEFORE UPDATE ON public.inquiries
    FOR EACH ROW
    EXECUTE FUNCTION public.guard_inquiry_before_update();

-- Automatically spawns exactly one conversation aligned with the inserted inquiry.
CREATE OR REPLACE FUNCTION public.create_conversation_after_inquiry_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    INSERT INTO public.conversations (
        inquiry_id,
        property_id,
        seeker_id,
        owner_id,
        last_message_at,
        seeker_unread_count,
        owner_unread_count
    )
    VALUES (
        NEW.id,
        NEW.property_id,
        NEW.seeker_id,
        NEW.owner_id,
        NEW.created_at,
        0,
        0
    );

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.create_conversation_after_inquiry_insert() FROM PUBLIC;

CREATE TRIGGER trg_20_inquiries_after_insert_conversation
    AFTER INSERT ON public.inquiries
    FOR EACH ROW
    EXECUTE FUNCTION public.create_conversation_after_inquiry_insert();

-- SECURITY INVOKER guard: blocks ordinary clients (including admins over
-- PostgREST) from deleting historical records while permitting service_role
-- or direct database retention cleanup.
CREATE OR REPLACE FUNCTION public.prevent_client_history_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
    IF CURRENT_USER IN ('postgres', 'supabase_admin', 'service_role')
       OR public.is_service_role_or_db_admin()
    THEN
        RETURN OLD;
    END IF;

    RAISE EXCEPTION 'Historical records cannot be deleted directly.'
        USING ERRCODE = '42501';
END;
$$;

REVOKE ALL ON FUNCTION public.prevent_client_history_delete() FROM PUBLIC;

CREATE TRIGGER trg_10_inquiries_before_delete_protect
    BEFORE DELETE ON public.inquiries
    FOR EACH ROW
    EXECUTE FUNCTION public.prevent_client_history_delete();

-- ============================================================================
-- 7. MESSAGES, UNREAD COUNTS & CONVERSATION PROTECTION
-- ============================================================================

-- SECURITY INVOKER guard: blocks all direct client writes on conversations
-- while permitting internal SECURITY DEFINER triggers/RPCs (CURRENT_USER = postgres)
-- and trusted service_role operations.
CREATE OR REPLACE FUNCTION public.protect_conversations_before_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
    IF CURRENT_USER IN ('postgres', 'supabase_admin', 'service_role')
       OR public.is_service_role_or_db_admin()
    THEN
        IF TG_OP = 'DELETE' THEN
            RETURN OLD;
        END IF;
        RETURN NEW;
    END IF;

    RAISE EXCEPTION 'Conversations are system-managed and cannot be modified directly by clients.'
        USING ERRCODE = '42501';
END;
$$;

REVOKE ALL ON FUNCTION public.protect_conversations_before_write() FROM PUBLIC;

CREATE TRIGGER trg_10_conversations_before_write_protect
    BEFORE INSERT OR UPDATE OR DELETE ON public.conversations
    FOR EACH ROW
    EXECUTE FUNCTION public.protect_conversations_before_write();

CREATE OR REPLACE FUNCTION public.validate_message_before_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_is_service boolean;
    v_uid uuid;
    v_sender_active boolean;
    v_seeker_id uuid;
    v_owner_id uuid;
    v_inquiry_status text;
BEGIN
    v_is_service := public.is_service_role_or_db_admin();

    SELECT c.seeker_id, c.owner_id, i.status
    INTO v_seeker_id, v_owner_id, v_inquiry_status
    FROM public.conversations c
    JOIN public.inquiries i ON i.id = c.inquiry_id
    WHERE c.id = NEW.conversation_id;

    IF v_seeker_id IS NULL THEN
        RAISE EXCEPTION 'Referenced conversation does not exist.'
            USING ERRCODE = '23503';
    END IF;

    IF NOT v_is_service THEN
        v_uid := auth.uid();
        IF COALESCE(auth.role(), '') <> 'authenticated' OR v_uid IS NULL THEN
            RAISE EXCEPTION 'Authentication required to send messages.'
                USING ERRCODE = '42501';
        END IF;

        IF v_uid NOT IN (v_seeker_id, v_owner_id) THEN
            RAISE EXCEPTION 'Only conversation participants may send messages.'
                USING ERRCODE = '42501';
        END IF;

        SELECT EXISTS (
            SELECT 1
            FROM public.profiles pr
            WHERE pr.id = v_uid
              AND pr.is_active = true
              AND pr.deleted_at IS NULL
              AND (
                  (v_uid = v_seeker_id AND pr.role = 'seeker')
                  OR (v_uid = v_owner_id AND pr.role = 'owner')
              )
        ) INTO v_sender_active;

        IF NOT v_sender_active THEN
            RAISE EXCEPTION 'Active participant account with matching seeker/owner role required to send messages.'
                USING ERRCODE = '42501';
        END IF;

        -- Never trust client-supplied sender_id or read flags
        NEW.sender_id := v_uid;
        NEW.is_read := false;
        NEW.read_at := NULL;
    END IF;

    IF NEW.sender_id NOT IN (v_seeker_id, v_owner_id) THEN
        RAISE EXCEPTION 'Only conversation participants may send messages.'
            USING ERRCODE = '42501';
    END IF;

    IF v_inquiry_status NOT IN ('open', 'responded', 'visit_scheduled') THEN
        RAISE EXCEPTION 'Messages cannot be sent to a closed or withdrawn inquiry.'
            USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.validate_message_before_insert() FROM PUBLIC;

CREATE TRIGGER trg_10_messages_before_insert_validate
    BEFORE INSERT ON public.messages
    FOR EACH ROW
    EXECUTE FUNCTION public.validate_message_before_insert();

-- SECURITY INVOKER guard: blocks direct client UPDATE/DELETE on messages
-- while permitting mark_conversation_messages_read() (running as postgres via
-- SECURITY DEFINER) and service_role operations.
CREATE OR REPLACE FUNCTION public.protect_messages_before_update_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
    IF CURRENT_USER IN ('postgres', 'supabase_admin', 'service_role')
       OR public.is_service_role_or_db_admin()
    THEN
        IF TG_OP = 'DELETE' THEN
            RETURN OLD;
        END IF;
        RETURN NEW;
    END IF;

    RAISE EXCEPTION 'Messages are immutable; use mark_conversation_messages_read to mark incoming messages as read.'
        USING ERRCODE = '42501';
END;
$$;

REVOKE ALL ON FUNCTION public.protect_messages_before_update_delete() FROM PUBLIC;

CREATE TRIGGER trg_10_messages_before_update_delete_protect
    BEFORE UPDATE OR DELETE ON public.messages
    FOR EACH ROW
    EXECUTE FUNCTION public.protect_messages_before_update_delete();

CREATE OR REPLACE FUNCTION public.update_conversation_after_message_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    UPDATE public.conversations
    SET last_message_at = GREATEST(last_message_at, NEW.created_at),
        owner_unread_count = CASE
            WHEN NEW.sender_id = seeker_id THEN owner_unread_count + 1
            ELSE owner_unread_count
        END,
        seeker_unread_count = CASE
            WHEN NEW.sender_id = owner_id THEN seeker_unread_count + 1
            ELSE seeker_unread_count
        END
    WHERE id = NEW.conversation_id;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.update_conversation_after_message_insert() FROM PUBLIC;

CREATE TRIGGER trg_20_messages_after_insert_unread
    AFTER INSERT ON public.messages
    FOR EACH ROW
    EXECUTE FUNCTION public.update_conversation_after_message_insert();

-- Trusted RPC allowing only the intended recipient inside a conversation to mark
-- incoming messages as read and reset their own unread counter.
CREATE OR REPLACE FUNCTION public.mark_conversation_messages_read(p_conversation_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_uid uuid;
    v_seeker_id uuid;
    v_owner_id uuid;
    v_updated_count integer;
BEGIN
    v_uid := auth.uid();
    IF COALESCE(auth.role(), '') <> 'authenticated' OR v_uid IS NULL THEN
        RAISE EXCEPTION 'Authentication required.'
            USING ERRCODE = '42501';
    END IF;

    IF p_conversation_id IS NULL THEN
        RAISE EXCEPTION 'Conversation ID is required.'
            USING ERRCODE = '22023';
    END IF;

    -- Require a conversation participant whose active profile matches their participant role
    SELECT c.seeker_id, c.owner_id
    INTO v_seeker_id, v_owner_id
    FROM public.conversations c
    WHERE c.id = p_conversation_id;

    IF v_seeker_id IS NULL THEN
        RAISE EXCEPTION 'Conversation not found.'
            USING ERRCODE = 'P0002';
    END IF;

    IF v_uid NOT IN (v_seeker_id, v_owner_id) THEN
        RAISE EXCEPTION 'Unauthorized: only conversation participants can mark messages as read.'
            USING ERRCODE = '42501';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.id = v_uid
          AND p.is_active = true
          AND p.deleted_at IS NULL
          AND (
              (v_uid = v_seeker_id AND p.role = 'seeker')
              OR (v_uid = v_owner_id AND p.role = 'owner')
          )
    ) THEN
        RAISE EXCEPTION 'Active participant account with matching seeker/owner role required to mark messages as read.'
            USING ERRCODE = '42501';
    END IF;

    UPDATE public.messages
    SET is_read = true,
        read_at = pg_catalog.now()
    WHERE conversation_id = p_conversation_id
      AND sender_id <> v_uid
      AND is_read = false;

    GET DIAGNOSTICS v_updated_count = ROW_COUNT;

    UPDATE public.conversations
    SET seeker_unread_count = CASE
            WHEN v_uid = seeker_id THEN 0
            ELSE seeker_unread_count
        END,
        owner_unread_count = CASE
            WHEN v_uid = owner_id THEN 0
            ELSE owner_unread_count
        END
    WHERE id = p_conversation_id;

    RETURN v_updated_count;
END;
$$;

REVOKE ALL ON FUNCTION public.mark_conversation_messages_read(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.mark_conversation_messages_read(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.mark_conversation_messages_read(uuid) TO authenticated;

-- ============================================================================
-- 8. VERIFICATION & REPORTS PROTECTION
-- ============================================================================

CREATE OR REPLACE FUNCTION public.guard_verification_records_before_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_is_service boolean;
    v_uid uuid;
    v_prop_owner_id uuid;
    v_prop_status text;
    v_prop_archived_at timestamptz;
    v_owner_active boolean;
BEGIN
    v_is_service := public.is_service_role_or_db_admin();

    -- Lock parent property row first (consistent lock hierarchy) to serialize
    -- concurrent submissions with review and edit checks.
    SELECT p.owner_id, p.status, p.archived_at
    INTO v_prop_owner_id, v_prop_status, v_prop_archived_at
    FROM public.properties p
    WHERE p.id = NEW.property_id
    FOR UPDATE;

    IF v_prop_owner_id IS NULL THEN
        RAISE EXCEPTION 'Referenced property does not exist.'
            USING ERRCODE = '23503';
    END IF;

    IF v_prop_archived_at IS NOT NULL THEN
        RAISE EXCEPTION 'Cannot submit verification for an archived property.'
            USING ERRCODE = '23514';
    END IF;

    -- Only service_role maintenance may insert pre-reviewed audit rows; even admins
    -- cannot forge owner verification submissions or pre-approved audit records.
    IF NOT v_is_service THEN
        v_uid := auth.uid();
        IF COALESCE(auth.role(), '') <> 'authenticated' OR v_uid IS NULL OR v_uid <> v_prop_owner_id THEN
            RAISE EXCEPTION 'Only the property owner may submit verification evidence.'
                USING ERRCODE = '42501';
        END IF;

        SELECT EXISTS (
            SELECT 1
            FROM public.profiles p
            WHERE p.id = v_uid
              AND p.role = 'owner'
              AND p.is_active = true
              AND p.deleted_at IS NULL
        ) INTO v_owner_active;

        IF NOT v_owner_active THEN
            RAISE EXCEPTION 'Active, non-retired owner account required to submit verification evidence.'
                USING ERRCODE = '42501';
        END IF;

        IF v_prop_status NOT IN ('draft', 'pending', 'rejected') THEN
            RAISE EXCEPTION 'Verification evidence cannot be submitted while property status is %.', v_prop_status
                USING ERRCODE = '23514';
        END IF;

        NEW.submitted_by := v_uid;
        NEW.decision := 'pending';
        NEW.reviewed_by := NULL;
        NEW.reviewed_at := NULL;
        NEW.review_notes := NULL;
        NEW.checklist := '{"property_identity":"pending","owner_identity":"pending","address":"pending","photos":"pending","safety_review":"pending"}'::jsonb;
    END IF;

    IF NEW.decision = 'pending' AND EXISTS (
        SELECT 1
        FROM public.verification_records vr
        WHERE vr.property_id = NEW.property_id
          AND vr.decision = 'pending'
    ) THEN
        RAISE EXCEPTION 'A pending verification submission already exists for this property.'
            USING ERRCODE = '23505';
    END IF;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_verification_records_before_insert() FROM PUBLIC;

CREATE TRIGGER trg_10_verification_records_before_insert_guard
    BEFORE INSERT ON public.verification_records
    FOR EACH ROW
    EXECUTE FUNCTION public.guard_verification_records_before_insert();

CREATE OR REPLACE FUNCTION public.guard_verification_records_before_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_is_service boolean;
    v_is_admin boolean;
    v_prop_updated_at timestamptz;
BEGIN
    v_is_service := public.is_service_role_or_db_admin();
    v_is_admin := public.is_admin();

    IF NOT v_is_service AND NOT v_is_admin THEN
        RAISE EXCEPTION 'Only authorized administrators may review or update verification records.'
            USING ERRCODE = '42501';
    END IF;

    -- Protect immutable submission fields and derive reviewer metadata for non-service callers
    IF NOT v_is_service THEN
        SELECT p.updated_at INTO v_prop_updated_at
        FROM public.properties p
        WHERE p.id = OLD.property_id
        FOR UPDATE;

        IF NEW.id IS DISTINCT FROM OLD.id
           OR NEW.property_id IS DISTINCT FROM OLD.property_id
           OR NEW.submitted_by IS DISTINCT FROM OLD.submitted_by
           OR NEW.evidence_notes IS DISTINCT FROM OLD.evidence_notes
           OR NEW.evidence_storage_paths IS DISTINCT FROM OLD.evidence_storage_paths
           OR NEW.created_at IS DISTINCT FROM OLD.created_at
        THEN
            RAISE EXCEPTION 'Verification submission fields (property_id, submitted_by, evidence, created_at) are immutable.'
                USING ERRCODE = '42501';
        END IF;

        IF NEW.decision IS NOT DISTINCT FROM OLD.decision
           AND NEW.checklist IS NOT DISTINCT FROM OLD.checklist
           AND NEW.review_notes IS NOT DISTINCT FROM OLD.review_notes
        THEN
            IF NEW.reviewed_by IS DISTINCT FROM OLD.reviewed_by
               OR NEW.reviewed_at IS DISTINCT FROM OLD.reviewed_at
            THEN
                RAISE EXCEPTION 'Administrators cannot modify reviewed_by or reviewed_at without a review action.'
                    USING ERRCODE = '42501';
            END IF;
            RETURN NEW;
        END IF;

        IF NEW.decision IS DISTINCT FROM OLD.decision THEN
            IF NEW.decision = 'pending' THEN
                RAISE EXCEPTION 'Reviewed verification records cannot revert to pending; owners must submit a new verification record.'
                    USING ERRCODE = '42501';
            ELSIF OLD.decision = 'rejected' THEN
                RAISE EXCEPTION 'Rejected verification records cannot transition to % without service-role maintenance; owner must submit a new verification record.', NEW.decision
                    USING ERRCODE = '42501';
            ELSIF OLD.decision = 'pending'
                  AND NEW.decision NOT IN ('approved', 'rejected', 'changes_requested', 'suspended')
            THEN
                RAISE EXCEPTION 'Invalid verification decision transition from % to %.', OLD.decision, NEW.decision
                    USING ERRCODE = '42501';
            ELSIF OLD.decision = 'changes_requested'
                  AND NEW.decision NOT IN ('approved', 'rejected', 'suspended')
            THEN
                RAISE EXCEPTION 'Invalid verification decision transition from % to %.', OLD.decision, NEW.decision
                    USING ERRCODE = '42501';
            ELSIF OLD.decision = 'approved'
                  AND NEW.decision NOT IN ('suspended', 'changes_requested', 'rejected')
            THEN
                RAISE EXCEPTION 'Invalid verification decision transition from % to %.', OLD.decision, NEW.decision
                    USING ERRCODE = '42501';
            ELSIF OLD.decision = 'suspended'
                  AND NEW.decision NOT IN ('approved', 'rejected', 'changes_requested')
            THEN
                RAISE EXCEPTION 'Invalid verification decision transition from % to %.', OLD.decision, NEW.decision
                    USING ERRCODE = '42501';
            END IF;

            IF NEW.decision = 'approved' AND OLD.created_at < v_prop_updated_at THEN
                RAISE EXCEPTION 'Cannot approve a verification submission created before subsequent property updates; request changes so the owner submits a fresh verification record.'
                    USING ERRCODE = '23514';
            END IF;
        END IF;

        -- Derive reviewer identity and timestamp strictly inside the database
        NEW.reviewed_by := auth.uid();
        IF NEW.decision = 'pending' THEN
            NEW.reviewed_at := OLD.reviewed_at;
        ELSE
            NEW.reviewed_at := pg_catalog.now();
        END IF;
    ELSE
        -- Preserve service-role maintenance flexibility while defaulting reviewer timestamps
        IF NEW.decision IN ('approved', 'rejected', 'changes_requested', 'suspended')
           AND NEW.decision IS DISTINCT FROM OLD.decision
        THEN
            NEW.reviewed_by := COALESCE(NEW.reviewed_by, auth.uid());
            NEW.reviewed_at := COALESCE(NEW.reviewed_at, pg_catalog.now());
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_verification_records_before_update() FROM PUBLIC;

CREATE TRIGGER trg_10_verification_records_before_update_guard
    BEFORE UPDATE ON public.verification_records
    FOR EACH ROW
    EXECUTE FUNCTION public.guard_verification_records_before_update();

CREATE TRIGGER trg_10_verification_records_before_delete_protect
    BEFORE DELETE ON public.verification_records
    FOR EACH ROW
    EXECUTE FUNCTION public.prevent_client_history_delete();

CREATE OR REPLACE FUNCTION public.guard_reports_before_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_is_service boolean;
    v_is_admin boolean;
    v_uid uuid;
    v_reporter_active boolean;
BEGIN
    v_is_service := public.is_service_role_or_db_admin();
    v_is_admin := public.is_admin();

    IF TG_OP = 'INSERT' THEN
        -- Only service_role/DB admin maintenance may insert synthetic reports;
        -- all authenticated callers (including admins) cannot spoof reporter_id
        -- or pre-populate moderation fields on INSERT.
        IF NOT v_is_service THEN
            v_uid := auth.uid();
            IF COALESCE(auth.role(), '') <> 'authenticated' OR v_uid IS NULL THEN
                RAISE EXCEPTION 'Authentication required to submit a report.'
                    USING ERRCODE = '42501';
            END IF;

            SELECT EXISTS (
                SELECT 1
                FROM public.profiles pr
                WHERE pr.id = v_uid
                  AND pr.role IN ('seeker', 'owner')
                  AND pr.is_active = true
                  AND pr.deleted_at IS NULL
            ) INTO v_reporter_active;

            IF NOT v_reporter_active THEN
                RAISE EXCEPTION 'Active, non-retired seeker or owner account required to submit a report.'
                    USING ERRCODE = '42501';
            END IF;

            -- Never trust client-supplied reporter identity, initial status, or moderation fields
            NEW.reporter_id := v_uid;
            NEW.status := 'open';
            NEW.reviewed_by := NULL;
            NEW.resolution_notes := NULL;
        END IF;
    ELSIF TG_OP = 'UPDATE' THEN
        IF NOT v_is_service AND NOT v_is_admin THEN
            RAISE EXCEPTION 'Only authorized administrators may update or review reports.'
                USING ERRCODE = '42501';
        END IF;

        IF NOT v_is_service THEN
            IF NEW.id IS DISTINCT FROM OLD.id
               OR NEW.property_id IS DISTINCT FROM OLD.property_id
               OR NEW.reporter_id IS DISTINCT FROM OLD.reporter_id
               OR NEW.reason IS DISTINCT FROM OLD.reason
               OR NEW.details IS DISTINCT FROM OLD.details
               OR NEW.created_at IS DISTINCT FROM OLD.created_at
            THEN
                RAISE EXCEPTION 'Original report submission fields (id, property_id, reporter_id, reason, details, created_at) are immutable.'
                    USING ERRCODE = '42501';
            END IF;

            IF NEW.status IS NOT DISTINCT FROM OLD.status
               AND NEW.resolution_notes IS NOT DISTINCT FROM OLD.resolution_notes
            THEN
                IF NEW.reviewed_by IS DISTINCT FROM OLD.reviewed_by THEN
                    RAISE EXCEPTION 'Administrators cannot modify reviewed_by without a report moderation or resolution action.'
                        USING ERRCODE = '42501';
                END IF;
                RETURN NEW;
            END IF;

            IF OLD.status <> 'open' AND NEW.status = 'open' THEN
                RAISE EXCEPTION 'Moderated reports cannot revert to open status.'
                    USING ERRCODE = '42501';
            END IF;

            -- Derive reviewer identity strictly from the authenticated administrator
            NEW.reviewed_by := auth.uid();
        ELSE
            IF NEW.status IN ('under_review', 'resolved', 'dismissed')
               AND NEW.status IS DISTINCT FROM OLD.status
            THEN
                NEW.reviewed_by := COALESCE(NEW.reviewed_by, auth.uid());
            END IF;
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_reports_before_write() FROM PUBLIC;

CREATE TRIGGER trg_10_reports_before_write_guard
    BEFORE INSERT OR UPDATE ON public.reports
    FOR EACH ROW
    EXECUTE FUNCTION public.guard_reports_before_write();

CREATE TRIGGER trg_10_reports_before_delete_protect
    BEFORE DELETE ON public.reports
    FOR EACH ROW
    EXECUTE FUNCTION public.prevent_client_history_delete();

-- ============================================================================
-- 9. ATTACH SHARED updated_at TRIGGERS (RUN AFTER VALIDATION TRIGGERS)
-- ============================================================================

CREATE TRIGGER trg_90_cities_set_updated_at
    BEFORE UPDATE ON public.cities
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_90_colleges_set_updated_at
    BEFORE UPDATE ON public.colleges
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_90_profiles_set_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_90_public_profiles_set_updated_at
    BEFORE UPDATE ON public.public_profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_90_properties_set_updated_at
    BEFORE UPDATE ON public.properties
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_90_room_options_set_updated_at
    BEFORE UPDATE ON public.room_options
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_90_inquiries_set_updated_at
    BEFORE UPDATE ON public.inquiries
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_90_reports_set_updated_at
    BEFORE UPDATE ON public.reports
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 10. SECONDARY PERFORMANCE INDEXES (NON-REDUNDANT WITH PHASE 3.2A)
-- ============================================================================

-- Cities: ordered active city list
CREATE INDEX idx_cities_active_order
    ON public.cities (is_active, display_order, name);

-- Colleges: active campus lookup per city
CREATE INDEX idx_colleges_city_active
    ON public.colleges (city_id, is_active, name);

-- Profiles: active role lookup (used by admin queries) & same-city college lookup
CREATE INDEX idx_profiles_role
    ON public.profiles (role)
    WHERE deleted_at IS NULL;

CREATE INDEX idx_profiles_city_college
    ON public.profiles (city_id, college_id)
    WHERE college_id IS NOT NULL;

-- Properties: public search, owner dashboard, campus filter, moderation queue, coordinates
CREATE INDEX idx_properties_public_search
    ON public.properties (city_id, property_type, gender_policy)
    WHERE status = 'approved' AND is_available = true AND archived_at IS NULL;

CREATE INDEX idx_properties_owner_active
    ON public.properties (owner_id, status, updated_at DESC)
    WHERE archived_at IS NULL;

CREATE INDEX idx_properties_city_college
    ON public.properties (city_id, nearby_college_id)
    WHERE nearby_college_id IS NOT NULL AND archived_at IS NULL;

CREATE INDEX idx_properties_moderation_queue
    ON public.properties (status, created_at ASC)
    WHERE archived_at IS NULL;

CREATE INDEX idx_properties_geo
    ON public.properties (latitude, longitude)
    WHERE latitude IS NOT NULL AND longitude IS NOT NULL AND archived_at IS NULL;

-- Room options: ordered active tiers per property & rent/type public filter
CREATE INDEX idx_room_options_property_active
    ON public.room_options (property_id, sort_order ASC, monthly_rent_inr ASC)
    WHERE archived_at IS NULL;

CREATE INDEX idx_room_options_public_filter
    ON public.room_options (room_type, monthly_rent_inr)
    WHERE is_available = true AND available_beds > 0 AND archived_at IS NULL;

-- Property images: ordered gallery fetch & cover fallback
CREATE INDEX idx_property_images_property_order
    ON public.property_images (property_id, sort_order ASC, created_at ASC);

-- Property amenities: reverse lookup when filtering properties by amenity
CREATE INDEX idx_property_amenities_amenity
    ON public.property_amenities (amenity_id, property_id);

-- Favourites: seeker saved-listings page sorted newest first
CREATE INDEX idx_favourites_seeker_created
    ON public.favourites (seeker_id, created_at DESC);

-- Inquiries: seeker dashboard, owner inbox, property history, room option FK check
CREATE INDEX idx_inquiries_seeker
    ON public.inquiries (seeker_id, created_at DESC);

CREATE INDEX idx_inquiries_owner
    ON public.inquiries (owner_id, status, created_at DESC);

CREATE INDEX idx_inquiries_property
    ON public.inquiries (property_id, created_at DESC);

CREATE INDEX idx_inquiries_room_option
    ON public.inquiries (room_option_id)
    WHERE room_option_id IS NOT NULL;

-- Conversations: seeker and owner inboxes sorted by latest message
CREATE INDEX idx_conversations_seeker_inbox
    ON public.conversations (seeker_id, last_message_at DESC);

CREATE INDEX idx_conversations_owner_inbox
    ON public.conversations (owner_id, last_message_at DESC);

-- Messages: chronological thread rendering
CREATE INDEX idx_messages_conversation_time
    ON public.messages (conversation_id, created_at ASC);

-- Verification & Reports: one pending submission constraint + admin queues and histories
CREATE UNIQUE INDEX uq_verification_one_pending_per_property
    ON public.verification_records (property_id)
    WHERE decision = 'pending';

CREATE INDEX idx_verification_property_history
    ON public.verification_records (property_id, created_at DESC);

CREATE INDEX idx_verification_queue
    ON public.verification_records (decision, created_at ASC);

CREATE INDEX idx_reports_status_created
    ON public.reports (status, created_at DESC);

CREATE INDEX idx_reports_property
    ON public.reports (property_id);

-- Notifications: unread badge counts & notification feed
CREATE INDEX idx_notifications_user_unread
    ON public.notifications (user_id, is_read, created_at DESC);

COMMIT;
