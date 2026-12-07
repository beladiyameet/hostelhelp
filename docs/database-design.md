# HostelHelp — Database Design Specification (Phase 3.1 — Final)

This document defines the planned **Supabase PostgreSQL** database schema for **HostelHelp**, designed for student and working-professional accommodation discovery in Surat and expansion across Gujarat.

> **Scope Note:** Planning and architecture specification only. No SQL migrations, database connections, or frontend modifications have been applied.

---

## 1. Schema Conventions

- **Primary Keys**: `uuid` generated via `gen_random_uuid()` (except `profiles.id` and `public_profiles.id`, which match `auth.users(id)` at creation).
- **Timestamps**: `timestamptz` defaulting to `now()` in UTC; mutable tables maintain `updated_at` via a shared `set_updated_at()` trigger.
- **Currency**: Monetary fields (`monthly_rent_inr`, `security_deposit_inr`) are whole-number `integer` values in Indian Rupees (INR).
- **Controlled Vocabularies**: Implemented with `text` + `CHECK` constraints instead of PostgreSQL `ENUM` types so adding options later avoids `ALTER TYPE` migration locks.
- **Single Source of Truth**:
  - `properties` stores building/listing-level attributes (location, coordinates, policy, moderation status, overall availability, archival timestamp).
  - `room_options` is the **sole authoritative source** for room sharing types, sharing capacity, monthly rent, security deposit, and bed availability—avoiding duplicated or contradictory rent columns on `properties`.
  - `profiles` stores private user data (`email`, `phone`, `full_name`, `role`), while `public_profiles` stores only non-sensitive public/counterparty display fields (`host_display_name`, `display_name`, `user_type`, `avatar_url`, `is_verified_owner`).

---

## 2. Table Definitions (16 Tables)

### 2.1 `profiles` *(Private User Record)*
Linked `1:1` with Supabase `auth.users` at signup. Direct table reads are restricted strictly to the owning user (`id = auth.uid()`) and verified admins (`public.is_admin()`). No public visitor or conversation counterparty can query `profiles`.

| Column | Type | Nullable | Default | Constraints | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | `NOT NULL` | — | `PRIMARY KEY`, `FK -> auth.users(id) ON DELETE CASCADE` | Matches Supabase Auth UUID. `auth.users` is disabled/anonymized rather than hard-deleted while retained historical records reference `profiles`. |
| `full_name` | `text` | `NOT NULL` | — | `CHECK (char_length(trim(full_name)) >= 2)` | Private account/legal name (scrubbed on account deletion). |
| `email` | `text` | `NOT NULL` | — | `UNIQUE` | Mirrored from `auth.users`; private by default, non-editable by client. |
| `phone` | `text` | `NULL` | `NULL` | `CHECK (phone IS NULL OR phone ~ '^\+?[0-9]{10,15}$')` | Private phone number; never shared automatically with owners or public visitors. |
| `role` | `text` | `NOT NULL` | `'seeker'` | `CHECK (role IN ('seeker', 'owner', 'admin'))` | Authorization role (one role per account for MVP); locked against self-escalation. |
| `user_type` | `text` | `NULL` | `NULL` | `CHECK (user_type IS NULL OR user_type IN ('student', 'working_professional'))` | Required when `role = 'seeker'`. |
| `city_id` | `uuid` | `NULL` | `NULL` | `FK -> cities(id) ON DELETE SET NULL` | Preferred/home city. |
| `college_id` | `uuid` | `NULL` | `NULL` | `FK -> colleges(id) ON DELETE SET NULL` | Optional linked college for student seekers; must belong to `city_id`. |
| `organization_name` | `text` | `NULL` | `NULL` | — | Private workplace or unlisted college name. |
| `is_verified_owner` | `boolean` | `NOT NULL` | `false` | — | Admin-managed owner verification flag; synced to `public_profiles`. |
| `is_active` | `boolean` | `NOT NULL` | `true` | — | Admin-managed account status flag. |
| `deleted_at` | `timestamptz` | `NULL` | `NULL` | — | Timestamp when account was anonymized/retired under retention policy. |
| `created_at` | `timestamptz` | `NOT NULL` | `now()` | — | Account creation timestamp. |
| `updated_at` | `timestamptz` | `NOT NULL` | `now()` | — | Last update timestamp. |

- **Table-Level Constraints**:
  - `CONSTRAINT chk_seeker_requires_user_type CHECK (role <> 'seeker' OR user_type IS NOT NULL)`
  - `CONSTRAINT chk_profiles_college_requires_city CHECK (college_id IS NULL OR city_id IS NOT NULL)` *(prevents `MATCH SIMPLE` from bypassing same-city check when `city_id` is null)*
  - `CONSTRAINT fk_profiles_college_same_city FOREIGN KEY (city_id, college_id) REFERENCES colleges(city_id, id) ON DELETE SET NULL (college_id)` *(PostgreSQL 15+ column-scoped `SET NULL` clears only `college_id` if a college is removed, keeping `city_id` intact)*
- **Indexes**:
  - `idx_profiles_role` on `(role)`
  - `idx_profiles_city_id` on `(city_id)` `WHERE city_id IS NOT NULL`
  - `idx_profiles_city_college` on `(city_id, college_id)` `WHERE college_id IS NOT NULL`

---

### 2.2 `public_profiles` *(Non-PII Public & Counterparty Profile)*
Separate `1:1` profile table linked to `profiles(id)` containing **only** safe display fields. Separating this table prevents PostgreSQL RLS row-vs-column leakage so `email`, `phone`, and private `full_name` on `profiles` can never be exposed by PostgREST queries.

| Column | Type | Nullable | Default | Constraints | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | `NOT NULL` | — | `PRIMARY KEY`, `FK -> profiles(id) ON DELETE CASCADE` | Matches `profiles.id`. |
| `display_name` | `text` | `NOT NULL` | — | `CHECK (char_length(trim(display_name)) >= 2)` | Safe display alias shown to active conversation counterparties. |
| `host_display_name` | `text` | `NULL` | `NULL` | — | Public host alias or business/PG name displayed on approved property pages. |
| `avatar_url` | `text` | `NULL` | `NULL` | — | Optional avatar path in `avatars` bucket. |
| `user_type` | `text` | `NULL` | `NULL` | `CHECK (user_type IS NULL OR user_type IN ('student', 'working_professional'))` | Synced from `profiles.user_type` without exposing PII. |
| `is_verified_owner` | `boolean` | `NOT NULL` | `false` | — | Trigger-synced from `profiles.is_verified_owner`; cannot be edited by owners. |
| `created_at` | `timestamptz` | `NOT NULL` | `now()` | — | Creation timestamp. |
| `updated_at` | `timestamptz` | `NOT NULL` | `now()` | — | Update timestamp. |

- **Sync & Protection**:
  - Created automatically alongside `profiles` on user signup.
  - A `BEFORE UPDATE` trigger blocks non-admin clients from altering `is_verified_owner`, `user_type`, or `id`.
  - When an owner submits a property (`draft -> pending`), validation requires `host_display_name` on `public_profiles` to be non-empty (`>= 2` chars).

---

### 2.3 `cities`
Master catalog of supported cities, launching in Surat and expanding across Gujarat.

| Column | Type | Nullable | Default | Constraints | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | `NOT NULL` | `gen_random_uuid()` | `PRIMARY KEY` | City identifier. |
| `name` | `text` | `NOT NULL` | — | `UNIQUE (name, state)` | City display name. |
| `slug` | `text` | `NOT NULL` | — | `UNIQUE` | URL-safe slug (`surat`, `ahmedabad`, etc.). |
| `state` | `text` | `NOT NULL` | `'Gujarat'` | — | Indian state name. |
| `tagline` | `text` | `NULL` | `NULL` | — | Editorial tagline for city cards. |
| `is_launch_city` | `boolean` | `NOT NULL` | `false` | — | Marks initial Surat launch focus. |
| `is_active` | `boolean` | `NOT NULL` | `true` | — | Controls public search visibility. |
| `display_order` | `integer` | `NOT NULL` | `0` | `CHECK (display_order >= 0)` | UI ordering. |
| `created_at` | `timestamptz` | `NOT NULL` | `now()` | — | Creation timestamp. |
| `updated_at` | `timestamptz` | `NOT NULL` | `now()` | — | Update timestamp. |

- **Indexes**:
  - `idx_cities_active_order` on `(is_active, display_order, name)`

---

### 2.4 `colleges`
Universities and educational campuses linked to cities for campus-oriented discovery.

| Column | Type | Nullable | Default | Constraints | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | `NOT NULL` | `gen_random_uuid()` | `PRIMARY KEY` | College identifier. |
| `city_id` | `uuid` | `NOT NULL` | — | `FK -> cities(id) ON DELETE RESTRICT` | Parent city. |
| `name` | `text` | `NOT NULL` | — | `UNIQUE (city_id, name)` | Full institution name. |
| `short_name` | `text` | `NULL` | `NULL` | — | Abbreviation (`SVNIT`, `MSU`, etc.). |
| `slug` | `text` | `NOT NULL` | — | `UNIQUE` | URL-safe slug. |
| `locality` | `text` | `NOT NULL` | — | — | Campus neighborhood. |
| `latitude` | `numeric(9,6)` | `NULL` | `NULL` | `CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90)` | Campus latitude. |
| `longitude` | `numeric(9,6)` | `NULL` | `NULL` | `CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180)` | Campus longitude. |
| `is_active` | `boolean` | `NOT NULL` | `true` | — | Controls public visibility. |
| `created_at` | `timestamptz` | `NOT NULL` | `now()` | — | Creation timestamp. |
| `updated_at` | `timestamptz` | `NOT NULL` | `now()` | — | Update timestamp. |

- **Table-Level Constraints**:
  - `CONSTRAINT uq_colleges_city_id_pair UNIQUE (city_id, id)` *(target for same-city composite FKs on `properties` and `profiles`)*
  - `CONSTRAINT chk_colleges_lat_lng_pair CHECK ((latitude IS NULL) = (longitude IS NULL))`
- **Indexes**:
  - `idx_colleges_city_active` on `(city_id, is_active, name)`

---

### 2.5 `properties`
Building/property-level listing records. Rent, deposit, sharing type, and bed counts live exclusively in `room_options`.

| Column | Type | Nullable | Default | Constraints | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | `NOT NULL` | `gen_random_uuid()` | `PRIMARY KEY` | Property identifier. |
| `owner_id` | `uuid` | `NOT NULL` | — | `FK -> profiles(id) ON DELETE RESTRICT` | Listing owner profile ID. |
| `city_id` | `uuid` | `NOT NULL` | — | `FK -> cities(id) ON DELETE RESTRICT` | City ID. |
| `nearby_college_id` | `uuid` | `NULL` | `NULL` | `FK -> colleges(id) ON DELETE SET NULL` | Optional nearby college ID; must belong to `city_id`. |
| `title` | `text` | `NOT NULL` | — | `CHECK (char_length(trim(title)) >= 5)` | Property title. |
| `slug` | `text` | `NOT NULL` | — | `UNIQUE` | SEO-friendly listing slug. |
| `description` | `text` | `NOT NULL` | — | `CHECK (char_length(trim(description)) >= 20)` | Property overview, house rules, and neighborhood notes. |
| `property_type` | `text` | `NOT NULL` | — | `CHECK (property_type IN ('hostel', 'pg', 'private_room', 'shared_room'))` | Accommodation category. |
| `gender_policy` | `text` | `NOT NULL` | — | `CHECK (gender_policy IN ('boys', 'girls', 'co_ed'))` | Resident gender policy. |
| `locality` | `text` | `NOT NULL` | — | — | Neighborhood (e.g., `Vesu`, `Piplod`). |
| `address_line` | `text` | `NOT NULL` | — | — | Street/building address. |
| `postal_code` | `text` | `NULL` | `NULL` | `CHECK (postal_code IS NULL OR postal_code ~ '^[0-9]{6}$')` | 6-digit Indian PIN code. |
| `nearby_landmark` | `text` | `NULL` | `NULL` | — | Nearby transit stop or campus gate. |
| `latitude` | `numeric(9,6)` | `NULL` | `NULL` | `CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90)` | Optional geographic latitude (future map/distance search). |
| `longitude` | `numeric(9,6)` | `NULL` | `NULL` | `CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180)` | Optional geographic longitude (future map/distance search). |
| `is_available` | `boolean` | `NOT NULL` | `true` | — | Overall listing availability switch controlled by owner. |
| `status` | `text` | `NOT NULL` | `'draft'` | `CHECK (status IN ('draft', 'pending', 'approved', 'rejected', 'suspended'))` | Moderation lifecycle state. |
| `is_verified` | `boolean` | `NOT NULL` | `false` | — | Admin-managed verification flag. |
| `published_at` | `timestamptz` | `NULL` | `NULL` | — | Timestamp when first approved. |
| `archived_at` | `timestamptz` | `NULL` | `NULL` | — | Soft-archival timestamp. Archived listings never appear in public search. |
| `created_at` | `timestamptz` | `NOT NULL` | `now()` | — | Creation timestamp. |
| `updated_at` | `timestamptz` | `NOT NULL` | `now()` | — | Last update timestamp. |

- **Table-Level Constraints**:
  - `CONSTRAINT fk_properties_college_same_city FOREIGN KEY (city_id, nearby_college_id) REFERENCES colleges(city_id, id) ON DELETE SET NULL (nearby_college_id)` *(ensures `nearby_college_id`, when populated, belongs to `properties.city_id`; clearing the college only sets `nearby_college_id = NULL`)*
  - `CONSTRAINT chk_properties_lat_lng_pair CHECK ((latitude IS NULL) = (longitude IS NULL))`
  - `CONSTRAINT chk_properties_archived_not_available CHECK (archived_at IS NULL OR is_available = false)`
- **Unified Public Visibility & Inquiry Eligibility Rule**:
  Public search queries, the `public_property_listings` view (`WITH (security_invoker = true)`), public `SELECT` RLS (via non-recursive helper `public.property_has_available_room(id)`), and `inquiries` validation all enforce the exact same criteria:
  1. `properties.status = 'approved'`
  2. `properties.is_available = true`
  3. `properties.archived_at IS NULL`
  4. `EXISTS (SELECT 1 FROM public.room_options ro WHERE ro.property_id = properties.id AND ro.is_available = true AND ro.available_beds > 0 AND ro.archived_at IS NULL)`
- **Archival & Deletion Integrity**:
  - `inquiries.property_id`, `conversations.property_id`, `verification_records.property_id`, and `reports.property_id` all use `ON DELETE RESTRICT`, backed by a `BEFORE DELETE` trigger guard on `properties`.
  - Only unsubmitted `'draft'` properties with zero historical records may be deleted; properties with inquiries, conversations, verification records, or reports must be archived (`archived_at = now()`, `is_available = false`).
- **Indexes**:
  - `idx_properties_public_search` on `(city_id, property_type, gender_policy)` `WHERE status = 'approved' AND is_available = true AND archived_at IS NULL`
  - `idx_properties_owner_active` on `(owner_id, status, updated_at DESC)` `WHERE archived_at IS NULL`
  - `idx_properties_city_college` on `(city_id, nearby_college_id)` `WHERE nearby_college_id IS NOT NULL AND archived_at IS NULL`
  - `idx_properties_moderation_queue` on `(status, created_at ASC)` `WHERE archived_at IS NULL`
  - `idx_properties_geo` on `(latitude, longitude)` `WHERE latitude IS NOT NULL AND longitude IS NOT NULL AND archived_at IS NULL`

---

### 2.6 `room_options`
Rentable room configurations belonging to exactly one property (e.g., 2-sharing, 3-sharing, 4-sharing, single room, private studio).

| Column | Type | Nullable | Default | Constraints | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | `NOT NULL` | `gen_random_uuid()` | `PRIMARY KEY` | Room option identifier. |
| `property_id` | `uuid` | `NOT NULL` | — | `FK -> properties(id) ON DELETE CASCADE` | Owning property. |
| `label` | `text` | `NOT NULL` | — | `CHECK (char_length(trim(label)) >= 2)` | Display tier name (e.g., `2-Sharing AC`, `4-Sharing Standard`). |
| `room_type` | `text` | `NOT NULL` | — | `CHECK (room_type IN ('single', 'twin_sharing', 'triple_sharing', 'quad_sharing', 'dormitory', 'private_studio'))` | Standardized room classification. |
| `sharing_capacity` | `integer` | `NOT NULL` | — | `CHECK (sharing_capacity BETWEEN 1 AND 12)` | Occupants/beds per room. |
| `is_ac` | `boolean` | `NOT NULL` | `false` | — | Air conditioning indicator. |
| `has_attached_bath` | `boolean` | `NOT NULL` | `false` | — | Attached bathroom indicator. |
| `monthly_rent_inr` | `integer` | `NOT NULL` | — | `CHECK (monthly_rent_inr > 0)` | Authoritative monthly rent in INR. |
| `security_deposit_inr` | `integer` | `NOT NULL` | `0` | `CHECK (security_deposit_inr >= 0)` | Authoritative security deposit in INR. |
| `total_beds` | `integer` | `NOT NULL` | `1` | `CHECK (total_beds >= 1)` | Total beds/units of this option. |
| `available_beds` | `integer` | `NOT NULL` | `1` | `CHECK (available_beds >= 0 AND available_beds <= total_beds)` | Currently available beds/units. |
| `is_available` | `boolean` | `NOT NULL` | `true` | — | Room-option availability status. |
| `sort_order` | `integer` | `NOT NULL` | `0` | `CHECK (sort_order >= 0)` | Display order within the property. |
| `archived_at` | `timestamptz` | `NULL` | `NULL` | — | Soft-archival timestamp preserving historical inquiry references. |
| `created_at` | `timestamptz` | `NOT NULL` | `now()` | — | Creation timestamp. |
| `updated_at` | `timestamptz` | `NOT NULL` | `now()` | — | Update timestamp. |

- **Table-Level Constraints**:
  - `CONSTRAINT uq_room_options_property_id_pair UNIQUE (property_id, id)` *(referenced by `inquiries` composite FK)*
  - `CONSTRAINT chk_room_options_beds_availability CHECK (is_available = false OR available_beds > 0)`
  - `CONSTRAINT chk_room_options_archived_not_available CHECK (archived_at IS NULL OR is_available = false)`
- **Room Option Archival & Deletion Strategy**:
  - `inquiries.room_option_id` and composite `(property_id, room_option_id)` use **`ON DELETE RESTRICT`** (not `SET NULL`) so a room configuration referenced by historical inquiries cannot be hard-deleted.
  - Owners retire old tiers by setting `archived_at = now()` and `is_available = false`, preserving historical labels, rent, deposit, and configuration for past inquiries. Only unreferenced `room_options` (zero linked inquiries) may be hard-deleted.
- **Indexes**:
  - `idx_room_options_property_active` on `(property_id, sort_order ASC, monthly_rent_inr ASC)` `WHERE archived_at IS NULL`
  - `idx_room_options_public_filter` on `(room_type, monthly_rent_inr)` `WHERE is_available = true AND available_beds > 0 AND archived_at IS NULL`

---

### 2.7 `property_images`
Ordered photo metadata linked to private Supabase Storage paths.

| Column | Type | Nullable | Default | Constraints | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | `NOT NULL` | `gen_random_uuid()` | `PRIMARY KEY` | Image identifier. |
| `property_id` | `uuid` | `NOT NULL` | — | `FK -> properties(id) ON DELETE CASCADE` | Parent property. |
| `storage_path` | `text` | `NOT NULL` | — | `UNIQUE` | Object key inside private `property-images` bucket (`{owner_id}/{property_id}/{image_id}.{ext}`). |
| `caption` | `text` | `NULL` | `NULL` | — | Optional image caption. |
| `alt_text` | `text` | `NULL` | `NULL` | — | Accessibility alt text. |
| `is_cover` | `boolean` | `NOT NULL` | `false` | — | Cover photo flag. |
| `sort_order` | `integer` | `NOT NULL` | `0` | `CHECK (sort_order >= 0)` | Gallery display order. |
| `created_at` | `timestamptz` | `NOT NULL` | `now()` | — | Upload timestamp. |

- **Cover Image Semantics**:
  - `uq_property_images_cover` (`UNIQUE (property_id) WHERE is_cover = true`) enforces **at most one** cover image (`0` or `1`).
  - Submission validation (`draft -> pending`) requires `>= 1` `property_images` row and `>= 1` active `room_options` row; display queries fall back to `ORDER BY is_cover DESC, sort_order ASC, created_at ASC LIMIT 1`.
- **Indexes**:
  - `idx_property_images_property_order` on `(property_id, sort_order ASC)`

---

### 2.8 `amenities`
Master catalog of property facilities (Wi-Fi, Study Desk, RO Water, Laundry, Mess/Meals, Power Backup, CCTV, etc.).

| Column | Type | Nullable | Default | Constraints | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | `NOT NULL` | `gen_random_uuid()` | `PRIMARY KEY` | Amenity identifier. |
| `name` | `text` | `NOT NULL` | — | `UNIQUE` | Display label. |
| `slug` | `text` | `NOT NULL` | — | `UNIQUE` | URL/filter identifier. |
| `category` | `text` | `NOT NULL` | `'general'` | `CHECK (category IN ('room', 'food', 'study', 'safety', 'utility', 'general'))` | UI filter group. |
| `icon_name` | `text` | `NULL` | `NULL` | — | Frontend icon key. |
| `is_active` | `boolean` | `NOT NULL` | `true` | — | Availability in owner picker. |
| `created_at` | `timestamptz` | `NOT NULL` | `now()` | — | Creation timestamp. |

---

### 2.9 `property_amenities`
Join table resolving the many-to-many relationship between `properties` and `amenities`.

| Column | Type | Nullable | Default | Constraints | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `property_id` | `uuid` | `NOT NULL` | — | `PRIMARY KEY (property_id, amenity_id)`, `FK -> properties(id) ON DELETE CASCADE` | Property ID. |
| `amenity_id` | `uuid` | `NOT NULL` | — | `PRIMARY KEY (property_id, amenity_id)`, `FK -> amenities(id) ON DELETE RESTRICT` | Amenity ID. |
| `notes` | `text` | `NULL` | `NULL` | — | Optional clarification. |
| `created_at` | `timestamptz` | `NOT NULL` | `now()` | — | Link timestamp. |

- **Indexes**:
  - `idx_property_amenities_amenity` on `(amenity_id, property_id)`

---

### 2.10 `favourites`
Seekers' saved properties for side-by-side comparison.

| Column | Type | Nullable | Default | Constraints | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | `NOT NULL` | `gen_random_uuid()` | `PRIMARY KEY` | Favourite ID. |
| `seeker_id` | `uuid` | `NOT NULL` | — | `FK -> profiles(id) ON DELETE CASCADE`, `UNIQUE (seeker_id, property_id)` | Seeker profile ID. |
| `property_id` | `uuid` | `NOT NULL` | — | `FK -> properties(id) ON DELETE CASCADE`, `UNIQUE (seeker_id, property_id)` | Saved property ID. |
| `created_at` | `timestamptz` | `NOT NULL` | `now()` | — | Save timestamp. |

- **Indexes**:
  - `idx_favourites_seeker_created` on `(seeker_id, created_at DESC)`

---

### 2.11 `inquiries`
Structured inquiries connecting a seeker and property owner, optionally referencing a selected `room_option_id`.

| Column | Type | Nullable | Default | Constraints | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | `NOT NULL` | `gen_random_uuid()` | `PRIMARY KEY` | Inquiry ID. |
| `property_id` | `uuid` | `NOT NULL` | — | `FK -> properties(id) ON DELETE RESTRICT` | Target property (protected from hard deletion). |
| `room_option_id` | `uuid` | `NULL` | `NULL` | `FK -> room_options(id) ON DELETE RESTRICT` | Optional selected room option; preserved via `room_options.archived_at`. |
| `seeker_id` | `uuid` | `NOT NULL` | — | `FK -> profiles(id) ON DELETE RESTRICT` | Submitting seeker (anonymized on account deletion rather than cascading message loss). |
| `owner_id` | `uuid` | `NOT NULL` | — | `FK -> profiles(id) ON DELETE RESTRICT` | Property owner at inquiry creation (trigger-set from `properties.owner_id`). |
| `preferred_move_in_date` | `date` | `NULL` | `NULL` | — | Desired move-in date. |
| `occupant_count` | `integer` | `NOT NULL` | `1` | `CHECK (occupant_count BETWEEN 1 AND 12)` | Number of beds/occupants requested by the seeker. |
| `initial_message` | `text` | `NOT NULL` | — | `CHECK (char_length(trim(initial_message)) >= 10)` | Opening inquiry text. |
| `status` | `text` | `NOT NULL` | `'open'` | `CHECK (status IN ('open', 'responded', 'visit_scheduled', 'closed', 'withdrawn'))` | Inquiry state. |
| `created_at` | `timestamptz` | `NOT NULL` | `now()` | — | Submission timestamp. |
| `updated_at` | `timestamptz` | `NOT NULL` | `now()` | — | Last update timestamp. |

- **Table-Level Constraints & Triggers**:
  - `CONSTRAINT chk_inquiry_distinct_parties CHECK (seeker_id <> owner_id)`
  - `CONSTRAINT fk_inquiry_room_matches_property FOREIGN KEY (property_id, room_option_id) REFERENCES room_options(property_id, id) ON DELETE RESTRICT`
  - `CONSTRAINT uq_inquiries_thread_identity UNIQUE (id, property_id, seeker_id, owner_id)`
  - `BEFORE INSERT` trigger (`SECURITY DEFINER`, `SET search_path = ''`, fully schema-qualified):
    1. Reads `public.properties` (`owner_id`, `status`, `is_available`, `archived_at`); rejects unless `status = 'approved' AND is_available = true AND archived_at IS NULL`.
    2. Overwrites `NEW.owner_id = prop.owner_id` and rejects `NEW.seeker_id = prop.owner_id`.
    3. If `NEW.room_option_id IS NOT NULL`, verifies the referenced `public.room_options` row has `is_available = true`, `archived_at IS NULL`, `available_beds >= NEW.occupant_count`, and `sharing_capacity >= NEW.occupant_count`.
    4. If `NEW.room_option_id IS NULL`, verifies `EXISTS` at least one `public.room_options` row for `NEW.property_id` satisfying `is_available = true`, `archived_at IS NULL`, `available_beds >= NEW.occupant_count`, and `sharing_capacity >= NEW.occupant_count` (preserving `available_beds > 0` since `occupant_count >= 1`).
  - `AFTER INSERT` trigger (`SECURITY DEFINER`, `SET search_path = ''`): Atomically creates the linked `public.conversations` row.
  - Client `DELETE` is prohibited by RLS (`inquiries` use `status = 'withdrawn'` or `'closed'`).
- **Unique Partial Index**:
  - `uq_inquiries_active_pair` on `(seeker_id, property_id)` `WHERE status IN ('open', 'responded', 'visit_scheduled')` *(allows a seeker to submit a fresh inquiry once a prior inquiry is `'closed'` or `'withdrawn'`, including after an ownership transfer)*
- **Indexes**:
  - `idx_inquiries_seeker` on `(seeker_id, created_at DESC)`
  - `idx_inquiries_owner` on `(owner_id, status, created_at DESC)`
  - `idx_inquiries_property` on `(property_id, created_at DESC)`
  - `idx_inquiries_room_option` on `(room_option_id)` `WHERE room_option_id IS NOT NULL`

---

### 2.12 `conversations`
One-to-one thread linked to an inquiry. Created solely by `AFTER INSERT ON inquiries` trigger; clients cannot `INSERT`, `UPDATE`, or `DELETE` rows directly.

| Column | Type | Nullable | Default | Constraints | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | `NOT NULL` | `gen_random_uuid()` | `PRIMARY KEY` | Conversation ID. |
| `inquiry_id` | `uuid` | `NOT NULL` | — | `UNIQUE`, `FK -> inquiries(id) ON DELETE RESTRICT` | Linked inquiry (retained for audit/history). |
| `property_id` | `uuid` | `NOT NULL` | — | `FK -> properties(id) ON DELETE RESTRICT` | Subject property. |
| `seeker_id` | `uuid` | `NOT NULL` | — | `FK -> profiles(id) ON DELETE RESTRICT` | Seeker participant. |
| `owner_id` | `uuid` | `NOT NULL` | — | `FK -> profiles(id) ON DELETE RESTRICT` | Owner participant at inquiry time. |
| `last_message_at` | `timestamptz` | `NOT NULL` | `now()` | — | Trigger-maintained timestamp for inbox sorting. |
| `seeker_unread_count` | `integer` | `NOT NULL` | `0` | `CHECK (seeker_unread_count >= 0)` | Trigger/RPC-maintained unread count for seeker. |
| `owner_unread_count` | `integer` | `NOT NULL` | `0` | `CHECK (owner_unread_count >= 0)` | Trigger/RPC-maintained unread count for owner. |
| `created_at` | `timestamptz` | `NOT NULL` | `now()` | — | Creation timestamp. |

- **Table-Level Constraints**:
  - `CONSTRAINT chk_conversation_distinct_parties CHECK (seeker_id <> owner_id)`
  - `CONSTRAINT fk_conversation_matches_inquiry FOREIGN KEY (inquiry_id, property_id, seeker_id, owner_id) REFERENCES inquiries(id, property_id, seeker_id, owner_id) ON DELETE RESTRICT`
- **Indexes**:
  - `idx_conversations_seeker_inbox` on `(seeker_id, last_message_at DESC)`
  - `idx_conversations_owner_inbox` on `(owner_id, last_message_at DESC)`

---

### 2.13 `messages`
Immutable chat messages exchanged inside a `conversation`. Client `UPDATE` and `DELETE` are disabled.

| Column | Type | Nullable | Default | Constraints | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | `NOT NULL` | `gen_random_uuid()` | `PRIMARY KEY` | Message ID. |
| `conversation_id` | `uuid` | `NOT NULL` | — | `FK -> conversations(id) ON DELETE RESTRICT` | Parent conversation (preserved under normal operations). |
| `sender_id` | `uuid` | `NOT NULL` | — | `FK -> profiles(id) ON DELETE RESTRICT` | Must equal `auth.uid()` and be a participant of `conversation_id`. |
| `body` | `text` | `NOT NULL` | — | `CHECK (char_length(trim(body)) BETWEEN 1 AND 2000)` | Message text. |
| `is_read` | `boolean` | `NOT NULL` | `false` | — | Updated strictly via `mark_conversation_messages_read` RPC. |
| `read_at` | `timestamptz` | `NULL` | `NULL` | — | Timestamp marked read. |
| `created_at` | `timestamptz` | `NOT NULL` | `now()` | — | Send timestamp. |

- **Indexes**:
  - `idx_messages_conversation_time` on `(conversation_id, created_at ASC)`

---

### 2.14 `verification_records`
Admin-managed verification audit trail and structured review checklist. Evidence files live strictly in private Supabase Storage (`verification-evidence`).

| Column | Type | Nullable | Default | Constraints | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | `NOT NULL` | `gen_random_uuid()` | `PRIMARY KEY` | Verification record ID. |
| `property_id` | `uuid` | `NOT NULL` | — | `FK -> properties(id) ON DELETE RESTRICT` | Reviewed property (preserved for audit). |
| `submitted_by` | `uuid` | `NOT NULL` | — | `FK -> profiles(id) ON DELETE RESTRICT` | Submitting owner. |
| `reviewed_by` | `uuid` | `NULL` | `NULL` | `FK -> profiles(id) ON DELETE SET NULL` | Reviewing admin. |
| `decision` | `text` | `NOT NULL` | `'pending'` | `CHECK (decision IN ('pending', 'approved', 'rejected', 'changes_requested', 'suspended'))` | Review outcome. |
| `checklist` | `jsonb` | `NOT NULL` | `'{"property_identity":"pending","owner_identity":"pending","address":"pending","photos":"pending","safety_review":"pending"}'::jsonb` | — | Flexible admin checklist with initial keys for property identity, owner identity, address, photos, and safety review. |
| `evidence_notes` | `text` | `NULL` | `NULL` | — | Owner remarks. |
| `evidence_storage_paths` | `text[]` | `NOT NULL` | `'{}'` | — | Private paths inside `verification-evidence` bucket. |
| `review_notes` | `text` | `NULL` | `NULL` | — | Admin review notes / feedback. |
| `reviewed_at` | `timestamptz` | `NULL` | `NULL` | — | Review timestamp. |
| `created_at` | `timestamptz` | `NOT NULL` | `now()` | — | Submission timestamp. |

- **Indexes**:
  - `idx_verification_property_history` on `(property_id, created_at DESC)`
  - `idx_verification_queue` on `(decision, created_at ASC)`

---

### 2.15 `reports`
User-submitted reports on suspicious or inaccurate listings.

| Column | Type | Nullable | Default | Constraints | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | `NOT NULL` | `gen_random_uuid()` | `PRIMARY KEY` | Report ID. |
| `property_id` | `uuid` | `NOT NULL` | — | `FK -> properties(id) ON DELETE RESTRICT` | Reported property (preserved for audit). |
| `reporter_id` | `uuid` | `NULL` | `NULL` | `FK -> profiles(id) ON DELETE SET NULL` | Reporting user; required on submission (`reporter_id = auth.uid()`) via RLS, set to `NULL` if reporter account is anonymized/purged. |
| `reason` | `text` | `NOT NULL` | — | `CHECK (reason IN ('fake_listing', 'wrong_pricing', 'already_occupied', 'inappropriate_content', 'safety_concern', 'other'))` | Report category. |
| `details` | `text` | `NULL` | `NULL` | — | Optional reporter details. |
| `status` | `text` | `NOT NULL` | `'open'` | `CHECK (status IN ('open', 'under_review', 'resolved', 'dismissed'))` | Moderation status. |
| `reviewed_by` | `uuid` | `NULL` | `NULL` | `FK -> profiles(id) ON DELETE SET NULL` | Reviewing admin. |
| `resolution_notes` | `text` | `NULL` | `NULL` | — | Admin resolution summary. |
| `created_at` | `timestamptz` | `NOT NULL` | `now()` | — | Creation timestamp. |
| `updated_at` | `timestamptz` | `NOT NULL` | `now()` | — | Update timestamp. |

- **Note on `reporter_id`**: `reporter_id` is nullable (`uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL`) so moderation audit logs survive account retirement without retaining reporter PII, while `INSERT` RLS requires `reporter_id = auth.uid()`.
- **Unique Partial Index**:
  - `uq_reports_open_user_property` on `(reporter_id, property_id)` `WHERE reporter_id IS NOT NULL AND status IN ('open', 'under_review')`
- **Indexes**:
  - `idx_reports_status_created` on `(status, created_at DESC)`
  - `idx_reports_property` on `(property_id)`

---

### 2.16 `notifications`
In-app notification feed for seekers, owners, and admins.

| Column | Type | Nullable | Default | Constraints | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | `NOT NULL` | `gen_random_uuid()` | `PRIMARY KEY` | Notification ID. |
| `user_id` | `uuid` | `NOT NULL` | — | `FK -> profiles(id) ON DELETE CASCADE` | Recipient profile. |
| `type` | `text` | `NOT NULL` | — | `CHECK (type IN ('inquiry_received', 'message_received', 'listing_approved', 'listing_rejected', 'listing_suspended', 'report_update', 'system'))` | Notification category. |
| `title` | `text` | `NOT NULL` | — | — | Short heading. |
| `body` | `text` | `NOT NULL` | — | — | Summary text. |
| `entity_type` | `text` | `NULL` | `NULL` | `CHECK (entity_type IS NULL OR entity_type IN ('property', 'room_option', 'inquiry', 'conversation', 'verification_record', 'report'))` | Target resource type. |
| `entity_id` | `uuid` | `NULL` | `NULL` | — | Target resource UUID. |
| `is_read` | `boolean` | `NOT NULL` | `false` | — | Read status flag. |
| `read_at` | `timestamptz` | `NULL` | `NULL` | — | Read timestamp. |
| `created_at` | `timestamptz` | `NOT NULL` | `now()` | — | Creation timestamp. |

- **Indexes**:
  - `idx_notifications_user_unread` on `(user_id, is_read, created_at DESC)`

---

## 3. Summary of Key Relationships

| Relationship | Cardinality | Implementation & Deletion Policy |
| :--- | :--- | :--- |
| `auth.users` ↔ `profiles` | `1 : 1` | `profiles.id` matches `auth.users(id)`; on retirement, `auth.users` is disabled and PII scrubbed rather than hard-deleting while historical records reference `profiles`. |
| `profiles` ↔ `public_profiles` | `1 : 1` | `public_profiles.id` -> `profiles(id)` (`ON DELETE CASCADE`); stores only non-PII display data. |
| `cities` → `colleges` | `1 : N` | `colleges.city_id` -> `cities(id)` (`ON DELETE RESTRICT`). |
| `cities` → `properties` | `1 : N` | `properties.city_id` -> `cities(id)` (`ON DELETE RESTRICT`). |
| `colleges` → `properties` | `1 : N` (optional) | Composite FK `(city_id, nearby_college_id)` -> `colleges(city_id, id)` (`ON DELETE SET NULL (nearby_college_id)`). |
| `colleges` → `profiles` | `1 : N` (optional) | Composite FK `(city_id, college_id)` -> `colleges(city_id, id)` (`ON DELETE SET NULL (college_id)`). |
| `profiles` (Owner) → `properties` | `1 : N` | `properties.owner_id` -> `profiles(id)` (`ON DELETE RESTRICT`). |
| `properties` → `room_options` | `1 : N` | `room_options.property_id` -> `properties(id)` (`ON DELETE CASCADE` only for unreferenced drafts). |
| `properties` → `property_images` | `1 : N` | `property_images.property_id` -> `properties(id)` (`ON DELETE CASCADE`). |
| `properties` ↔ `amenities` | `M : N` | Resolved via `property_amenities(property_id, amenity_id)`. |
| `profiles` (Seeker) ↔ `properties` (Favourites) | `M : N` | Resolved via `favourites(seeker_id, property_id)` (`ON DELETE CASCADE`). |
| `properties` & `room_options` → `inquiries` | `1 : N` | `inquiries.property_id` (`ON DELETE RESTRICT`) and optional `inquiries.room_option_id` via composite FK `(property_id, room_option_id)` (`ON DELETE RESTRICT`). |
| `inquiries` ↔ `conversations` | `1 : 1` | Composite FK `(inquiry_id, property_id, seeker_id, owner_id)` -> `inquiries` (`ON DELETE RESTRICT`). |
| `conversations` → `messages` | `1 : N` | `messages.conversation_id` -> `conversations(id)` (`ON DELETE RESTRICT`). |
| `properties` & `profiles` (Admin) → `verification_records` | `N : 1` | Audit log referencing `property_id` (`RESTRICT`), `submitted_by` (`RESTRICT`), `reviewed_by` (`SET NULL`). |
| `properties` & `profiles` → `reports` | `N : 1` | `property_id` (`RESTRICT`), `reporter_id` (`SET NULL` on anonymization), `reviewed_by` (`SET NULL`). |
| `profiles` → `notifications` | `1 : N` | `notifications.user_id` -> `profiles(id)` (`ON DELETE CASCADE`). |
