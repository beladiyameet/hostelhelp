# HostelHelp — Phase 3.2C Security Audit & Implementation Plan

> **Audit Scope & Status:** Audit-only deliverable prepared before creating any Phase 3.2C SQL migration.
> Zero workspace SQL migrations, triggers, functions, RLS policies, Storage policies, or frontend files were modified.
> **Runtime Verification Evidence:** All SQL column grants, `public_property_listings` (`security_invoker = true`), `anon`/`authenticated`/`service_role` RLS checks, `42P17` non-recursion, pending-image storage/DB races, and atomic ownership-transfer concurrency tests were verified in an isolated disposable PostgreSQL 18.4 scratch cluster (`hh_audit` on port `54399` with `auth` + `storage` compatibility shims; cluster stopped and removed after testing). Hosted Supabase GoTrue JWTs, PostgREST HTTP serialization, and live Storage binary uploads/signed URLs remain pending real Supabase integration testing.
>
> **Audited Source Files:**
> - [`supabase/migrations/20261202175000_phase_3_2a_database_foundation.sql`](../supabase/migrations/20261202175000_phase_3_2a_database_foundation.sql) (`496` lines)
> - [`supabase/migrations/20261202180500_phase_3_2b_functions_triggers_indexes.sql`](../supabase/migrations/20261202180500_phase_3_2b_functions_triggers_indexes.sql) (`2413` lines)

---

## 1. Exact Executable Column-Grant Matrix & SQL Statements

> **PostgreSQL RLS & Function-Privilege Rules:**
> 1. Use `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;` on all `16` public tables — **never** `FORCE ROW LEVEL SECURITY` — so `postgres`-owned `SECURITY DEFINER` triggers/helpers and `ON DELETE CASCADE` (`F-08`) bypass RLS without `42P17` recursion.
> 2. Never call `public.is_admin()` (`3.2B` [lines 65–86](file:///c:/Users/meetb/OneDrive/Desktop/Document/HostelHelp/supabase/migrations/20261202180500_phase_3_2b_functions_triggers_indexes.sql#L65-L86)) or `public.is_service_role_or_db_admin()` ([lines 45–60](file:///c:/Users/meetb/OneDrive/Desktop/Document/HostelHelp/supabase/migrations/20261202180500_phase_3_2b_functions_triggers_indexes.sql#L45-L60)) inside `TO anon` or `TO PUBLIC` policies (both revoke `EXECUTE` from `PUBLIC` and `anon`). Split `TO anon` and `TO authenticated` policies explicitly.

### 1.1 Exact Column Breakdown for Public Relations & `public_property_listings`

| Table | Total `3.2A` Cols | Required by `public_property_listings` | Required by RLS Expressions | Additional Cols for Public / App Queries | Strictly Hidden from `anon` |
| :--- | :---: | :--- | :--- | :--- | :--- |
| **`properties`** (`3.2A` [lines 172–195](file:///c:/Users/meetb/OneDrive/Desktop/Document/HostelHelp/supabase/migrations/20261202175000_phase_3_2a_database_foundation.sql#L172-L195)) | `22` | `id, owner_id, city_id, nearby_college_id, title, slug, description, property_type, gender_policy, locality, address_line, postal_code, nearby_landmark, latitude, longitude, is_available, is_verified, published_at, status, archived_at` (`status` & `archived_at` in view `WHERE`) | `id, owner_id, status, is_available, archived_at` (for `properties`, `public_profiles`, `room_options`, `property_images`, `property_amenities`) | Same `20` cols for `anon`; all `22` for `authenticated` (`created_at, updated_at` for owner dashboard) | **`created_at`, `updated_at`** from `anon`; non-approved/unavailable/archived/0-bed rows hidden by RLS |
| **`cities`** (`3.2A` [lines 39–54](file:///c:/Users/meetb/OneDrive/Desktop/Document/HostelHelp/supabase/migrations/20261202175000_phase_3_2a_database_foundation.sql#L39-L54)) | `10` | `id, name, slug, state` | `is_active` (`cities` RLS) | `tagline, is_launch_city, display_order` (city cards/filters) | **`created_at`, `updated_at`** from `anon`; `is_active = false` rows hidden |
| **`colleges`** (`3.2A` [lines 59–80](file:///c:/Users/meetb/OneDrive/Desktop/Document/HostelHelp/supabase/migrations/20261202175000_phase_3_2a_database_foundation.sql#L59-L80)) | `11` | `id, name, short_name, slug` | `is_active` (`colleges` RLS) | `city_id, locality, latitude, longitude` (campus search filters) | **`created_at`, `updated_at`** from `anon`; `is_active = false` rows hidden |
| **`public_profiles`** (`3.2A` [lines 147–162](file:///c:/Users/meetb/OneDrive/Desktop/Document/HostelHelp/supabase/migrations/20261202175000_phase_3_2a_database_foundation.sql#L147-L162)) | `8` | `id, host_display_name, avatar_url, is_verified_owner` | `id` (matched to `properties.owner_id`) | `display_name, user_type, created_at, updated_at` for `authenticated` chat counterparties only | **`display_name`, `user_type`, `created_at`, `updated_at`** from `anon`; seekers/non-public owners hidden |
| **`room_options`** (`3.2A` [lines 219–250](file:///c:/Users/meetb/OneDrive/Desktop/Document/HostelHelp/supabase/migrations/20261202175000_phase_3_2a_database_foundation.sql#L219-L250)) | `16` | `id, property_id, monthly_rent_inr, available_beds, is_available, archived_at` | `property_id, is_available, available_beds, archived_at` | `label, room_type, sharing_capacity, is_ac, has_attached_bath, security_deposit_inr, sort_order` (`total_beds, created_at, updated_at` for `authenticated` owners) | **`total_beds`, `created_at`, `updated_at`** from `anon`; unavailable/archived/0-bed rows hidden |
| **`property_images`** (`3.2A` [lines 255–269](file:///c:/Users/meetb/OneDrive/Desktop/Document/HostelHelp/supabase/migrations/20261202175000_phase_3_2a_database_foundation.sql#L255-L269)) | `8` | `property_id, storage_path, is_cover, sort_order, created_at` (`ORDER BY`) | `property_id` | `id, caption, alt_text` (gallery display) | Images of non-public listings hidden by RLS; raw bytes protected by private `property-images` bucket |
| **`property_amenities`** (`3.2A` [lines 296–306](file:///c:/Users/meetb/OneDrive/Desktop/Document/HostelHelp/supabase/migrations/20261202175000_phase_3_2a_database_foundation.sql#L296-L306)) | `4` | *(not in view; used by listing detail joins)* | `property_id` | `amenity_id, notes` | **`created_at`** from `anon`; non-public properties hidden |
| **`amenities`** (`3.2A` [lines 279–291](file:///c:/Users/meetb/OneDrive/Desktop/Document/HostelHelp/supabase/migrations/20261202175000_phase_3_2a_database_foundation.sql#L279-L291)) | `7` | *(not in view; used by amenity filter chips)* | `is_active` | `id, name, slug, category, icon_name` | **`created_at`** from `anon`; `is_active = false` hidden |
| **`profiles`** (`3.2A` [lines 97–138](file:///c:/Users/meetb/OneDrive/Desktop/Document/HostelHelp/supabase/migrations/20261202175000_phase_3_2a_database_foundation.sql#L97-L138)) | `14` | *(Never referenced by view)* | `id` (`authenticated` own row / `is_admin()`) | Safe self-editable cols only (`UPDATE`) | **ALL 14 columns** from `anon`; `id, email, role, is_verified_owner, is_active, deleted_at, created_at` locked against `authenticated` `UPDATE` (Option A) |

### 1.2 Exact Executable SQL Grants & Revokes

```sql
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
GRANT INSERT, DELETE ON public.properties TO authenticated;
-- Strict column-level UPDATE: excludes id, owner_id, published_at, created_at, updated_at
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

GRANT SELECT, INSERT ON public.inquiries TO authenticated;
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

-- Public Search View (created WITH (security_invoker = true))
REVOKE ALL ON public.public_property_listings FROM PUBLIC;
GRANT SELECT ON public.public_property_listings TO anon, authenticated, service_role;
```

---

## 2. Public-View & Direct-Table Privilege Test Results (PostgreSQL 18.4 Shim `hh_audit`)

Executed against the exact grants, `ENABLE ROW LEVEL SECURITY` policies, and `public_property_listings` (`WITH (security_invoker = true)`) inside disposable PostgreSQL 18.4 (`hh_audit`, seeded with 1 approved/available property `P1`, 6 non-public properties `P2..P7` covering `draft`, `rejected`, `pending` w/ `changes_requested`, `pending` w/ active `pending` VR, `suspended`, `archived`, plus 1 inactive city):

| Test | Role | Operation | Observed Result | Status |
| :--- | :--- | :--- | :--- | :---: |
| `T1_ANON_VIEW` | `anon` | `SELECT * FROM public.public_property_listings` | Returned `cnt=1` (`title='Public Approved Hostel'`, `host='Audit Hostel One'`, `rent=7500`, `beds=2`); all 6 non-public listings excluded; zero `42P17` or `42501`. | **PASS** |
| `T1_ANON_DIRECT_PROPS/PUBPROF/ROOMS/AMENITIES` | `anon` | Direct explicit-column `SELECT` on allowed columns | Returned `cnt=1` across all 4 tables; draft/rejected/pending/suspended/archived rows filtered cleanly by RLS. | **PASS** |
| `T1_ANON_PROFILES` | `anon` | `SELECT full_name FROM public.profiles` | Rejected `42501` (`permission denied for table profiles`). | **PASS** |
| `T1_ANON_PUBPROF_DISP` | `anon` | `SELECT display_name FROM public.public_profiles` | Rejected `42501` (`permission denied for table public_profiles`). | **PASS** |
| `T1_ANON_ROOM_TOTALBEDS` | `anon` | `SELECT total_beds FROM public.room_options` | Rejected `42501` (`permission denied for table room_options`). | **PASS** |
| `T1_ANON_PROP_CREATEDAT` | `anon` | `SELECT created_at FROM public.properties` | Rejected `42501` (`permission denied for table properties`). | **PASS** |
| `T1_ANON_CITY_CREATEDAT` | `anon` | `SELECT created_at FROM public.cities` | Rejected `42501` (`permission denied for table cities`). | **PASS** |
| `T1_ANON_PROP_STAR` | `anon` | `SELECT * FROM public.properties` | Rejected `42501` (`permission denied for table properties`) because restricted timestamps exist on `properties`. | **PASS** |
| `T1_SEEKER_*` | `authenticated` (`seeker`) | Query view (`1`), `properties` (`1`), `profiles` (`1` own row), `verification_records` (`0`), Option A `UPDATE profiles SET role='admin'`, `INSERT favourites` on draft | Expected counts returned (`0` `42P17`, `0` cross-user rows); `role` edit rejected `42501 permission denied`; draft favourite rejected `42501` RLS violation. | **PASS** |
| `T1_OWNER1_*` | `authenticated` (`owner1`) | Query own `properties` (`7`) and `verification_records` (`3`) | Saw all own listings across all states + own submitted VRs (`0` `42P17`). | **PASS** |
| `T1_ADMIN_*` | `authenticated` (`admin`) | Query all `profiles` (`4`), all `properties` (`7`), view (`1`), direct `UPDATE profiles SET is_verified_owner=false` | Global reads succeeded (`0` `42P17`); direct `UPDATE profiles` blocked `42501 permission denied` per Option A. | **PASS** |

---

## 3. Complete RLS Policy Dependency & Privilege Matrix (Acyclic Proof)

```text
[SECURITY DEFINER TERMINAL HELPERS] (postgres-owned, NO FORCE RLS -> bypasses RLS)
  public.is_admin()                     ──▶ public.profiles [STOP] (granted to: authenticated)
  public.property_has_available_room()  ──▶ public.properties, public.room_options [STOP] (granted to: anon, authenticated)

[LEVEL 0 — Terminal Policies (ZERO outgoing RLS-checked table queries)]
  cities / colleges / amenities / notifications
  profiles               (uses is_admin() [authenticated])
  properties             (uses property_has_available_room() [anon,auth], is_admin() [auth])
  conversations          (uses is_admin() [authenticated])
  inquiries              (uses is_admin() [authenticated])
  verification_records   SELECT/UPDATE (submitted_by = auth.uid(), is_admin() [authenticated])

[LEVEL 1 — Queries Level 0 Only]
  public_profiles        SELECT (──▶ properties [L0], conversations [L0], is_admin())
                         UPDATE (+ SECURITY INVOKER trigger ──▶ profiles [L0])
  room_options           SELECT (──▶ properties [L0], inquiries [L0], is_admin())
                         I/U/D (──▶ properties [L0], is_admin())
  property_images / property_amenities  (──▶ properties [L0], is_admin())
  favourites             INSERT (──▶ profiles [L0], properties [L0])
  messages               SELECT/INSERT (──▶ conversations [L0], is_admin())
  verification_records   INSERT (──▶ properties [L0])
  reports                INSERT (──▶ properties [L0])

[LEVEL 2] public_property_listings (security_invoker = true) ──▶ properties, cities, colleges, public_profiles, room_options, property_images
[LEVEL 3] storage.objects (TO authenticated, except avatars SELECT) ──▶ profiles [L0], properties [L0], property_images [L1], verification_records [L0]
```

All cross-table predicates are separated strictly (`TO anon` never invokes `is_admin()` or reads `inquiries`/`conversations`; `TO authenticated` holds `SELECT` on every referenced column/table and `EXECUTE` on `is_admin()`/`property_has_available_room()`), guaranteeing **0** `42P17` recursion and **0** unexpected `42501` failures.

---

## 4. Pending-Property Image Upload Lifecycle & Concurrency Analysis

### 4.1 Trigger Alignment Inspection (`3.2B`)
- **`guard_property_images_before_write()`** ([lines 1177–1290](file:///c:/Users/meetb/OneDrive/Desktop/Document/HostelHelp/supabase/migrations/20261202180500_phase_3_2b_functions_triggers_indexes.sql#L1177-L1290)):
  - Locks parent row `FROM public.properties p WHERE p.id = NEW.property_id FOR UPDATE` ([lines 1197–1201](file:///c:/Users/meetb/OneDrive/Desktop/Document/HostelHelp/supabase/migrations/20261202180500_phase_3_2b_functions_triggers_indexes.sql#L1197-L1201)).
  - Rejects `archived_at IS NOT NULL OR status = 'suspended'` ([line 1232](file:///c:/Users/meetb/OneDrive/Desktop/Document/HostelHelp/supabase/migrations/20261202180500_phase_3_2b_functions_triggers_indexes.sql#L1232)).
  - Rejects `INSERT`, `storage_path` change, and `is_cover` change whenever `EXISTS (SELECT 1 FROM public.verification_records vr WHERE vr.property_id = NEW.property_id AND vr.decision = 'pending')` ([lines 1248–1265](file:///c:/Users/meetb/OneDrive/Desktop/Document/HostelHelp/supabase/migrations/20261202180500_phase_3_2b_functions_triggers_indexes.sql#L1248-L1265)).
  - Rejects `INSERT` and `storage_path` change when `status = 'approved'` ([lines 1269–1277](file:///c:/Users/meetb/OneDrive/Desktop/Document/HostelHelp/supabase/migrations/20261202180500_phase_3_2b_functions_triggers_indexes.sql#L1269-L1277)), requiring owner transition to `'draft'`/`'pending'` (which clears `is_verified := false` at [line 648](file:///c:/Users/meetb/OneDrive/Desktop/Document/HostelHelp/supabase/migrations/20261202180500_phase_3_2b_functions_triggers_indexes.sql#L648)).
- **`guard_verification_records_before_insert()`** ([lines 1945–2027](file:///c:/Users/meetb/OneDrive/Desktop/Document/HostelHelp/supabase/migrations/20261202180500_phase_3_2b_functions_triggers_indexes.sql#L1945-L2027)):
  - Locks `FROM public.properties p WHERE p.id = NEW.property_id FOR UPDATE` ([lines 1963–1967](file:///c:/Users/meetb/OneDrive/Desktop/Document/HostelHelp/supabase/migrations/20261202180500_phase_3_2b_functions_triggers_indexes.sql#L1963-L1967)), serializing submission cleanly against DB `property_images` writes.
  - Note: Once a `'pending'` `VR` exists, `guard_properties_before_update()` ([lines 609–619](file:///c:/Users/meetb/OneDrive/Desktop/Document/HostelHelp/supabase/migrations/20261202180500_phase_3_2b_functions_triggers_indexes.sql#L609-L619)) freezes `properties` updates by owners — so Phase 4 MUST set `properties.status := 'pending'` **before** inserting `VR ('pending')` (after photo uploads finish while `'draft'` or post-`'changes_requested'`).

### 4.2 Complete Lifecycle Matrix & Verified Results (`P1..P7` + `P106`)

| Property State | Storage `property-images` Policy | DB `property_images` `INSERT` | Observed Result (`hh_audit`) |
| :--- | :---: | :---: | :--- |
| **1. `draft` (first images)** | Allowed (`status IN ('draft','pending','rejected')` & no `pending` VR) | Allowed | `INSERT 0 1` Storage + `INSERT 0 1` DB (`P2`) |
| **2. `rejected` (corrected images)** | Allowed | Allowed | `INSERT 0 1` Storage + `INSERT 0 1` DB (`P3`) |
| **3. `pending` w/ `VR = 'changes_requested'` (no `pending` VR)** | Allowed | Allowed | `INSERT 0 1` Storage + `INSERT 0 1` DB (`P4`) |
| **4. `pending` w/ active `VR = 'pending'` (awaiting review)** | **Blocked** (`NOT EXISTS (... vr.decision = 'pending')`) | **Blocked (`42501`)** | `T2_STOR_PENDING_FROZEN\|42501` |
| **5. `approved` (live listing)** | **Blocked** (`status IN (...)` rejects `'approved'`) | **Blocked (`42501`)** | `T2_STOR_APPROVED\|42501` |
| **6. `suspended` or `archived_at IS NOT NULL`** | **Blocked** | **Blocked (`42501`)** | `T2_STOR_SUSPENDED\|42501` & `T2_STOR_ARCHIVED\|42501` |
| **7. Race: Storage upload vs DB insert vs `VR` submit (`P106`, 2 sessions)** | Upload ran before `VR` committed (`INSERT 0 1` in private bucket); DB insert blocked on `properties FOR UPDATE` | **Blocked (`42501`)** after `VR` committed | `IMG_DB_ERR\|42501\|Property images cannot be added while a pending verification submission is awaiting review.` (orphan object confined to private bucket, eligible for immediate `DELETE` cleanup) |

**Documented Status Model Limitation (Cannot Distinguish Pre-VR `pending` vs `changes_requested` `pending` via `properties.status` Alone)**:
`chk_properties_status` (`3.2A` [line 212](file:///c:/Users/meetb/OneDrive/Desktop/Document/HostelHelp/supabase/migrations/20261202175000_phase_3_2a_database_foundation.sql#L212)) provides only `'draft', 'pending', 'approved', 'rejected', 'suspended'` — there is no `'changes_requested'` value on `properties.status`. Both "property returned for changes (`VR1 = 'changes_requested'`)" and "brief sub-step if client sets `properties.status = 'pending'` before inserting `VR1`" share `properties.status = 'pending'` with zero `'pending'` `VR` rows. **Smallest safe mitigation without modifying `3.2A`/`3.2B`**: Keep Storage `INSERT` aligned identically with `guard_property_images_before_write()` (`status IN ('draft','pending','rejected') AND NOT EXISTS (... vr.decision = 'pending')`), upload all initial images while `status = 'draft'`, and in Phase 4 execute `UPDATE properties SET status = 'pending'` + `INSERT INTO verification_records` together in one server transaction/RPC so zero long-lived `status = 'pending'` window exists without a `VR` row.

---

## 5. Option A Admin / `service_role` Privilege Matrix (Verified in `hh_audit`)

Admin edits on `profiles` protected fields run exclusively in Phase 4 Next.js `'use server'` handlers (`import 'server-only'`) using `supabase.auth.getUser()` + verifying `profiles (role = 'admin' AND is_active = true AND deleted_at IS NULL)` before using `SUPABASE_SERVICE_ROLE_KEY` (zero client exposure, zero unrestricted `SECURITY DEFINER` RPCs; none exist in `src/` yet).

| Operation | Required `service_role` Grants | RLS Bypassed? | Triggers / FKs Enforced | Verified Result (`hh_audit`) |
| :--- | :--- | :---: | :--- | :--- |
| **Owner verification** | `SELECT, UPDATE` on `profiles` | Yes | `protect_profiles_before_update()`, `sync_public_profile_from_profile()` ([lines 351–358](file:///c:/Users/meetb/OneDrive/Desktop/Document/HostelHelp/supabase/migrations/20261202180500_phase_3_2b_functions_triggers_indexes.sql#L351-L358)) | `UPDATE 1`, synced `public_profiles.is_verified_owner` |
| **Account deactivate / reactivate** | `SELECT, UPDATE` on `profiles` + GoTrue `auth.admin.updateUserById` | Yes | `protect_profiles_before_update()`, `trg_90_profiles_set_updated_at` | `UPDATE 1` (`false` then `true`) |
| **Account retirement & PII scrub** | `SELECT, UPDATE` on `profiles` + GoTrue ban | Yes | `sync_public_profile_from_profile()` ([lines 340–350](file:///c:/Users/meetb/OneDrive/Desktop/Document/HostelHelp/supabase/migrations/20261202180500_phase_3_2b_functions_triggers_indexes.sql#L340-L350)), `ON DELETE RESTRICT` FKs block hard `DELETE` | `SR_VERIF\|pub_disp=Deleted User\|host=Former Host`; `DELETE properties` w/ history blocked `23001` (`SR_HIST_RESTRICT`) |
| **Property archival** | `SELECT, UPDATE` on `properties` | Yes | `guard_properties_before_update()`, `chk_properties_archived_not_available` | `UPDATE 1` |
| **Inquiry closure** | `SELECT, UPDATE` on `inquiries` | Yes | `guard_inquiry_before_update()`, `trg_90_inquiries_set_updated_at` | `UPDATE 1` |
| **Report anonymization** | `SELECT, UPDATE` on `reports` | Yes | `guard_reports_before_write()`, `uq_reports_open_user_property` (`WHERE reporter_id IS NOT NULL`) | `UPDATE 1`, `rep_null=true` |
| **Favourite, notification, avatar cleanup** | `DELETE` on `favourites`, `notifications` + Storage API remove | Yes | FK checks (no blocking delete triggers) | `DELETE 1` favourites, `DELETE 1` notifications |

---

## 6. Atomic Property Ownership-Transfer Design & Concurrency Proof

### 6.1 Required Single-Transaction Sequence (`service_role` after verified Admin check)
1. **Authenticate & authorize Admin** (`getUser()` + active `role = 'admin'` row in `public.profiles`), fail closed `403`.
2. **`BEGIN;` single database transaction**:
   - **Step A (Lock property row first — matches `3.2B` lock hierarchy)**:
     `SELECT owner_id, status FROM public.properties WHERE id = $prop_id FOR UPDATE;` (optimistically confirm `owner_id = $expected_old_owner`, else rollback conflict).
     Because `guard_verification_records_before_insert()` ([line 1967](file:///c:/Users/meetb/OneDrive/Desktop/Document/HostelHelp/supabase/migrations/20261202180500_phase_3_2b_functions_triggers_indexes.sql#L1967)), `guard_property_images_before_write()` ([line 1201](file:///c:/Users/meetb/OneDrive/Desktop/Document/HostelHelp/supabase/migrations/20261202180500_phase_3_2b_functions_triggers_indexes.sql#L1201)), and `validate_room_options_before_write()` ([line 934](file:///c:/Users/meetb/OneDrive/Desktop/Document/HostelHelp/supabase/migrations/20261202180500_phase_3_2b_functions_triggers_indexes.sql#L934)) all lock `properties FOR UPDATE` first, holding this lock blocks any concurrent submission, image write, room edit, or second transfer until commit/rollback.
   - **Step B (Validate active incoming owner)**: Verify `$new_owner_id` exists in `public.profiles` with `role = 'owner' AND is_active = true AND deleted_at IS NULL FOR SHARE`.
   - **Step C (Lock open inquiries & close pending VRs)**:
     Lock open `inquiries` `FOR UPDATE`; close any open `'pending'` `verification_records` (`decision = 'rejected'`, `review_notes = 'Closed prior to ownership transfer.'`, `reviewed_by = $admin_id`, `reviewed_at = now()`).
   - **Step D (Update `properties`)**:
     `UPDATE public.properties SET owner_id = $new_owner_id, status = CASE WHEN status IN ('approved','pending') THEN 'draft' ELSE status END, is_verified = CASE WHEN status IN ('approved','pending') THEN false ELSE is_verified END WHERE id = $prop_id AND owner_id = $expected_old_owner;`
     → `trg_20_properties_after_update_owner_transfer` (`handle_property_owner_transfer()`, [lines 843–887](file:///c:/Users/meetb/OneDrive/Desktop/Document/HostelHelp/supabase/migrations/20261202180500_phase_3_2b_functions_triggers_indexes.sql#L843-L887)) atomically sets open inquiries `'closed'` and inserts seeker `notifications`.
3. **`COMMIT;`** (all-or-nothing rollback on any failure).

### 6.2 What `3.2B` Triggers Do NOT Enforce Automatically (Audit Gap Documented)
- Inspecting `guard_properties_before_update()` ([lines 694–766](file:///c:/Users/meetb/OneDrive/Desktop/Document/HostelHelp/supabase/migrations/20261202180500_phase_3_2b_functions_triggers_indexes.sql#L694-L766)) and `handle_property_owner_transfer()` ([lines 843–887](file:///c:/Users/meetb/OneDrive/Desktop/Document/HostelHelp/supabase/migrations/20261202180500_phase_3_2b_functions_triggers_indexes.sql#L843-L887)): changing `owner_id` does **not** automatically close open `'pending'` `verification_records` and does **not** automatically clear `'approved'` / `is_verified = true` unless explicitly included in the `UPDATE`. Likewise, multi-step PostgREST HTTP calls are separate autocommit transactions. Therefore, executing Steps A–D inside **one single server transaction / dedicated admin-only atomic transfer workflow** is mandatory in Phase 4 (not left to separate REST calls).

### 6.3 Transfer, Rollback & Multi-Session Concurrency Test Results (`hh_audit`)

| Test Case | Observed Outcome (`hh_audit`) | Status |
| :--- | :--- | :---: |
| **Transfer w/ no VR (`P101`), pending VR (`P102`), approved + open inquiry (`P103`), rejected VR (`P104`)** | `XFER_RESULTS\|p102_vr=rejected\|p103_status=draft\|p103_verif=false\|p103_inq=closed` | **PASS** |
| **Post-transfer evidence & image isolation (`Owner2`, `Admin`)** | `Owner2` saw `0` historical VRs (`XFER_OWNER2_SEES_OLD_VRS=0`) & `0` `Owner1` `verification-evidence` files (`XFER_OWNER2_SEES_OLD_EV=0`); `Owner2` saw `1` `P103` DB image metadata row; `Admin` read `3` historical evidence objects (`XFER_ADMIN_SEES_EV=3`) and deleting referenced evidence affected `0` rows (`XFER_REF_EV_STILL_EXISTS=3`). | **PASS** |
| **Race: Atomic Transfer vs Verification Submission (`P105`, 2 sessions)** | `VR_RACE_B` (`Owner1`) blocked on `P105 FOR UPDATE`, woke after commit, rejected `42501` (`Only the property owner may submit verification evidence.`). | **PASS** |
| **Race: Atomic Transfer vs Property Image Insert (`P108`, 2 sessions)** | `IMG_RACE_B` (`Owner1`) blocked on `P108 FOR UPDATE`, woke after commit, rejected `42501` (`Only the property owner may manage property images.`). | **PASS** |
| **Race: Two Simultaneous Transfers (`P109`, 2 sessions w/ `AND owner_id = $old`)** | `DUAL_A` committed (`UPDATE 1`); `DUAL_B` serialized on `FOR UPDATE`, matched `0` rows (`UPDATE 0`), preventing silent overwrite. | **PASS** |
| **Rollback after deliberately failed step (`P110`)** | Raised `DELIBERATE_TRANSFER_FAILURE` after closing `VR` & updating `owner_id` → `ROLLBACK` reverted both (`P110_STATE\|owner=Owner1\|vr_dec=pending`). | **PASS** |

---

## 7. Updated Test Plan Summary (Shim vs. Real Supabase)

- **PostgreSQL 18.4 Shim Suite (to run immediately upon Phase 3.2C migration creation)**:
  - Verify all `16` tables have `ENABLE ROW LEVEL SECURITY` (`FORCE = false`), exact column grants from Section 1.2, and `public_property_listings` (`security_invoker = true`) queries cleanly across `anon`, `seeker`, `owner`, `admin`, `service_role`.
  - Re-run all **38** `3.2B` scenarios, **10** `F-08` delete/cascade checks (already confirmed `F08_WITH_RLS\|rem=0`), and **5** `3.2B` concurrency tests with RLS active + all Section 2, 4, 5, and 6 tests above.
- **Actual Supabase Integration Suite (requires local `supabase start` or hosted staging)**:
  - GoTrue JWT role claims + ban/session revocation checks; live PostgREST `401`/`403` error shapes for column revokes & `public_property_listings`; Phase 4 Option A admin Server Actions; real `storage.objects` multipart MIME/size/`upsert: true` enforcement, direct private URL denial, short-lived `createSignedUrl` delivery (`property-images` + `verification-evidence`), and `storage.objects` migration ownership compatibility (`supabase_storage_admin`: do **not** run redundant `ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;` as `postgres`).

---

## 8. Remaining Limitations & Risks

1. **Hosted Supabase `storage.objects` table ownership (`R-08`)**: Do not execute `ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;` as `postgres` on hosted Supabase (already RLS-enabled by `supabase_storage_admin`).
2. **Pre-`VR1` `status = 'pending'` window**: Requires Phase 4 submission handler to transition `properties.status := 'pending'` and `INSERT verification_records` atomically after uploads finish.
3. **Atomic Ownership Transfer in Phase 4**: Cannot be implemented as separate PostgREST REST calls; requires a single DB transaction (admin-verified server action via `service_role` calling an atomic SQL transaction / helper, without adding an unrestricted `SECURITY DEFINER` RPC).
4. **Old-Owner Prefix Cleanup on Transfer**: After transfer, `Owner B` cannot directly `DELETE` `{Owner A}/...` Storage files (`[1] <> Owner B`); cleanup after DB deletion uses server-side `service_role`.
5. **Signed URL short TTL & Scheduled Orphan Reconciliation (`> 24h`)**: Handled at application/operations layer in Phase 4+.

---

## 9. Ownership-Transfer Authorization Audit (`properties.owner_id` Boundary)

### 9.1 Original Privilege Gap Identified
Previously, Section 1.2 included `GRANT INSERT, UPDATE, DELETE ON public.properties TO authenticated;` (a table-level `UPDATE` grant). Combined with RLS policy `properties_auth_update` (`USING (owner_id = auth.uid() OR public.is_admin())`) and `guard_properties_before_update()` ([`3.2B` lines 534–537, 694–766](file:///c:/Users/meetb/OneDrive/Desktop/Document/HostelHelp/supabase/migrations/20261202180500_phase_3_2b_functions_triggers_indexes.sql#L534-L537)), an authenticated Admin (`public.is_admin() = true`) could directly execute `UPDATE public.properties SET owner_id = ...` over PostgREST (`ROLE authenticated`), bypassing the atomic Phase 4 transfer sequence (pending `VR` closure and `'approved'`/`'pending'` status reset). Similarly, `property_amenities` previously had table-level `UPDATE`, allowing `created_at` edits.

### 9.2 Exact Corrected Privilege Design
In PostgreSQL, a table-level `GRANT UPDATE` overrides column restrictions (`has_table_privilege(..., 'UPDATE') = true` permits updating every column). Removing table-level `UPDATE` and replacing it with explicit column-level `GRANT UPDATE (...)` closes the boundary at the PostgreSQL grant layer before RLS or triggers run:

```sql
-- Corrected public.properties UPDATE privileges (replaces broad GRANT UPDATE)
REVOKE UPDATE ON public.properties FROM PUBLIC, anon, authenticated;
GRANT UPDATE (
    city_id,
    nearby_college_id,
    title,
    slug,
    description,
    property_type,
    gender_policy,
    locality,
    address_line,
    postal_code,
    nearby_landmark,
    latitude,
    longitude,
    is_available,
    status,
    is_verified,
    archived_at
) ON public.properties TO authenticated;

-- Also locked via column-level grants (no table-level UPDATE bypass):
--   * properties protected cols: id, owner_id, published_at, created_at, updated_at
--   * property_amenities: GRANT UPDATE (notes) (locks property_id, created_at)
--   * favourites/messages/verification_records/reports INSERT grants exclude moderation/status/read flags while preserving id & user-supplied payload fields.
```

Verified catalog inspection on disposable PostgreSQL 18.4 (`hh_audit_xfer`):
- `anon_upd=false`, `authenticated` table-level `UPDATE` = `false` (`auth_tbl_upd=false`), `authenticated` column-level `UPDATE` (`id`, `owner_id`, `published_at`, `created_at`, `updated_at`) = `false`, mutable moderation/listing columns = `true`, and `service_role` table + all-column `UPDATE` = `true`.

### 9.3 Empirical PostgreSQL 18.4 Test Results (`hh_audit_xfer`, All 9 Cases Passed)

| # | Test Scenario | Observed Result & SQLSTATE | Status |
| :---: | :--- | :--- | :---: |
| 1 | Owner attempts to change own property's `owner_id` (`P1`) | Rejected `42501` (`permission denied for table properties`); `owner_id` unchanged. | **PASS** |
| 2 | Owner attempts to change another owner's property `owner_id` (`P3`) | Rejected `42501` (`permission denied for table properties`); `owner_id` unchanged. | **PASS** |
| 3 | Authenticated admin directly changes `properties.owner_id` (`P1`) | Rejected `42501` (`permission denied for table properties`); `owner_id` unchanged. | **PASS** |
| 4 | Authenticated admin performs permitted moderation (`approve P1`, `reject P2`, `suspend P2`) | `P1` approved (`status=approved`, `published_at` set, `anon_view_cnt=1`); `P2` rejected then `suspended`. | **PASS** |
| 5 | `service_role` changes `properties.owner_id` (`P1`, `P5`) | Succeeded (`UPDATE 2`, `owner_id` transferred to `Owner2`). | **PASS** |
| 6 | Trusted atomic transfer closes pending VRs, closes open inquiries, resets `status`/`is_verified`, transfers `owner_id` | `P1` (`approved` + inquiry) → `owner=Owner2`, `status=draft`, `is_verified=false`, `inquiry=closed`, `notifs=1`; `P5` (`pending` + pending VR) → `owner=Owner2`, `status=draft`, `vr=rejected`. | **PASS** |
| 7 | Failed transfer transaction (`FAIL_AFTER_STEPS`) rolls back every step (`P7`) | `ROLLBACK`; `T7_STATE\|owner=Owner1\|status=pending\|vr=pending` preserved intact. | **PASS** |
| 8 | Two simultaneous `service_role` transfer sessions w/ pending VR (`P8`, `PID 16908` vs `PID 9896`) | `PID 16908` locked `P8 FOR UPDATE`, rejected pending `VR`, set `Owner2` & `draft`; `PID 9896` serialized, detected mismatch (`40001: TRANSFER_CONFLICT_ALREADY_MOVED`); `T8_STATE\|owner=Owner2\|status=draft\|vr=rejected`. | **PASS** |
| 9 | Existing owner, admin, `anon`, `public_property_listings`, room & image operations under tightened grants | Owner `P1` create/title edit/room/image add succeeded; `anon` view dropped `1 -> 0` after `P1` transfer reset to `draft`; new owner `Owner2` updated `P1` room/image cleanly (`T9_NEW_OWNER_OPS_OK=true`). | **PASS** |

---

## 10. Property Moderation Privilege Verification (`Tests A–D`, `hh_mod_check`)

Narrowly scoped verification against Phase 3.2A, Phase 3.2B, and the tightened Phase 3.2C `properties` grants (`INSERT`, `DELETE`, and column-level `UPDATE` including `status` & `is_verified` while excluding `id`, `owner_id`, `published_at`, `created_at`, `updated_at`):

### 10.1 Trigger & Grant Interaction Inspection (`3.2B`)
- **`guard_properties_before_insert()`** ([lines 444–506](file:///c:/Users/meetb/OneDrive/Desktop/Document/HostelHelp/supabase/migrations/20261202180500_phase_3_2b_functions_triggers_indexes.sql#L444-L506)): For non-admin owners (`IF NOT v_is_privileged`), forces `NEW.owner_id := v_uid`, `NEW.is_verified := false`, `NEW.published_at := NULL`, `NEW.archived_at := NULL`, and rejects any `NEW.status <> 'draft'` (`42501`).
- **`guard_properties_before_update()`** ([lines 596–626](file:///c:/Users/meetb/OneDrive/Desktop/Document/HostelHelp/supabase/migrations/20261202180500_phase_3_2b_functions_triggers_indexes.sql#L596-L626)): Rejects owner `NEW.is_verified = true AND OLD.is_verified = false` (`42501`), rejects owner transitions outside `('draft', 'pending')` (`42501`), and freezes all owner updates while a `'pending'` `verification_records` row exists ([lines 609–619](file:///c:/Users/meetb/OneDrive/Desktop/Document/HostelHelp/supabase/migrations/20261202180500_phase_3_2b_functions_triggers_indexes.sql#L609-L619)).
- Keeping `status` and `is_verified` in `authenticated` column-level `GRANT UPDATE` is **required** so authenticated Admin moderation (`public.is_admin()`) works over PostgREST (`Test C`), while non-admin owners remain strictly blocked by `guard_properties_before_update()`.

### 10.2 Actual Test Results (`hh_mod_check`)

| Suite / Case | Actor & Operation | Expected / Enforced Mechanism | Observed SQLSTATE & Final Database State | Status |
| :--- | :--- | :--- | :--- | :---: |
| **Test A1** | Owner: `draft -> approved` (`P1`) | `guard_properties_before_update()` | `42501` (`Owners cannot approve, reject, or suspend listings.`); `P1` stays `draft`, `is_verified=false` | **PASS** |
| **Test A2** | Owner: `draft -> is_verified = true` (`P1`) | `guard_properties_before_update()` | `42501` (`Owners cannot set is_verified.`); `P1` stays `draft`, `is_verified=false` | **PASS** |
| **Test A3a** | Owner: `pending` (no pending VR) `-> approved` (`P2`) | `guard_properties_before_update()` | `42501` (`Owners cannot approve, reject, or suspend listings.`); `P2` stays `pending`, `is_verified=false` | **PASS** |
| **Test A3b** | Owner: `pending` (with pending VR) `-> approved` (`P3`) | `guard_properties_before_update()` | `42501` (`Property is frozen while a pending verification submission is awaiting admin review.`); `P3` stays `pending`, `is_verified=false` | **PASS** |
| **Test A4** | Owner: `rejected -> approved` (`P4`) | `guard_properties_before_update()` | `42501` (`Owners cannot approve, reject, or suspend listings.`); `P4` stays `rejected`, `is_verified=false` | **PASS** |
| **Test A5** | Owner: `status = 'approved', is_verified = true` together (`P1`) | `guard_properties_before_update()` | `42501` (`Owners cannot set is_verified.`); `P1` stays `draft`, `is_verified=false` | **PASS** |
| **Test B1** | Owner `INSERT` w/ `status = 'approved'` | `guard_properties_before_insert()` | Rejected `42501` (`New owner listings must start in draft status before adding rooms and photos.`); zero rows inserted | **PASS** |
| **Test B2** | Owner `INSERT` w/ `status = 'draft', is_verified = true` | `guard_properties_before_insert()` overwrites `is_verified := false` | `INSERT 0 1`; persisted row confirmed `status=draft`, `is_verified=false` | **PASS** |
| **Test B3** | Owner `INSERT` w/ `status = 'approved', is_verified = true` | `guard_properties_before_insert()` | Rejected `42501`; zero rows inserted | **PASS** |
| **Test B4** | Owner `INSERT` w/ `status = 'draft', published_at = '2020-01-01Z'` | `guard_properties_before_insert()` overwrites `published_at := NULL` | `INSERT 0 1`; persisted row confirmed `published_at IS NULL` (`b4_pub_null=true`) | **PASS** |
| **Test C** | Authenticated `admin`: approve `P3`, reject then suspend `P4` | `is_admin()` + `status`/`is_verified` col grant + triggers | `P3`: `status=approved`, `is_verified=true`, `published_at` set; `P4`: `status=suspended`, `is_verified=false` | **PASS** |
| **Test D** | `service_role`: atomic transfer on approved `P3` | `service_role` `ALL` grant + `BYPASSRLS` | `P3`: `owner_id=Owner2`, `status=draft`, `is_verified=false` | **PASS** |

*Result:* Owner self-approval (`UPDATE`) and forged approval/publication timestamps (`INSERT`) are completely prevented (zero SQL/grant corrections needed).

---

## 11. Final Audit Recommendation

**PASS — Ready for Phase 3.2C SQL migration implementation upon your explicit approval.**

All privilege boundaries (`properties.owner_id` lock, `properties` `status`/`is_verified` moderation split between authenticated owners vs admins, `INSERT` forging guards, column grants matching `3.2B` triggers and client UUIDs, `public_property_listings` `security_invoker`, non-recursive RLS, Storage freezes & non-tautological evidence locks, and `service_role` atomic transfer workflows) have passed PostgreSQL 18.4 empirical verification.

---

## 12. Phase 3.2C Migration Implementation & Verification Results

**Status:** **PASS WITH LIMITATIONS** (all SQL/RLS/grant/storage-policy checks passed on disposable PostgreSQL 18.4 with `auth` + `storage` compatibility shims; hosted/local Supabase runtime services pending live project integration).

### 12.1 Implemented Deliverable
- **Migration file:** [`supabase/migrations/20261203162500_phase_3_2c_rls_grants_storage.sql`](../supabase/migrations/20261203162500_phase_3_2c_rls_grants_storage.sql)
- **Catalog state after clean apply (`3.2A -> 3.2B -> 3.2C`):**
  - `16/16` `public` tables have `ENABLE ROW LEVEL SECURITY` (`0` tables use `FORCE ROW LEVEL SECURITY`).
  - `57` RLS policies across the `16` `public` tables (`TO anon` and `TO authenticated` strictly split).
  - `public.public_property_listings` recreated `WITH (security_invoker = true)`, `REVOKE ALL FROM PUBLIC`, `GRANT SELECT TO anon, authenticated, service_role`.
  - `3` Storage buckets provisioned in `storage.buckets`: `property-images` (`public = false`, `5242880` bytes, JPEG/PNG/WebP), `verification-evidence` (`public = false`, `10485760` bytes, JPEG/PNG/PDF), `avatars` (`public = true`, `2097152` bytes, JPEG/PNG/WebP).
  - `12` RLS policies on `storage.objects` (`ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY` intentionally omitted for hosted `supabase_storage_admin` ownership compatibility).
- **Deviation / Refinement during Verification:**
  - `0` architectural deviations from the approved Section 1–11 specification.
  - During test `T17E`, live verification caught that `property_images_storage_delete` placed `NOT EXISTS (SELECT 1 FROM public.property_images pi WHERE pi.storage_path = storage.objects.name)` inside the owner branch rather than outside `(public.is_admin() OR (...))`, which would have allowed an authenticated HTTP Admin to delete a referenced image binary without first removing `public.property_images`. Moved the reference guard outside `is_admin() OR (...)` (preserving admin cleanup of unreferenced orphans while blocking deletion of active referenced binaries), rebuilt the database from scratch, and re-verified.

### 12.2 Disposable PostgreSQL 18.4 Verification Summary (`hh_32c_verify`, port `54399`)
Executed after clean rebuild (`00_shim.sql -> 20261202175000 -> 20261202180500 -> 20261203162500`) and run of the focused `01_verify_32c.sql` verification suite (`80 / 80 PASS, 0 FAIL`):

| Area | Verified Scope & Key Assertions | Result |
| :--- | :--- | :---: |
| **Migrations & RLS Flags (`T01`)** | Clean sequential apply with `ON_ERROR_STOP=1`; `16/16` public tables RLS enabled, `0` `FORCE ROW LEVEL SECURITY`. | **80 / 80 PASS** |
| **Anon Isolation & Column Grants (`T05–T07`)** | `anon` saw `2` approved available listings via `public_property_listings`; `42501` enforced on all `8` private tables, `SELECT * FROM properties`, `public_profiles.display_name`, `room_options.total_beds`, and `properties.created_at`. | **PASS** |
| **Seeker Flows (`T08–T11`)** | Self-read/safe-edit on `profiles`/`public_profiles`, `42501` on `role`/`is_verified_owner`; `favourites` allowed on public / `42501` on draft; `inquiries` -> auto `conversations` -> `messages` -> `mark_conversation_messages_read()`; cross-seeker isolation (`0` rows, `42501`); `notifications` read toggle (`title` `42501`); `reports` insert & `0` `verification_records`. | **PASS** |
| **Owner Isolation & Moderation Boundaries (`T12–T14`)** | Cross-owner `properties`/`verification_records` isolated; `owner_id` & `published_at` updates rejected `42501`; owner self-approval blocked `42501`; forged `INSERT status='approved'` rejected `42501`; forged `INSERT is_verified=true / published_at` neutralized (`draft`, `false`, `NULL`); pending-review freeze blocked property/room edits `42501`; owner VR submission on draft succeeded. | **PASS** |
| **Admin & `service_role` Workflows (`T15–T16`)** | Authenticated Admin (`is_admin()`) approved `p_admin_mod`, resolved report, inserted catalog amenity, and remained blocked `42501` from direct `profiles.is_verified_owner` (Option A) and `properties.owner_id`; `service_role` executed owner verification sync, retirement scrub, report anonymization, inquiry closure, and atomic ownership transfer + `handle_property_owner_transfer()` inquiry closure/notification. | **PASS** |
| **Public Search View (`T02, T05`)** | `public_property_listings` confirmed `security_invoker=true` and `0` private/hidden columns exposed. | **PASS** |
| **Storage Buckets & `storage.objects` RLS (`T03, T17–T19`)** | All `3` buckets matched limits/MIME lists; `property-images` allowed `draft`/`rejected`/`changes_requested` uploads, blocked `pending` (frozen), `approved`, `suspended`, `archived`, cross-owner, bad depth, and `UPDATE`; blocked referenced `property-images` deletion for both Owner and HTTP Admin; `verification-evidence` blocked referenced deletion for **both** Owner and HTTP Admin across **all 5 `decision` states** (`pending`, `changes_requested`, `rejected`, `approved`, `suspended`) while allowing unreferenced draft deletion; `avatars` allowed `anon`/`authenticated` `SELECT` and blocked cross-user `DELETE`. | **PASS** |
| **Recursion & `3.2B` Triggers Under RLS (`T20–T21`)** | `0` `42P17` recursion errors across all roles; `F-08` `ON DELETE CASCADE` on draft `p_cascade` succeeded (`remaining_rooms=0`, `remaining_images=0`) while `p_pub` with inquiry history remained protected (`23503` / trigger guard). | **PASS** |

### 12.3 Untested Supabase-Specific Runtime Behavior (Pending Live Supabase Environment)
Because no `.env*`, `supabase/config.toml`, hosted Supabase project, or local Supabase Docker stack was connected during this workspace check, the following require live Supabase verification (`supabase start` or hosted staging):
1. GoTrue HTTP signup/login JWT claim issuance, token refresh, and ban/revocation (`banned_until` / `deleted_at`) enforcement.
2. PostgREST HTTP serialization, Prefer headers, query filtering, and HTTP `401`/`403` error payloads for column revokes and `public_property_listings`.
3. Live Storage HTTP API multipart upload enforcement (`file_size_limit`, `allowed_mime_types`), HTTP upsert denial, unauthenticated private URL denial, and short-lived `createSignedUrl` downloads (`property-images`, `verification-evidence`).
4. Applying migrations cleanly to a live Supabase instance under `supabase_storage_admin` (`storage.objects` policy creation without modifying RLS ownership).

---

## 13. Targeted Final Hardening & Reproducible Suite (`50 / 50 PASS`)

Following independent PostgreSQL security review, three targeted hardening improvements (plus verification-driven alignment of `property_images_storage_delete`) were applied and verified on a fresh disposable PostgreSQL 18.4 cluster (`hh_hard_32c`, port `54399`):

### 13.1 Exact Changes Applied
1. **One-time migration notice ([`20261203162500_phase_3_2c_rls_grants_storage.sql`](../supabase/migrations/20261203162500_phase_3_2c_rls_grants_storage.sql#L22-L26)):** Added header documentation stating this is a version-controlled, one-time migration applied sequentially after Phase 3.2A and Phase 3.2B, and raw manual re-execution will fail on duplicate `CREATE POLICY` statements (without adding `DROP POLICY IF EXISTS`).
2. **Narrowed `INSERT` column grants ([lines 66–70, 91–94](../supabase/migrations/20261203162500_phase_3_2c_rls_grants_storage.sql#L66-L94)):**
   - **`public.inquiries`**: Replaced table-level `INSERT` with `GRANT INSERT (id, property_id, room_option_id, seeker_id, preferred_move_in_date, occupant_count, initial_message) ON public.inquiries TO authenticated;`. Excludes `owner_id`, `status`, `created_at`, and `updated_at` (`validate_inquiry_before_insert()` derives `owner_id` from `properties.owner_id`, forces `seeker_id := auth.uid()`, and sets `status := 'open'`).
   - **`public.properties`**: Replaced table-level `INSERT` with `GRANT INSERT (id, owner_id, city_id, nearby_college_id, title, slug, description, property_type, gender_policy, locality, address_line, postal_code, nearby_landmark, latitude, longitude, is_available, status) ON public.properties TO authenticated;` + `GRANT DELETE ON public.properties TO authenticated;`. Excludes `is_verified`, `published_at`, `archived_at`, `created_at`, and `updated_at`, while retaining:
     - `owner_id` (required for `NOT NULL` column on authenticated admin inserts where `guard_properties_before_insert()` preserves supplied `owner_id`, and safely overwritten to `auth.uid()` for non-admin owners).
     - `status` (required by owner/admin draft/pending creation; `guard_properties_before_insert()` blocks owner `<> 'draft'` with `42501` and admin `'approved'` with `23514`).
3. **Storage deletion reference guard ([lines 830–871](../supabase/migrations/20261203162500_phase_3_2c_rls_grants_storage.sql#L830-L871)):** Verified and ensured `property_images_storage_delete` places `NOT EXISTS (SELECT 1 FROM public.property_images pi WHERE pi.storage_path = storage.objects.name)` outside `(public.is_admin() OR (...))` so referenced image binaries cannot be deleted by either owners or HTTP admins prior to removing the DB row.
4. **Reproducible security test suite ([`supabase/tests/phase-3-2c-security.sql`](../supabase/tests/phase-3-2c-security.sql)):** Committed a self-contained, transaction-wrapped (`BEGIN ... ROLLBACK`) SQL verification script with explicit prerequisites (`3.2A -> 3.2B -> 3.2C` + Supabase `auth`/`storage` shim or local `supabase start`) and `ON_ERROR_STOP=1` pass/fail assertions (`50` checks total).

### 13.2 Observed Hardening Verification Results (`hh_hard_32c`, port `54399`)
- **Clean migration rebuild (`00_shim.sql -> 3.2A -> 3.2B -> 3.2C`):** Passed with `0` errors.
- **Reproducible suite (`psql -v ON_ERROR_STOP=1 -f supabase/tests/phase-3-2c-security.sql`):** **`50 / 50 PASS, 0 FAIL`**, including:
  - Catalog & privilege checks (`T01`–`T06`): `16/16` RLS ON, `0` FORCE RLS, `57` public + `12` storage policies, `public_property_listings` `security_invoker=true` (`0` hidden columns), `3` buckets, `0` `PUBLIC` table privileges, and `has_column_privilege` checks matching every tightened `INSERT`/`UPDATE` restriction.
  - Seeker narrowed `inquiries` `INSERT` (`T10`, `T11A`–`T11C`): normal inquiry derived `owner_id` + `status='open'` + auto conversation; supplying `status`, `owner_id`, or `created_at` raised `42501`.
  - Owner & Admin `properties` `INSERT` behavior (`T15`–`T21B`): owner insert with spoofed `owner_id` overwrote `owner_id := auth.uid()`, `status='draft'`, `is_verified=false`, `published_at=NULL`; owner forged `status='approved'` (`42501`), `is_verified` (`42501`), and `published_at` (`42501`) were all rejected; authenticated admin insert on behalf of `owner1` succeeded (`status='draft'`, `is_verified=false`) while direct admin `'approved'` insert remained rejected (`23514`) and `owner_id` `UPDATE` remained blocked (`42501`).
  - Storage & regressions (`T24B`–`T28`): draft uploads allowed, invalid/frozen/cross-owner uploads blocked (`42501`), referenced `property-images` (`owner_del=0, admin_del=0`) and `verification-evidence` across all `5` decisions (`owner_del=0, admin_del=0`) protected, `F-08` `ON DELETE CASCADE` (`orphan_children=0`), and historical `DELETE` (`23503`) verified.
- **Not yet verified (pending live Supabase environment):** Local CLI `supabase start` / hosted GoTrue JWT issuance, PostgREST HTTP serialization/errors, and live Storage binary MIME/size/signed-URL enforcement remain unverified until connected to a live Supabase stack.
