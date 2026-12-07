-- ============================================================================
-- HostelHelp - Phase 3.2A: Database Foundation Migration
-- Source of Truth: docs/database-design.md, docs/database-erd.md,
--                  docs/rls-planning.md, docs/database-decisions.md
--
-- Scope (Foundation Only):
--   - All 16 approved tables
--   - Primary keys, foreign keys, composite foreign keys, ON DELETE behaviors
--   - Unique constraints (including partial unique indexes), CHECK constraints
--   - Defaults and NOT NULL / NULL definitions
--
-- Explicitly deferred to later Phase 3.2 steps:
--   - Functions & triggers (Phase 3.2B)
--   - Secondary performance indexes, views, RLS policies & Storage (Phase 3.2B/C)
--
-- Note on Enum Types:
--   Per docs/database-design.md Section 1, controlled vocabularies use
--   TEXT + CHECK constraints rather than CREATE TYPE ... AS ENUM.
-- Note on PostgreSQL Version Compatibility:
--   Requires PostgreSQL 15+ (standard on Supabase) for column-specific
--   ON DELETE SET NULL (<column>) syntax on composite foreign keys
--   (fk_profiles_college_same_city and fk_properties_college_same_city).
-- Note on Extensions:
--   gen_random_uuid() is built into PostgreSQL 13+, so no extra extensions
--   are required for Phase 3.2A.
--
-- Security Boundary Notice (Deferred to Phase 3.2B & 3.2C):
--   This foundation migration creates table structure and static constraints
--   only. Client-supplied role, owner_id, sender_id, submitted_by, status,
--   and verification flags MUST NOT be trusted until Phase 3.2B triggers/RPCs
--   and Phase 3.2C RLS policies & column-level REVOKEs are applied.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. cities
-- ----------------------------------------------------------------------------
CREATE TABLE public.cities (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    name text NOT NULL,
    slug text NOT NULL,
    state text NOT NULL DEFAULT 'Gujarat',
    tagline text NULL,
    is_launch_city boolean NOT NULL DEFAULT false,
    is_active boolean NOT NULL DEFAULT true,
    display_order integer NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT pk_cities PRIMARY KEY (id),
    CONSTRAINT uq_cities_name_state UNIQUE (name, state),
    CONSTRAINT uq_cities_slug UNIQUE (slug),
    CONSTRAINT chk_cities_display_order CHECK (display_order >= 0)
);

-- ----------------------------------------------------------------------------
-- 2. colleges
-- ----------------------------------------------------------------------------
CREATE TABLE public.colleges (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    city_id uuid NOT NULL,
    name text NOT NULL,
    short_name text NULL,
    slug text NOT NULL,
    locality text NOT NULL,
    latitude numeric(9,6) NULL,
    longitude numeric(9,6) NULL,
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT pk_colleges PRIMARY KEY (id),
    CONSTRAINT fk_colleges_city_id FOREIGN KEY (city_id)
        REFERENCES public.cities(id) ON DELETE RESTRICT,
    CONSTRAINT uq_colleges_city_name UNIQUE (city_id, name),
    CONSTRAINT uq_colleges_slug UNIQUE (slug),
    CONSTRAINT uq_colleges_city_id_pair UNIQUE (city_id, id),
    CONSTRAINT chk_colleges_latitude CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
    CONSTRAINT chk_colleges_longitude CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180),
    CONSTRAINT chk_colleges_lat_lng_pair CHECK ((latitude IS NULL) = (longitude IS NULL))
);

-- ----------------------------------------------------------------------------
-- 3. profiles (Private user record linked 1:1 with auth.users)
--    Account Retirement Strategy:
--      Historical tables (properties, inquiries, conversations, messages,
--      verification_records) reference profiles(id) with ON DELETE RESTRICT.
--      Therefore, auth.users MUST NOT be hard-deleted while dependent
--      historical records still reference profiles (Postgres will block it).
--      Account retirement disables auth.users and scrubs PII first; hard
--      deletion of auth.users (cascading to profiles/public_profiles) occurs
--      only after the approved retention process purges dependent records.
--    Phase 3.2B/C Protections Required:
--      Signup trigger must allow only 'seeker' or 'owner' (never 'admin');
--      REVOKE UPDATE + BEFORE UPDATE trigger must block client edits to
--      role, is_verified_owner, is_active, email, deleted_at, and id.
-- ----------------------------------------------------------------------------
CREATE TABLE public.profiles (
    id uuid NOT NULL,
    full_name text NOT NULL,
    email text NOT NULL,
    phone text NULL,
    role text NOT NULL DEFAULT 'seeker',
    user_type text NULL,
    city_id uuid NULL,
    college_id uuid NULL,
    organization_name text NULL,
    is_verified_owner boolean NOT NULL DEFAULT false,
    is_active boolean NOT NULL DEFAULT true,
    deleted_at timestamptz NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT pk_profiles PRIMARY KEY (id),
    CONSTRAINT fk_profiles_auth_user FOREIGN KEY (id)
        REFERENCES auth.users(id) ON DELETE CASCADE,
    CONSTRAINT uq_profiles_email UNIQUE (email),
    CONSTRAINT fk_profiles_city_id FOREIGN KEY (city_id)
        REFERENCES public.cities(id) ON DELETE SET NULL,
    -- Requires PostgreSQL 15+ for column-specific ON DELETE SET NULL
    CONSTRAINT fk_profiles_college_same_city FOREIGN KEY (city_id, college_id)
        REFERENCES public.colleges(city_id, id) ON DELETE SET NULL (college_id),
    CONSTRAINT chk_profiles_full_name CHECK (char_length(trim(full_name)) >= 2),
    CONSTRAINT chk_profiles_phone CHECK (phone IS NULL OR phone ~ '^\+?[0-9]{10,15}$'),
    CONSTRAINT chk_profiles_role CHECK (role IN ('seeker', 'owner', 'admin')),
    -- Reserves user_type strictly for seekers; owners and admins must have NULL user_type
    CONSTRAINT chk_profiles_role_user_type CHECK (
        (
            role = 'seeker'
            AND user_type IS NOT NULL
            AND user_type IN ('student', 'working_professional')
        )
        OR
        (
            role IN ('owner', 'admin')
            AND user_type IS NULL
        )
    ),
    CONSTRAINT chk_profiles_college_requires_city CHECK (college_id IS NULL OR city_id IS NOT NULL)
);

-- ----------------------------------------------------------------------------
-- 4. public_profiles (Non-PII public & counterparty profile projection)
--    Phase 3.2B/C Protections Required:
--      user_type and is_verified_owner are trigger-synced from profiles
--      (so user_type remains NULL for owners/admins) and locked against
--      direct client updates via BEFORE UPDATE trigger + RLS.
-- ----------------------------------------------------------------------------
CREATE TABLE public.public_profiles (
    id uuid NOT NULL,
    display_name text NOT NULL,
    host_display_name text NULL,
    avatar_url text NULL,
    user_type text NULL,
    is_verified_owner boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT pk_public_profiles PRIMARY KEY (id),
    CONSTRAINT fk_public_profiles_profile FOREIGN KEY (id)
        REFERENCES public.profiles(id) ON DELETE CASCADE,
    CONSTRAINT chk_public_profiles_display_name CHECK (char_length(trim(display_name)) >= 2),
    CONSTRAINT chk_public_profiles_host_display_name CHECK (host_display_name IS NULL OR char_length(trim(host_display_name)) >= 2),
    CONSTRAINT chk_public_profiles_user_type CHECK (user_type IS NULL OR user_type IN ('student', 'working_professional'))
);

-- ----------------------------------------------------------------------------
-- 5. properties
--    Phase 3.2B/C Protections Required:
--      RLS + BEFORE INSERT/UPDATE triggers must force owner_id = auth.uid()
--      on owner writes, prevent owners from setting status to 'approved' or
--      'suspended' or modifying is_verified/owner_id, and block hard deletion
--      when inquiries, verification_records, or reports exist.
-- ----------------------------------------------------------------------------
CREATE TABLE public.properties (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    owner_id uuid NOT NULL,
    city_id uuid NOT NULL,
    nearby_college_id uuid NULL,
    title text NOT NULL,
    slug text NOT NULL,
    description text NOT NULL,
    property_type text NOT NULL,
    gender_policy text NOT NULL,
    locality text NOT NULL,
    address_line text NOT NULL,
    postal_code text NULL,
    nearby_landmark text NULL,
    latitude numeric(9,6) NULL,
    longitude numeric(9,6) NULL,
    is_available boolean NOT NULL DEFAULT true,
    status text NOT NULL DEFAULT 'draft',
    is_verified boolean NOT NULL DEFAULT false,
    published_at timestamptz NULL,
    archived_at timestamptz NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT pk_properties PRIMARY KEY (id),
    CONSTRAINT uq_properties_slug UNIQUE (slug),
    CONSTRAINT fk_properties_owner_id FOREIGN KEY (owner_id)
        REFERENCES public.profiles(id) ON DELETE RESTRICT,
    CONSTRAINT fk_properties_city_id FOREIGN KEY (city_id)
        REFERENCES public.cities(id) ON DELETE RESTRICT,
    -- Requires PostgreSQL 15+ for column-specific ON DELETE SET NULL
    CONSTRAINT fk_properties_college_same_city FOREIGN KEY (city_id, nearby_college_id)
        REFERENCES public.colleges(city_id, id) ON DELETE SET NULL (nearby_college_id),
    CONSTRAINT chk_properties_title CHECK (char_length(trim(title)) >= 5),
    CONSTRAINT chk_properties_description CHECK (char_length(trim(description)) >= 20),
    CONSTRAINT chk_properties_property_type CHECK (property_type IN ('hostel', 'pg', 'private_room', 'shared_room')),
    CONSTRAINT chk_properties_gender_policy CHECK (gender_policy IN ('boys', 'girls', 'co_ed')),
    CONSTRAINT chk_properties_postal_code CHECK (postal_code IS NULL OR postal_code ~ '^[0-9]{6}$'),
    CONSTRAINT chk_properties_latitude CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
    CONSTRAINT chk_properties_longitude CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180),
    CONSTRAINT chk_properties_lat_lng_pair CHECK ((latitude IS NULL) = (longitude IS NULL)),
    CONSTRAINT chk_properties_status CHECK (status IN ('draft', 'pending', 'approved', 'rejected', 'suspended')),
    CONSTRAINT chk_properties_archived_not_available CHECK (archived_at IS NULL OR is_available = false)
);

-- ----------------------------------------------------------------------------
-- 6. room_options
-- ----------------------------------------------------------------------------
CREATE TABLE public.room_options (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    property_id uuid NOT NULL,
    label text NOT NULL,
    room_type text NOT NULL,
    sharing_capacity integer NOT NULL,
    is_ac boolean NOT NULL DEFAULT false,
    has_attached_bath boolean NOT NULL DEFAULT false,
    monthly_rent_inr integer NOT NULL,
    security_deposit_inr integer NOT NULL DEFAULT 0,
    total_beds integer NOT NULL DEFAULT 1,
    available_beds integer NOT NULL DEFAULT 1,
    is_available boolean NOT NULL DEFAULT true,
    sort_order integer NOT NULL DEFAULT 0,
    archived_at timestamptz NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT pk_room_options PRIMARY KEY (id),
    CONSTRAINT fk_room_options_property_id FOREIGN KEY (property_id)
        REFERENCES public.properties(id) ON DELETE CASCADE,
    CONSTRAINT uq_room_options_property_id_pair UNIQUE (property_id, id),
    CONSTRAINT chk_room_options_label CHECK (char_length(trim(label)) >= 2),
    CONSTRAINT chk_room_options_room_type CHECK (room_type IN ('single', 'twin_sharing', 'triple_sharing', 'quad_sharing', 'dormitory', 'private_studio')),
    CONSTRAINT chk_room_options_sharing_capacity CHECK (sharing_capacity BETWEEN 1 AND 12),
    CONSTRAINT chk_room_options_monthly_rent CHECK (monthly_rent_inr > 0),
    CONSTRAINT chk_room_options_security_deposit CHECK (security_deposit_inr >= 0),
    CONSTRAINT chk_room_options_total_beds CHECK (total_beds >= 1),
    CONSTRAINT chk_room_options_available_beds CHECK (available_beds >= 0 AND available_beds <= total_beds),
    CONSTRAINT chk_room_options_sort_order CHECK (sort_order >= 0),
    CONSTRAINT chk_room_options_beds_availability CHECK (is_available = false OR available_beds > 0),
    CONSTRAINT chk_room_options_archived_not_available CHECK (archived_at IS NULL OR is_available = false)
);

-- ----------------------------------------------------------------------------
-- 7. property_images
-- ----------------------------------------------------------------------------
CREATE TABLE public.property_images (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    property_id uuid NOT NULL,
    storage_path text NOT NULL,
    caption text NULL,
    alt_text text NULL,
    is_cover boolean NOT NULL DEFAULT false,
    sort_order integer NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT pk_property_images PRIMARY KEY (id),
    CONSTRAINT fk_property_images_property_id FOREIGN KEY (property_id)
        REFERENCES public.properties(id) ON DELETE CASCADE,
    CONSTRAINT uq_property_images_storage_path UNIQUE (storage_path),
    CONSTRAINT chk_property_images_sort_order CHECK (sort_order >= 0)
);

-- Guarantees at most one cover image per property
CREATE UNIQUE INDEX uq_property_images_cover
    ON public.property_images (property_id)
    WHERE is_cover = true;

-- ----------------------------------------------------------------------------
-- 8. amenities
-- ----------------------------------------------------------------------------
CREATE TABLE public.amenities (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    name text NOT NULL,
    slug text NOT NULL,
    category text NOT NULL DEFAULT 'general',
    icon_name text NULL,
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT pk_amenities PRIMARY KEY (id),
    CONSTRAINT uq_amenities_name UNIQUE (name),
    CONSTRAINT uq_amenities_slug UNIQUE (slug),
    CONSTRAINT chk_amenities_category CHECK (category IN ('room', 'food', 'study', 'safety', 'utility', 'general'))
);

-- ----------------------------------------------------------------------------
-- 9. property_amenities
-- ----------------------------------------------------------------------------
CREATE TABLE public.property_amenities (
    property_id uuid NOT NULL,
    amenity_id uuid NOT NULL,
    notes text NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT pk_property_amenities PRIMARY KEY (property_id, amenity_id),
    CONSTRAINT fk_property_amenities_property_id FOREIGN KEY (property_id)
        REFERENCES public.properties(id) ON DELETE CASCADE,
    CONSTRAINT fk_property_amenities_amenity_id FOREIGN KEY (amenity_id)
        REFERENCES public.amenities(id) ON DELETE RESTRICT
);

-- ----------------------------------------------------------------------------
-- 10. favourites
-- ----------------------------------------------------------------------------
CREATE TABLE public.favourites (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    seeker_id uuid NOT NULL,
    property_id uuid NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT pk_favourites PRIMARY KEY (id),
    CONSTRAINT fk_favourites_seeker_id FOREIGN KEY (seeker_id)
        REFERENCES public.profiles(id) ON DELETE CASCADE,
    CONSTRAINT fk_favourites_property_id FOREIGN KEY (property_id)
        REFERENCES public.properties(id) ON DELETE CASCADE,
    CONSTRAINT uq_favourites_seeker_property UNIQUE (seeker_id, property_id)
);

-- ----------------------------------------------------------------------------
-- 11. inquiries
--     Phase 3.2B/C Protections Required:
--       BEFORE INSERT trigger must overwrite owner_id from properties.owner_id
--       (never trusting client owner_id), force seeker_id = auth.uid() via RLS,
--       and validate property eligibility + room_options capacity/availability.
-- ----------------------------------------------------------------------------
CREATE TABLE public.inquiries (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    property_id uuid NOT NULL,
    room_option_id uuid NULL,
    seeker_id uuid NOT NULL,
    owner_id uuid NOT NULL,
    preferred_move_in_date date NULL,
    occupant_count integer NOT NULL DEFAULT 1,
    initial_message text NOT NULL,
    status text NOT NULL DEFAULT 'open',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT pk_inquiries PRIMARY KEY (id),
    CONSTRAINT fk_inquiries_property_id FOREIGN KEY (property_id)
        REFERENCES public.properties(id) ON DELETE RESTRICT,
    CONSTRAINT fk_inquiry_room_matches_property FOREIGN KEY (property_id, room_option_id)
        REFERENCES public.room_options(property_id, id) ON DELETE RESTRICT,
    CONSTRAINT fk_inquiries_seeker_id FOREIGN KEY (seeker_id)
        REFERENCES public.profiles(id) ON DELETE RESTRICT,
    CONSTRAINT fk_inquiries_owner_id FOREIGN KEY (owner_id)
        REFERENCES public.profiles(id) ON DELETE RESTRICT,
    CONSTRAINT uq_inquiries_thread_identity UNIQUE (id, property_id, seeker_id, owner_id),
    CONSTRAINT chk_inquiry_distinct_parties CHECK (seeker_id <> owner_id),
    CONSTRAINT chk_inquiries_occupant_count CHECK (occupant_count BETWEEN 1 AND 12),
    CONSTRAINT chk_inquiries_initial_message CHECK (char_length(trim(initial_message)) >= 10),
    CONSTRAINT chk_inquiries_status CHECK (status IN ('open', 'responded', 'visit_scheduled', 'closed', 'withdrawn'))
);

-- Prevents duplicate active inquiries per seeker/property while allowing new inquiries after closure
CREATE UNIQUE INDEX uq_inquiries_active_pair
    ON public.inquiries (seeker_id, property_id)
    WHERE status IN ('open', 'responded', 'visit_scheduled');

-- ----------------------------------------------------------------------------
-- 12. conversations
--     Phase 3.2B/C Protections Required:
--       Created solely via AFTER INSERT ON inquiries trigger; RLS must deny
--       direct client INSERT, UPDATE, and DELETE so unread counts and thread
--       participants cannot be forged or manipulated by clients.
-- ----------------------------------------------------------------------------
CREATE TABLE public.conversations (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    inquiry_id uuid NOT NULL,
    property_id uuid NOT NULL,
    seeker_id uuid NOT NULL,
    owner_id uuid NOT NULL,
    last_message_at timestamptz NOT NULL DEFAULT now(),
    seeker_unread_count integer NOT NULL DEFAULT 0,
    owner_unread_count integer NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT pk_conversations PRIMARY KEY (id),
    CONSTRAINT uq_conversations_inquiry_id UNIQUE (inquiry_id),
    CONSTRAINT fk_conversations_property_id FOREIGN KEY (property_id)
        REFERENCES public.properties(id) ON DELETE RESTRICT,
    CONSTRAINT fk_conversations_seeker_id FOREIGN KEY (seeker_id)
        REFERENCES public.profiles(id) ON DELETE RESTRICT,
    CONSTRAINT fk_conversations_owner_id FOREIGN KEY (owner_id)
        REFERENCES public.profiles(id) ON DELETE RESTRICT,
    CONSTRAINT fk_conversation_matches_inquiry FOREIGN KEY (inquiry_id, property_id, seeker_id, owner_id)
        REFERENCES public.inquiries(id, property_id, seeker_id, owner_id) ON DELETE RESTRICT,
    CONSTRAINT chk_conversation_distinct_parties CHECK (seeker_id <> owner_id),
    CONSTRAINT chk_conversations_seeker_unread CHECK (seeker_unread_count >= 0),
    CONSTRAINT chk_conversations_owner_unread CHECK (owner_unread_count >= 0)
);

-- ----------------------------------------------------------------------------
-- 13. messages
--     Phase 3.2B/C Protections Required:
--       RLS + BEFORE INSERT trigger must enforce sender_id = auth.uid() and
--       participant membership; direct client UPDATE/DELETE must be denied
--       (read state updated strictly via mark_conversation_messages_read RPC).
-- ----------------------------------------------------------------------------
CREATE TABLE public.messages (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    conversation_id uuid NOT NULL,
    sender_id uuid NOT NULL,
    body text NOT NULL,
    is_read boolean NOT NULL DEFAULT false,
    read_at timestamptz NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT pk_messages PRIMARY KEY (id),
    CONSTRAINT fk_messages_conversation_id FOREIGN KEY (conversation_id)
        REFERENCES public.conversations(id) ON DELETE RESTRICT,
    CONSTRAINT fk_messages_sender_id FOREIGN KEY (sender_id)
        REFERENCES public.profiles(id) ON DELETE RESTRICT,
    CONSTRAINT chk_messages_body CHECK (char_length(trim(body)) BETWEEN 1 AND 2000)
);

-- ----------------------------------------------------------------------------
-- 14. verification_records
-- ----------------------------------------------------------------------------
CREATE TABLE public.verification_records (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    property_id uuid NOT NULL,
    submitted_by uuid NOT NULL,
    reviewed_by uuid NULL,
    decision text NOT NULL DEFAULT 'pending',
    checklist jsonb NOT NULL DEFAULT '{"property_identity":"pending","owner_identity":"pending","address":"pending","photos":"pending","safety_review":"pending"}'::jsonb,
    evidence_notes text NULL,
    evidence_storage_paths text[] NOT NULL DEFAULT '{}'::text[],
    review_notes text NULL,
    reviewed_at timestamptz NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT pk_verification_records PRIMARY KEY (id),
    CONSTRAINT fk_verification_records_property_id FOREIGN KEY (property_id)
        REFERENCES public.properties(id) ON DELETE RESTRICT,
    CONSTRAINT fk_verification_records_submitted_by FOREIGN KEY (submitted_by)
        REFERENCES public.profiles(id) ON DELETE RESTRICT,
    CONSTRAINT fk_verification_records_reviewed_by FOREIGN KEY (reviewed_by)
        REFERENCES public.profiles(id) ON DELETE SET NULL,
    CONSTRAINT chk_verification_records_decision CHECK (decision IN ('pending', 'approved', 'rejected', 'changes_requested', 'suspended'))
);

-- ----------------------------------------------------------------------------
-- 15. reports
-- ----------------------------------------------------------------------------
CREATE TABLE public.reports (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    property_id uuid NOT NULL,
    reporter_id uuid NULL,
    reason text NOT NULL,
    details text NULL,
    status text NOT NULL DEFAULT 'open',
    reviewed_by uuid NULL,
    resolution_notes text NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT pk_reports PRIMARY KEY (id),
    CONSTRAINT fk_reports_property_id FOREIGN KEY (property_id)
        REFERENCES public.properties(id) ON DELETE RESTRICT,
    CONSTRAINT fk_reports_reporter_id FOREIGN KEY (reporter_id)
        REFERENCES public.profiles(id) ON DELETE SET NULL,
    CONSTRAINT fk_reports_reviewed_by FOREIGN KEY (reviewed_by)
        REFERENCES public.profiles(id) ON DELETE SET NULL,
    CONSTRAINT chk_reports_reason CHECK (reason IN ('fake_listing', 'wrong_pricing', 'already_occupied', 'inappropriate_content', 'safety_concern', 'other')),
    CONSTRAINT chk_reports_status CHECK (status IN ('open', 'under_review', 'resolved', 'dismissed'))
);

-- Prevents duplicate active reports from the same reporter on the same property
CREATE UNIQUE INDEX uq_reports_open_user_property
    ON public.reports (reporter_id, property_id)
    WHERE reporter_id IS NOT NULL AND status IN ('open', 'under_review');

-- ----------------------------------------------------------------------------
-- 16. notifications
-- ----------------------------------------------------------------------------
CREATE TABLE public.notifications (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL,
    type text NOT NULL,
    title text NOT NULL,
    body text NOT NULL,
    entity_type text NULL,
    entity_id uuid NULL,
    is_read boolean NOT NULL DEFAULT false,
    read_at timestamptz NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT pk_notifications PRIMARY KEY (id),
    CONSTRAINT fk_notifications_user_id FOREIGN KEY (user_id)
        REFERENCES public.profiles(id) ON DELETE CASCADE,
    CONSTRAINT chk_notifications_type CHECK (type IN ('inquiry_received', 'message_received', 'listing_approved', 'listing_rejected', 'listing_suspended', 'report_update', 'system')),
    CONSTRAINT chk_notifications_entity_type CHECK (entity_type IS NULL OR entity_type IN ('property', 'room_option', 'inquiry', 'conversation', 'verification_record', 'report'))
);

COMMIT;

