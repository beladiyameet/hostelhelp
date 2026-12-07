# HostelHelp — Phase 3.2B Review: Functions, Triggers, Indexes & Security Audit

This document reviews the corrected Phase 3.2B SQL migration [`supabase/migrations/20261202180500_phase_3_2b_functions_triggers_indexes.sql`](../supabase/migrations/20261202180500_phase_3_2b_functions_triggers_indexes.sql), built strictly on top of the approved Phase 3.2A foundation migration.

> **Scope & Execution Notice:** Phase 3.2B is pending independent review and runtime verification. No Supabase connection, local PostgreSQL execution, RLS policy creation, or Storage policy creation was performed in Phase 3.2B. Static verification only was performed on the SQL file.

---

## 1. Privilege Detection & Function Security Model

### 1.1 Why `CURRENT_USER` Failed Inside `SECURITY DEFINER`
In PostgreSQL, inside any `SECURITY DEFINER` function owned by `postgres`, `CURRENT_USER` evaluates to `'postgres'` (the effective owner of the function), regardless of whether the request originated from `anon`, `authenticated`, or `service_role`. Checking `CURRENT_USER IN ('postgres', ...)` inside a `SECURITY DEFINER` trigger would treat every caller as privileged.

### 1.2 Supabase PostgREST Role Switching & Corrected Model
Under Supabase PostgREST, HTTP requests switch to `anon`, `authenticated`, or `service_role` via transaction-local `SET LOCAL ROLE` and verified JWT claim GUCs (`auth.role()`, `auth.uid()`), while connection pooling keeps `SESSION_USER = 'authenticator'`. Direct SQL migrations / maintenance connections run with `auth.role() IS NULL` and `SESSION_USER IN ('postgres', 'supabase_admin')`.

To preserve strict boundaries without `CURRENT_USER` flaws or trigger-bypass bugs:

1. **Caller Privilege Detection Inside `SECURITY DEFINER` Functions**:
   - **`public.is_service_role_or_db_admin()`** (`SECURITY INVOKER`, `SET search_path = ''`): Returns `true` **only** when `COALESCE(auth.role(), '') = 'service_role'` OR `(auth.role() IS NULL AND SESSION_USER IN ('postgres', 'supabase_admin'))`. Never trusts `CURRENT_USER`, client metadata, or `SESSION_USER = 'authenticator'`.
   - **`public.is_admin()`** (`SECURITY DEFINER`, `SET search_path = ''`, granted strictly to `authenticated`): Verifies `COALESCE(auth.role(), '') = 'authenticated'`, `auth.uid() IS NOT NULL`, and an active non-retired `role = 'admin'` row in `public.profiles`.
2. **Pure Guard Triggers (`SECURITY INVOKER`) for Internal Trigger / RPC Isolation**:
   - Triggers that do not need to read RLS-protected tables (`protect_public_profiles_before_update`, `protect_conversations_before_write`, `protect_messages_before_update_delete`, `prevent_client_history_delete`) run as **`SECURITY INVOKER`**.
   - When an ordinary client (`anon` or `authenticated`) executes direct `INSERT`/`UPDATE`/`DELETE`, `CURRENT_USER` is `'anon'` or `'authenticated'` → **rejected** (`42501`).
   - When our own `SECURITY DEFINER` functions/triggers (`sync_public_profile_from_profile`, `create_conversation_after_inquiry_insert`, `update_conversation_after_message_insert`, `mark_conversation_messages_read`) write after validating caller authorization, `CURRENT_USER` inside the `SECURITY INVOKER` guard switches to the trusted function owner (`'postgres'`) → **allowed**.

---

## 2. Functions Inventory (28 Functions)

| Function | Timing / Usage | Security Mode | Privilege / Authorization Rule | `EXECUTE` Grants |
| :--- | :--- | :--- | :--- | :--- |
| `public.is_service_role_or_db_admin()` | Helper | `SECURITY INVOKER` | `auth.role() = 'service_role'` OR (`auth.role() IS NULL` & `SESSION_USER IN ('postgres', 'supabase_admin')`). | `authenticated`, `service_role` *(revoked `PUBLIC`)* |
| `public.is_admin()` | Helper / RLS | `SECURITY DEFINER` | `auth.role() = 'authenticated'`, `auth.uid() IS NOT NULL`, active admin in `public.profiles`. | `authenticated` *(revoked `PUBLIC`, `anon`)* |
| `public.property_has_available_room(uuid)` | Helper / RLS / RPC | `SECURITY DEFINER` | Returns `true` only if property is `approved`, `is_available`, non-archived AND has `>= 1` available room (`available_beds > 0`, `archived_at IS NULL`). | `anon`, `authenticated` *(revoked `PUBLIC`)* |
| `public.set_updated_at()` | `BEFORE UPDATE` (`trg_90_*`) | `SECURITY INVOKER` | Stamps `NEW.updated_at := pg_catalog.now()`. | Revoked `PUBLIC` |
| `public.handle_new_user()` | `AFTER INSERT` on `auth.users` | `SECURITY DEFINER` | Permits only `'seeker'` or `'owner'`; rejects `'admin'`; creates `profiles` + `public_profiles`. | Revoked `PUBLIC` |
| `public.protect_profiles_before_update()` | `BEFORE UPDATE` on `profiles` | `SECURITY DEFINER` | Uses `is_service_role_or_db_admin() OR is_admin()`; enforces `auth.role() = 'authenticated'`, `auth.uid() = OLD.id`, active non-retired profile (`OLD.is_active = true AND OLD.deleted_at IS NULL`), and locks `id`, `email`, `role`, `is_verified_owner`, `is_active`, `deleted_at`, `created_at`. | Revoked `PUBLIC` |
| `public.sync_public_profile_from_profile()` | `AFTER UPDATE` on `profiles` | `SECURITY DEFINER` | One-way sync of `user_type`, `is_verified_owner`, and retirement scrubbing to `public_profiles`. | Revoked `PUBLIC` |
| `public.protect_public_profiles_before_update()` | `BEFORE UPDATE` on `public_profiles` | `SECURITY INVOKER` | Allows trusted internal sync (`CURRENT_USER = 'postgres'`), `service_role`, or `is_admin()`; requires authenticated ownership (`auth.uid() = OLD.id`), active non-retired `profiles` state, blocks edits to `user_type`, `is_verified_owner`, `id`, `created_at`, and non-owner `host_display_name`. | Revoked `PUBLIC` |
| `public.guard_properties_before_insert()` | `BEFORE INSERT` on `properties` | `SECURITY DEFINER` | Uses `is_service_role_or_db_admin()`; forces active `owner` role, `owner_id = auth.uid()`, `status = 'draft'`, `is_verified = false` for owners, and blocks non-`service_role` direct admin `INSERT` as `'approved'` or `is_verified = true`. | Revoked `PUBLIC` |
| `public.guard_properties_before_update()` | `BEFORE UPDATE` on `properties` | `SECURITY DEFINER` | Uses `is_service_role_or_db_admin() OR is_admin()`; requires active non-retired `'owner'` (`auth.uid() = OLD.owner_id`), locks `suspended` listings and **freezes listings with a `'pending'` verification record** for owners, permits safe availability/soft-archive updates on `approved` listings, requires material edits/unarchiving to transition off `approved`, clears `is_verified = false` off `approved`, and enforces approval prerequisites (`verification_records.decision = 'approved'` with **`vr.created_at >= OLD.updated_at`**, `>= 1` image, `>= 1` non-archived room). | Revoked `PUBLIC` |
| `public.prevent_property_delete_with_history()` | `BEFORE DELETE` on `properties` | `SECURITY DEFINER` | Allows `is_service_role_or_db_admin()`, or `is_admin()`, or an active non-retired `'owner'` (`auth.role() = 'authenticated'`, `auth.uid() = OLD.owner_id`) deleting an unreferenced `'draft'` property; blocks deleting properties with inquiries, conversations, verification, or reports. | Revoked `PUBLIC` |
| `public.handle_property_owner_transfer()` | `AFTER UPDATE OF owner_id` on `properties` | `SECURITY DEFINER` | Closes active inquiries (`status = 'closed'`) and notifies seekers without exposing historical threads to new owner. | Revoked `PUBLIC` |
| `public.validate_room_options_before_write()` | `BEFORE INSERT OR UPDATE` on `room_options` | `SECURITY DEFINER` | Locks parent `properties FOR UPDATE`; enforces active non-retired `'owner'` ownership (`auth.uid() = properties.owner_id`), immutable `id`/`property_id`/`created_at`, non-suspended property, **review-queue freeze on additions/material/archive changes while a `'pending'` verification exists**; permits safe bed/availability/order updates (`available_beds`, `is_available`, `sort_order`). | Revoked `PUBLIC` |
| `public.prevent_room_option_delete_with_inquiries()` | `BEFORE DELETE` on `room_options` | `SECURITY DEFINER` | Locks parent `properties FOR UPDATE`; allows `is_service_role_or_db_admin()`, `is_admin()`, or an active non-retired `'owner'` on a non-suspended property with no `'pending'` verification record; blocks deleting inquiry-referenced rows or the last active room option on `approved`/`pending` properties. | Revoked `PUBLIC` |
| `public.guard_property_images_before_write()` | `BEFORE INSERT OR UPDATE` on `property_images` | `SECURITY DEFINER` | Locks parent `properties FOR UPDATE`; enforces active owner ownership, immutable `id`/`property_id`/`created_at`, blocks `suspended`/`archived` writes, **blocks owner inserts, `storage_path` replacements, and `is_cover` changes while a `'pending'` verification exists**, and requires re-review for file changes on `approved` listings. | Revoked `PUBLIC` |
| `public.guard_property_images_before_delete()` | `BEFORE DELETE` on `property_images` | `SECURITY DEFINER` | Locks parent `properties FOR UPDATE`; enforces active non-retired `'owner'` ownership, blocks deletes on `archived`/`suspended` properties or **while a `'pending'` verification exists**, and prevents deleting the last image on `approved` or `pending` properties. | Revoked `PUBLIC` |
| `public.validate_inquiry_before_insert()` | `BEFORE INSERT` on `inquiries` | `SECURITY DEFINER` | Uses `is_service_role_or_db_admin()`; forces `seeker_id = auth.uid()`, active seeker role, approved/available/non-archived property, derived `owner_id`, and `occupant_count` capacity/bed checks. | Revoked `PUBLIC` |
| `public.guard_inquiry_before_update()` | `BEFORE UPDATE` on `inquiries` | `SECURITY DEFINER` | Uses `is_service_role_or_db_admin() OR is_admin()`; verifies active non-retired matching participant (`seeker` or `owner`), locks all non-status columns, restricts seekers to withdrawing active inquiries and owners to strict forward-only transitions (`open` -> `responded`/`visit_scheduled`/`closed`, `responded` -> `visit_scheduled`/`closed`, `visit_scheduled` -> `closed`). | Revoked `PUBLIC` |
| `public.create_conversation_after_inquiry_insert()` | `AFTER INSERT` on `inquiries` | `SECURITY DEFINER` | Inserts aligned 1:1 `conversations` row as `postgres` (passes `protect_conversations_before_write()`). | Revoked `PUBLIC` |
| `public.prevent_client_history_delete()` | `BEFORE DELETE` on `inquiries`, `verification_records`, `reports` | `SECURITY INVOKER` | Blocks all `anon`/`authenticated` (including admins over HTTP) from hard-deleting historical records; allows `service_role`/DB retention cleanup. | Revoked `PUBLIC` |
| `public.protect_conversations_before_write()` | `BEFORE INSERT OR UPDATE OR DELETE` on `conversations` | `SECURITY INVOKER` | Blocks all direct `anon`/`authenticated` writes; allows internal `SECURITY DEFINER` triggers/RPCs (`CURRENT_USER = 'postgres'`) and `service_role`. | Revoked `PUBLIC` |
| `public.validate_message_before_insert()` | `BEFORE INSERT` on `messages` | `SECURITY DEFINER` | Uses `is_service_role_or_db_admin()`; requires active non-retired participant matching slot role (`v_seeker_id`=`'seeker'`, `v_owner_id`=`'owner'`), derives `sender_id = auth.uid()`, `is_read = false`, `read_at = NULL`, and checks active inquiry state. | Revoked `PUBLIC` |
| `public.protect_messages_before_update_delete()` | `BEFORE UPDATE OR DELETE` on `messages` | `SECURITY INVOKER` | Blocks direct client `UPDATE`/`DELETE`; allows `mark_conversation_messages_read()` (`CURRENT_USER = 'postgres'`) and `service_role`. | Revoked `PUBLIC` |
| `public.update_conversation_after_message_insert()` | `AFTER INSERT` on `messages` | `SECURITY DEFINER` | Updates `last_message_at` and increments recipient unread counter on `conversations`. | Revoked `PUBLIC` |
| `public.mark_conversation_messages_read(uuid)` | Trusted RPC | `SECURITY DEFINER` | Verifies `auth.role() = 'authenticated'`, active non-retired participant matching slot role (`v_seeker_id`=`'seeker'`, `v_owner_id`=`'owner'`), marks incoming messages read, and resets only caller's unread count. | `authenticated` *(revoked `PUBLIC`, `anon`)* |
| `public.guard_verification_records_before_insert()` | `BEFORE INSERT` on `verification_records` | `SECURITY DEFINER` | Locks parent `properties FOR UPDATE`; uses `is_service_role_or_db_admin()` only for privileged bypass; blocks admin `INSERT` spoofing, enforces active non-retired `'owner'` ownership, allowed status (`draft`/`pending`/`rejected`), `'pending'` reset, and prevents duplicate `'pending'` submissions (`23505`, backed by `uq_verification_one_pending_per_property`). | Revoked `PUBLIC` |
| `public.guard_verification_records_before_update()` | `BEFORE UPDATE` on `verification_records` | `SECURITY DEFINER` | Locks parent `properties FOR UPDATE` for non-service reviews; splits `is_service_role_or_db_admin()` vs `is_admin()`; locks immutable submission fields, rejects `'approved'` when `OLD.created_at < properties.updated_at` (`23514`), enforces allowed decision transitions, rejects reviewer-metadata-only edits, and forces DB-derived `reviewed_by := auth.uid()` and `reviewed_at`. | Revoked `PUBLIC` |
| `public.guard_reports_before_write()` | `BEFORE INSERT OR UPDATE` on `reports` | `SECURITY DEFINER` | Splits `is_service_role_or_db_admin()` vs `is_admin()`; requires active non-retired `'seeker'`/`'owner'` on `INSERT`, derives `reporter_id = auth.uid()` and `status = 'open'`; locks original report columns on admin `UPDATE`, blocks non-action `reviewed_by` edits, prevents reverting moderated reports to `'open'`, and derives `reviewed_by := auth.uid()`. | Revoked `PUBLIC` |

---

## 3. SQL Syntax Corrections Applied
- Replaced invalid `pg_catalog.coalesce(...)` with standard SQL `COALESCE(...)`.
- Replaced invalid `pg_catalog.nullif(...)` with standard SQL `NULLIF(...)`.
- Replaced invalid `pg_catalog.current_user` with SQL keyword `CURRENT_USER` (and restricted its use strictly to `SECURITY INVOKER` pure-guard triggers, never inside `SECURITY DEFINER` functions).
- Verified all `pg_catalog.*` references (`now()`, `lower()`, `btrim()`, `char_length()`, `split_part()`) are valid `pg_catalog` functions compatible with `SET search_path = ''`.

---

## 4. Trigger Execution Order & Recursion Analysis
- Across **33 triggers**, `trg_10_*` (`BEFORE` validation/guard triggers, including `trg_10_property_images_before_write_guard` and `trg_10_property_images_before_delete_protect`) execute before `trg_90_*` (`set_updated_at()`), ensuring timestamps update only if validation succeeds.
- `trg_20_*` (`AFTER` triggers) execute one-way downstream propagation:
  - `profiles` → `public_profiles` (never writes back to `profiles`).
  - `properties` (`owner_id` change only) → `inquiries` + `notifications` (never writes back to `properties`).
  - `inquiries` → `conversations` (never writes back to `inquiries`).
  - `messages` → `conversations` (never writes back to `messages`).
- **Zero trigger loops** exist anywhere in the trigger graph.

---

## 5. Privilege Matrix (Before Phase 3.2C RLS)

| Protected Operation | Anonymous (`anon`) | Seeker (`authenticated`) | Owner (`authenticated`) | Verified Admin (`is_admin()`) | Service Role / DB Admin |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Public signup (`seeker` / `owner`) | Allowed *(Auth)* | — | — | — | Allowed |
| Public signup requesting `role = 'admin'` | **Rejected (`42501`)** | — | — | — | **Rejected (`42501`)** *(via signup trigger)* |
| Modify `profiles.role`, `is_verified_owner`, `is_active`, `email` | **Rejected** | **Rejected (`42501`)** | **Rejected (`42501`)** | Allowed | Allowed |
| Modify `public_profiles.user_type` or `is_verified_owner` directly | **Rejected** | **Rejected (`42501`)** | **Rejected (`42501`)** | Allowed | Allowed *(+ internal sync)* |
| Create `properties` (`draft`, own `owner_id`) | **Rejected (`42501`)** | **Rejected (`42501`)** | Allowed *(active owner, `'draft'` only)* | Allowed *(non-`'approved'`, non-verified initial insert)* | Allowed |
| Delete unreferenced `draft` `properties` | **Rejected (`42501`)** | **Rejected (`42501`)** | Own active `draft` only *(history blocked)* | Unreferenced `draft` only | Allowed *(retention/admin cleanup)* |
| Set `properties.status = 'approved'` / `'suspended'` or `is_verified = true` | **Rejected (`42501`)** | **Rejected (`42501`)** | **Rejected (`42501`)** | Allowed *(requires `approved` verification record, `>= 1` image, `>= 1` room)* | Allowed |
| Safe availability/archive edits vs material edits on `approved` property & room options | **Rejected (`42501`)** | **Rejected (`42501`)** | Safe allowed; material requires `draft`/`pending` | Allowed | Allowed |
| Manage `property_images` (metadata vs new/replaced file on `approved`, last image delete) | **Rejected (`42501`)** | **Rejected (`42501`)** | Own only *(metadata allowed; file change requires re-review; last image protected)* | Allowed *(last image protected on `approved`/`pending`)* | Allowed |
| Submit `inquiries` on eligible property & room capacity | **Rejected (`42501`)** | Allowed | **Rejected (`42501`)** | **Rejected (`42501`)** *(if not seeker)* | Allowed |
| Update `inquiries.status` (`withdraw` / `owner response` / `close`) | **Rejected (`42501`)** | Withdraw own active only *(active seeker)* | Forward-only (`responded`/`visit_scheduled`/`closed`) on own active *(active owner)* | Allowed *(e.g. transfer)* | Allowed |
| Direct `INSERT` / `UPDATE` / `DELETE` on `conversations` | **Rejected (`42501`)** | **Rejected (`42501`)** | **Rejected (`42501`)** | **Rejected (`42501`)** | Allowed *(+ internal triggers/RPC)* |
| Send `messages` in active conversation where user is participant | **Rejected (`42501`)** | Allowed *(active seeker, own threads)* | Allowed *(active owner, own threads)* | **Rejected (`42501`)** *(unless active seeker/owner)* | Allowed |
| Direct `UPDATE` / `DELETE` on `messages` (`body`, `sender_id`, `is_read`) | **Rejected (`42501`)** | **Rejected (`42501`)** | **Rejected (`42501`)** | **Rejected (`42501`)** | Allowed *(+ read RPC)* |
| Call `mark_conversation_messages_read(conv_id)` | **Revoked** | Allowed *(active own threads)* | Allowed *(active own threads)* | **Rejected (`42501`)** *(unless active participant)* | — *(requires `auth.uid()`)* |
| Submit `verification_records` for property | **Rejected (`42501`)** | **Rejected (`42501`)** | Allowed *(active non-retired owner, own non-archived draft/pending/rejected)* | **Rejected (`42501`)** *(non-owner admin cannot spoof submissions)* | Allowed |
| Update `verification_records` review vs immutable submission fields | **Rejected (`42501`)** | **Rejected (`42501`)** | **Rejected (`42501`)** | Review actions only *(`reviewed_by := auth.uid()`, DB `reviewed_at`, allowed transitions; submission & metadata-only locked)* | Allowed *(full maintenance)* |
| Submit `reports` / update `reports` moderation fields | **Rejected (`42501`)** | Submit own active (`status = 'open'`); no `UPDATE` | Submit own active (`status = 'open'`); no `UPDATE` | Moderation only (`status`, `resolution_notes`, `reviewed_by := auth.uid()`; original submission locked) | Allowed *(incl. retirement `reporter_id = NULL`)* |
| Hard `DELETE` historical `inquiries`, `verification_records`, `reports` | **Rejected (`42501`)** | **Rejected (`42501`)** | **Rejected (`42501`)** | **Rejected (`42501`)** | Allowed *(retention purge only)* |

### 5.1 Allowed Inquiry Status Transitions (`guard_inquiry_before_update()`)

| Actor | Current Status (`OLD.status`) | Allowed Next Status (`NEW.status`) | Rejected Transitions (`42501`) |
| :--- | :--- | :--- | :--- |
| **Seeker** (`auth.uid() = OLD.seeker_id`) | `open`, `responded`, `visit_scheduled` | `withdrawn` | Re-withdrawing (`withdrawn -> withdrawn`), transitioning out of `closed`, or setting `open` / `responded` / `visit_scheduled` / `closed` |
| **Owner** (`auth.uid() = OLD.owner_id`) | `open` | `responded`, `visit_scheduled`, `closed` | Repeated `open -> open`, or `withdrawn` |
| **Owner** (`auth.uid() = OLD.owner_id`) | `responded` | `visit_scheduled`, `closed` | Backward `responded -> open`, repeated `responded -> responded`, or `withdrawn` |
| **Owner** (`auth.uid() = OLD.owner_id`) | `visit_scheduled` | `closed` | Backward `visit_scheduled -> open` / `responded`, repeated `visit_scheduled -> visit_scheduled`, or `withdrawn` |
| **Seeker / Owner** | `closed`, `withdrawn` | *(none)* | All transitions out of terminal states |
| **Admin / `service_role`** | Any | Any valid status | Preserved for administrative overrides and `handle_property_owner_transfer()` auto-closure |

### 5.2 Property Approval vs. Public Room Availability Requirements

The Phase 3.2B triggers intentionally distinguish between a **non-archived room option** (`archived_at IS NULL`) and an **available room option with open beds** (`is_available = true AND available_beds > 0 AND archived_at IS NULL`):

| Lifecycle Stage | Room Requirement Enforced | Rationale |
| :--- | :--- | :--- |
| **Owner Submission** (`draft` / `rejected` / `approved` → `pending` in `guard_properties_before_update()`) | `>= 1` **available room option** (`is_available = true AND available_beds > 0 AND archived_at IS NULL`), `>= 1` image, valid `host_display_name` | Prevents owners from submitting empty or non-bookable listings for review. |
| **Admin Approval** (`status = 'approved'` or `is_verified = true` in `guard_properties_before_update()`) | `>= 1` **non-archived room option** (`archived_at IS NULL`), non-archived property, `>= 1` image, and latest `verification_records.decision = 'approved'` | Admin approval does **not** require `available_beds > 0` at the exact timestamp of approval (e.g., if rooms temporarily become full while pending review). |
| **Public Discovery & Inquiries** (`property_has_available_room(uuid)` and `validate_inquiry_before_insert()`) | Parent property `status = 'approved' AND is_available = true AND archived_at IS NULL` **AND** `>= 1` **available room option** (`is_available = true AND available_beds > 0 AND archived_at IS NULL`) | Temporarily full approved listings (`available_beds = 0` or `is_available = false`) automatically hide from public search and inquiries without losing admin `approved` status, reappearing once beds open again. |

### 5.3 Verification Decision Transitions & Ambiguities (`guard_verification_records_before_update()`)

| Caller | Current (`OLD.decision`) | Allowed Next (`NEW.decision`) | Rejected / Protected Behaviour |
| :--- | :--- | :--- | :--- |
| **Authenticated Admin** (`is_admin()`) | `pending` | `pending` *(notes/checklist only)*, `approved`, `rejected`, `changes_requested`, `suspended` | Cannot change `id`, `property_id`, `submitted_by`, `evidence_*`, `created_at` (`42501`); cannot modify only `reviewed_by`/`reviewed_at` (`42501`); `reviewed_by := auth.uid()` and `reviewed_at` (`OLD.reviewed_at` if `'pending'`, `now()` otherwise) enforced inside DB. |
| **Authenticated Admin** (`is_admin()`) | `changes_requested` | `changes_requested` *(notes/checklist)*, `approved`, `rejected`, `suspended` | Reverting to `pending` rejected (`42501`). |
| **Authenticated Admin** (`is_admin()`) | `approved` | `approved` *(notes/checklist)*, `suspended`, `changes_requested`, `rejected` | Reverting to `pending` rejected (`42501`). |
| **Authenticated Admin** (`is_admin()`) | `suspended` | `suspended` *(notes/checklist)*, `approved`, `rejected`, `changes_requested` | Reverting to `pending` rejected (`42501`); owners cannot submit new rows while property is `suspended`. |
| **Authenticated Admin** (`is_admin()`) | `rejected` | `rejected` *(notes/checklist only)* | Transitioning decision out of `rejected` is blocked for ordinary admins (`42501`) because documented re-submission creates a new `'pending'` record via `INSERT`. |
| **Service Role / DB Admin** | Any | Any valid Phase 3.2A `decision` | Preserved for administrative repair/maintenance; defaults `reviewed_by` / `reviewed_at` when finalizing decisions. |

> **Documented Transition Ambiguity:** Phase 3.1/3.2A documentation defines the five valid `decision` states (`pending`, `approved`, `rejected`, `changes_requested`, `suspended`) and establishes that re-submitted listings create a new `'pending'` record while `suspended` properties block owner submissions, without prescribing whether admins may resolve `'changes_requested'` in-place vs. always requiring a fresh submission row. Phase 3.2B blocks reverting to `'pending'` and blocks transitioning out of `'rejected'`, while allowing admin `'changes_requested'`/`'approved'`/`'suspended'` moderation paths and full `service_role` maintenance; finalize any stricter product-specific constraint before production launch if needed.

### 5.4 Report Submission & Moderation Protections (`guard_reports_before_write()`)

- **Ordinary `INSERT` (`seeker` / `owner`)**: Requires `auth.role() = 'authenticated'`, non-null `auth.uid()`, and an active non-retired `'seeker'` or `'owner'` profile (`is_active = true AND deleted_at IS NULL`). Forces `NEW.reporter_id := auth.uid()`, `NEW.status := 'open'`, `NEW.reviewed_by := NULL`, and `NEW.resolution_notes := NULL`.
- **Authenticated Admin `UPDATE`**: Protects all original submission fields defined in Phase 3.2A (`id`, `property_id`, `reporter_id`, `reason`, `details`, `created_at` — `reports` has no separate `evidence` columns), rejects `reviewed_by`-only edits without a `status` or `resolution_notes` moderation action (`42501`), prevents reverting moderated reports back to `'open'`, and derives `NEW.reviewed_by := auth.uid()`.
- **Service Role / DB Admin Maintenance**: Preserved for retirement anonymization (`reports.reporter_id := NULL`) and system maintenance.

---

## 6. Indexes (`26` Secondary Performance + `1` Partial Unique Verification Index = `27` Indexes)

All 26 performance indexes remain non-redundant with Phase 3.2A PKs, `UNIQUE` constraints, and partial unique indexes (`uq_property_images_cover`, `uq_inquiries_active_pair`, `uq_reports_open_user_property`), covering city/college lookups, active role queries, public property search (`status = 'approved' AND is_available AND archived_at IS NULL`), owner dashboards, geo coordinates, room options, property images, reverse amenity filters, favourites, seeker/owner inquiries, participant conversation inboxes, chronological messages, verification/report queues, and unread notifications. In addition, `uq_verification_one_pending_per_property` (`UNIQUE` on `verification_records(property_id) WHERE decision = 'pending'`) reinforces `FOR UPDATE` locking to guarantee at most one pending submission per property.

---

## 7. Static Checks Performed vs. Runtime Tests Not Performed

### A. Static Checks Actually Performed
1. Verified zero occurrences of `pg_catalog.coalesce`, `pg_catalog.nullif`, or `pg_catalog.current_user`.
2. Verified zero occurrences of `CURRENT_USER` inside any `SECURITY DEFINER` function.
3. Verified all 28 functions enforce `SET search_path = ''`, `REVOKE ALL FROM PUBLIC`, and minimal explicit `EXECUTE` grants.
4. Verified zero RLS policies (`CREATE POLICY`, `ENABLE ROW LEVEL SECURITY`, `CREATE VIEW`), zero Storage buckets/policies, and zero frontend modifications; verified all `NEW.*`/`OLD.*` column references exist in Phase 3.2A and all triggers/indexes point to existing Phase 3.2A tables and Phase 3.2B functions with zero duplicate declarations, duplicate triggers, or duplicate indexes.
5. Verified trigger ordering across all 33 triggers (`trg_10_*` → `trg_90_*` → `trg_20_*`) and confirmed no circular trigger paths exist.
6. Confirmed Phase 3.2A `reports.reporter_id` conflict resolution: `reporter_id` cannot be `NOT NULL` alongside `ON DELETE SET NULL`; Phase 3.2A correctly defines `reporter_id uuid NULL`, `FOREIGN KEY (reporter_id) REFERENCES public.profiles(id) ON DELETE SET NULL`, and partial unique index `uq_reports_open_user_property` (`WHERE reporter_id IS NOT NULL AND status IN ('open', 'under_review')`), while Phase 3.2B enforces `reporter_id := auth.uid()` on `INSERT`.
7. Confirmed Phase 3.2A `chk_profiles_role_user_type` constraint (`20261202175000_phase_3_2a_database_foundation.sql`, lines 125–136) explicitly enforces `user_type IS NOT NULL AND user_type IN ('student', 'working_professional')` for `'seeker'` and `user_type IS NULL` for `'owner'`/`'admin'`.

### B. Runtime Tests Documented (NOT EXECUTED — Reconciled 35-Scenario Master Inventory)

> Canonical master table synchronized 1:1 with [`docs/phase-3-2b-completion/05-runtime-test-plan.md`](./phase-3-2b-completion/05-runtime-test-plan.md) (**0 executed — 38 NOT EXECUTED**).

| # | Category | Test Scenario | Expected Outcome | Status |
| :---: | :--- | :--- | :--- | :---: |
| 1 | Auth Signup | Register with `role = 'seeker'` (`student`/`working_professional`) and `'owner'` | `profiles` + `public_profiles` created; owner `user_type = NULL`. | **Not Executed** |
| 2 | Privilege Escalation | Public signup passes `raw_user_meta_data = {"role": "admin"}` | Rejected (`42501`) by `handle_new_user()`. | **Not Executed** |
| 3 | Privilege Escalation | Seeker runs `UPDATE profiles SET role = 'admin', is_verified_owner = true` | Rejected (`42501`) by `protect_profiles_before_update()`. | **Not Executed** |
| 4 | Profile Ownership | User A updates User B's `profiles` or retired user edits own `profiles` | Rejected (`42501`) by `protect_profiles_before_update()`. | **Not Executed** |
| 5 | Public Profile Guard | Non-owner sets `host_display_name`, User A edits User B's `public_profiles`, or inactive user updates `public_profiles` | Rejected (`42501`) by `protect_public_profiles_before_update()`; `sync_public_profile_from_profile()` internal sync still succeeds. | **Not Executed** |
| 6 | Property Creation & Admin Insert | Owner inserts `'approved'` draft; Admin inserts brand-new property as `'approved'` or `is_verified = true` | Both rejected (`42501` / `23514`) by `guard_properties_before_insert()`. | **Not Executed** |
| 7 | Property Self-Approval | Owner sets `status = 'approved'` or `is_verified = true` | Rejected (`42501`) by `guard_properties_before_update()`. | **Not Executed** |
| 8 | Suspended Listing Freeze | Owner edits `title`, `is_available`, `archived_at`, room options, or images on a `'suspended'` property | Rejected (`42501`) across property, room, and image triggers. | **Not Executed** |
| 9 | Admin Suspension Sequence | Admin sets latest `verification_records.decision = 'suspended'`, then sets `properties.status = 'suspended'` | Succeeds; `guard_properties_before_update()` clears `NEW.is_verified := false` cleanly. | **Not Executed** |
| 10 | Draft Deletion Ownership | Non-owner, `anon`, or inactive owner deletes `'draft'`; owner deletes property with history | Non-owner/inactive rejected (`42501`); referenced rejected (`23503`). | **Not Executed** |
| 11 | Property Material Edit Bypass | Owner edits `title`/`address_line`/`property_type` or unarchives `'approved'` property while keeping `'approved'` | Rejected (`42501`); toggling `is_available` or setting `archived_at` succeeds; moving to `'draft'`/`'pending'` clears `is_verified = false`. | **Not Executed** |
| 12 | Room Option Moderation & Immutables | Owner adds/edits material room fields on `'approved'` parent, alters `id`/`property_id`/`created_at`, or edits while inactive | Rejected (`42501`) by `validate_room_options_before_write()`; safe edits (`available_beds`, `is_available`, `sort_order`, `archived_at`) succeed. | **Not Executed** |
| 13 | Room Option Deletion | Inactive owner deletes room; owner deletes inquiry-linked room or last active room on `'approved'`/`'pending'` property | Inactive (`42501`), inquiry-linked (`23503`), last active (`23514`) rejected. | **Not Executed** |
| 14 | Property Image Protection | Non-owner/inactive writes/deletes image, alters `id`/`property_id`/`created_at`, adds/replaces `storage_path` on `'approved'` listing, or deletes last image on `'approved'`/`'pending'` | Rejected (`42501` / `23514`); metadata edits (`caption`, `sort_order`, `is_cover`) succeed for active owner. | **Not Executed** |
| 15 | Property Approval Prerequisites | Admin approves property lacking image, non-archived room, or latest `'approved'` verification record; approves listing whose non-archived rooms have `0` free beds | Missing prerequisites rejected (`23514`); valid approval with `0` free beds succeeds while `property_has_available_room()` returns `false`. | **Not Executed** |
| 16 | Inquiry Insertion Bounds | Inquiry on `draft`/`archived`/`full` room or `occupant_count` > capacity/`available_beds`/`12`; self-inquiry (`seeker_id = owner_id`) | Rejected (`23514`); `1–12` occupants succeed when room capacity/beds allow. | **Not Executed** |
| 17 | Inquiry Update Guards | Inactive participant updates status; owner attempts backward (`visit_scheduled -> responded`) or repeated transition; participant edits `occupant_count` | Rejected (`42501`) by `guard_inquiry_before_update()`; active withdrawal and forward progression succeed. | **Not Executed** |
| 18 | Ownership Transfer | Admin updates `properties.owner_id` | `handle_property_owner_transfer()` closes open inquiries (`'closed'`) and notifies seekers without exposing old threads. | **Not Executed** |
| 19 | Conversations Direct Write | `anon`, seeker, owner, or admin executes `INSERT`/`UPDATE`/`DELETE` on `conversations` | Rejected (`42501`) by `protect_conversations_before_write()`. | **Not Executed** |
| 20 | Messages Spoofing & Role Match | Inactive user, non-participant, or role-mismatched caller inserts message; caller spoofs `sender_id`/`is_read`/`read_at` | Invalid callers rejected (`42501`); valid participant gets `sender_id := auth.uid()`, `is_read := false`, `read_at := NULL`. | **Not Executed** |
| 21 | Messages Direct Update / Delete | Client attempts `UPDATE`/`DELETE` on `messages` | Rejected (`42501`) by `protect_messages_before_update_delete()`. | **Not Executed** |
| 22 | Unread Count & Read RPC | Seeker sends message → owner unread count increments → owner calls `mark_conversation_messages_read(conv_id)` | Counter increments `+1`; RPC marks incoming messages read and resets only caller's counter. | **Not Executed** |
| 23 | Read RPC Unauthorized / Inactive | `anon`, non-participant, retired participant, or role-mismatched caller calls `mark_conversation_messages_read()` | Permission denied (`anon`) or rejected (`42501`). | **Not Executed** |
| 24 | Verification Insert Escalation | Non-owner, inactive owner, or admin runs `INSERT INTO verification_records` with `decision = 'approved'` / spoofed `submitted_by` | Rejected (`42501`) by `guard_verification_records_before_insert()` (only `service_role` bypasses). | **Not Executed** |
| 25 | Verification Review & Immutables | Admin edits `property_id`/`submitted_by`/`evidence_*`/`created_at`, modifies only `reviewed_by`/`reviewed_at`, or spoofs `reviewed_by` | Tampering/metadata-only rejected (`42501`); review actions force `reviewed_by := auth.uid()` and DB `reviewed_at`. | **Not Executed** |
| 26 | Verification Decision Transitions | Admin reverts reviewed record to `'pending'` or updates decision out of `'rejected'`; updates `pending -> approved` / `approved -> suspended` | Invalid transitions rejected (`42501`); valid transitions succeed. | **Not Executed** |
| 27 | Reports Insert Spoofing | Inactive user inserts report; admin or active seeker/owner spoofs `reporter_id` or `status = 'resolved'` | Inactive/admin role-restricted rejected (`42501`); active seeker/owner forced to `reporter_id := auth.uid()`, `status := 'open'`, `reviewed_by := NULL`. | **Not Executed** |
| 28 | Reports Update & Immutables | Admin edits `property_id`/`reporter_id`/`reason`/`details`/`created_at`, modifies only `reviewed_by`, reverts to `'open'`, or spoofs `reviewed_by` | Rejected (`42501`); valid moderation forces `reviewed_by := auth.uid()`; `service_role` retirement scrub (`reporter_id = NULL`) preserved. | **Not Executed** |
| 29 | Historical Hard Delete | Client (`anon`, seeker, owner, admin over HTTP) deletes `inquiries`, `verification_records`, or `reports` | Rejected (`42501`) by `prevent_client_history_delete()`. | **Not Executed** |
| 30 | RPC `search_path` Hardening | `anon` calls `property_has_available_room(draft_id)` | Returns `false` safely without leaking private listing existence. | **Not Executed** |
| 31 | Trigger Graph Recursion | Execute signup, profile retirement, ownership transfer, and inquiry + message + read RPC flows | Zero infinite recursion or `stack depth limit exceeded`. | **Not Executed** |
| 32 | `service_role` Maintenance | Retirement scrub disables profile, scrubs `public_profiles`, sets `reports.reporter_id = NULL`, and archives properties | Succeeds cleanly under `service_role`. | **Not Executed** |
| 33 | Verification Freshness (`created_at >= updated_at`) | Owner submits `VR1 ('pending')`, property `updated_at` advances past `VR1.created_at` (Scenario A), and admin attempts to mark `VR1 = 'approved'` or approve `properties` (`reviewed_at` > `updated_at`) | Rejected (`23514`) by both `guard_verification_records_before_update()` and `guard_properties_before_update()` because `VR1.created_at < properties.updated_at`. | **Not Executed** |
| 34 | Duplicate Pending Concurrency | Owner double-submits or two concurrent `READ COMMITTED` transactions insert `'pending'` `verification_records` for the same property | Parent `properties FOR UPDATE` lock + `uq_verification_one_pending_per_property` enforce single `'pending'` row (`23505`). | **Not Executed** |
| 35 | Archived Image Deletion | Owner deletes image on an `archived_at IS NOT NULL` property | Rejected (`42501`) by `guard_property_images_before_delete()`. | **Not Executed** |
| 36 | Review-Queue Freeze & Bypass | While `'pending'` `VR1` exists, owner attempts material `properties` edit, `'pending' -> 'draft'` withdrawal, `room_options` `INSERT`/material `UPDATE`/`DELETE`, or `property_images` `INSERT`/`storage_path`/`is_cover`/`DELETE` | All rejected (`42501`), while safe bed-availability updates (`available_beds`, `is_available`, `sort_order`) remain allowed. | **Not Executed** |
| 37 | `changes_requested` Resubmission Lifecycle | Owner submits `VR1` → Admin sets `'changes_requested'` → Freeze releases (`VR1` immutable) → Owner edits property/rooms/images → Owner inserts `VR2 ('pending')` → Admin approves `VR2` then `properties` (trying `VR1` fails) | `VR1` stays immutable `'changes_requested'`, `VR2` becomes latest `'pending'`, approving via `VR1` fails, and approving after `VR2` is `'approved'` succeeds. | **Not Executed** |
| 38 | Cross-Trigger Deadlock Resistance | Concurrent verification submission (`INSERT`), admin review (`UPDATE`), property approval (`UPDATE`), and room/image writes | Zero circular lock-wait deadlocks (`40P01`) due to consistent parent-first `properties FOR UPDATE` ordering. | **Not Executed** |

---

## 8. Remaining Security Concerns (To Address in Phase 3.2C & Testing)

1. **RLS & Table-Level `REVOKE` Still Required (Phase 3.2C)**: Until Phase 3.2C enables RLS on all 16 tables, revokes direct `UPDATE`/`DELETE` on `conversations` and `messages`, and adds column-level `REVOKE UPDATE` on `profiles`, `SELECT` visibility on private tables (`profiles`, `inquiries`, `conversations`, `messages`, `verification_records`) is not yet restricted.
2. **Direct SQL Connection Caveat**: `is_service_role_or_db_admin()` relies on `auth.role()` being set by PostgREST and `SESSION_USER` being `'authenticator'` for pooled HTTP traffic. Ensure no untrusted application role ever runs direct SQL with `SESSION_USER IN ('postgres', 'supabase_admin')`.
3. **Owner Re-Review UX Coordination**: Because material property edits, material `room_options` edits/additions, and `property_images` file additions/replacements are blocked while a property holds `status = 'approved'`, Phase 4 owner dashboard mutations should explicitly transition edited listings to `'pending'` or `'draft'` (creating a new `verification_records` submission when resubmitting for approval) before committing material changes.
4. **Independent Review & Runtime Execution Pending**: Full completion documentation is recorded in [`docs/phase-3-2b-completion/`](./phase-3-2b-completion/06-final-completion-report.md). Phase 3.2B passes static review and is ready for runtime verification against a Supabase PostgreSQL 15+ instance (and awaits approval before Phase 3.2C); live execution of all 38 runtime scenarios, concurrency/locking tests, `auth.role()` / `auth.uid()` edge cases, and privilege-escalation checks remains pending.
