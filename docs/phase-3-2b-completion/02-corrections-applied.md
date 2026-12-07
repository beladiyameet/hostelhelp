# Phase 3.2B Corrections Applied

Target migration: [`supabase/migrations/20261202180500_phase_3_2b_functions_triggers_indexes.sql`](../../supabase/migrations/20261202180500_phase_3_2b_functions_triggers_indexes.sql)

No Phase 3.2A tables/columns were altered, no new migration file was created, and no RLS or Storage policies were added.

---

## 1. Corrections Applied in Final Completion Pass

| Function / Trigger | Trigger Event & Table | Security Correction Applied |
| :--- | :--- | :--- |
| `public.protect_profiles_before_update()` | `BEFORE UPDATE` on `public.profiles` (`trg_10_profiles_before_update_protect`) | Added `auth.role() = 'authenticated'`, non-null `auth.uid()`, row ownership (`v_uid = OLD.id`), and active non-retired check (`OLD.is_active = true AND OLD.deleted_at IS NULL`) for non-privileged callers (`42501`), preserving column locks and privileged admin/`service_role` paths. |
| `public.protect_public_profiles_before_update()` | `BEFORE UPDATE` on `public.public_profiles` (`trg_10_public_profiles_before_update_protect`) | Added authenticated ownership (`auth.role() = 'authenticated'`, `v_uid = OLD.id`) and verified active, non-retired matching `public.profiles` row (`is_active = true AND deleted_at IS NULL`) for ordinary callers while retaining `CURRENT_USER IN ('postgres', 'supabase_admin', 'service_role')`, `is_service_role_or_db_admin()`, and `is_admin()` for internal sync and moderation. |
| `public.guard_properties_before_insert()` | `BEFORE INSERT` on `public.properties` (`trg_10_properties_before_insert_guard`) | Added non-`service_role` check forbidding direct admin `INSERT` with `NEW.status = 'approved'` or `NEW.is_verified = true` before images, rooms, and verification records exist (`23514`). |
| `public.guard_properties_before_update()` | `BEFORE UPDATE` on `public.properties` (`trg_10_properties_before_update_guard`) | 1. Enforced full owner lock when `OLD.status = 'suspended'` (`42501`).<br>2. Auto-cleared `NEW.is_verified := false` when an admin transitions `status` into `'draft' | 'pending' | 'rejected' | 'suspended'` and rejected `NEW.status <> 'approved' AND NEW.is_verified = true` (`23514`), resolving the suspension trigger deadlock.<br>3. Preserved active non-retired owner check (`auth.uid() = OLD.owner_id`, `role = 'owner'`, `is_active = true`, `deleted_at IS NULL`) and material-edit re-review checks. |
| `public.validate_message_before_insert()` | `BEFORE INSERT` on `public.messages` (`trg_10_messages_before_insert_validate`) | Upgraded role check to enforce participant-slot role match (`(v_uid = v_seeker_id AND pr.role = 'seeker') OR (v_uid = v_owner_id AND pr.role = 'owner')`) with `is_active = true AND deleted_at IS NULL`, alongside `NEW.sender_id := v_uid`, `NEW.is_read := false`, `NEW.read_at := NULL`. |
| `public.mark_conversation_messages_read(uuid)` | Trusted RPC (`authenticated`) | Upgraded active-account check to verify both active non-retired profile and participant-slot role match (`v_uid = v_seeker_id AND role = 'seeker'` or `v_uid = v_owner_id AND role = 'owner'`) after validating `p_conversation_id`. |
| `public.guard_verification_records_before_insert()` | `BEFORE INSERT` on `public.verification_records` (`trg_10_verification_records_before_insert_guard`) | Replaced `is_service_role_or_db_admin() OR is_admin()` with `is_service_role_or_db_admin()` only (`v_is_service`), blocking authenticated admin `INSERT` spoofing of `submitted_by`, `decision`, `reviewed_by`, or `reviewed_at`. |
| `public.guard_reports_before_write()` | `BEFORE INSERT OR UPDATE` on `public.reports` (`trg_10_reports_before_write_guard`) | Replaced `NOT v_is_service AND NOT v_is_admin` on `INSERT` with `NOT v_is_service` so no authenticated caller (including admins) can spoof `reporter_id` or forge moderation fields on `INSERT`; preserved active `'seeker'`/`'owner'` checks, admin moderation immutability guards, `reviewed_by := auth.uid()`, and `service_role` anonymization on `UPDATE`. |

---

## 2. Verification Lifecycle, Review-Queue Freeze & Concurrency Remediation

| Function / Index | Trigger Event / Object | Remediation Applied |
| :--- | :--- | :--- |
| `public.guard_properties_before_update()` | `BEFORE UPDATE` on `public.properties` (`trg_10_properties_before_update_guard`) | 1. Enforced review-queue freeze: rejects all non-privileged owner `UPDATE`s while `EXISTS (... verification_records WHERE property_id = OLD.id AND decision = 'pending')` (`42501`), preventing material changes and preventing `'pending' -> 'draft'` withdrawal from orphaning `'pending'` records.<br>2. Replaced `COALESCE(reviewed_at, created_at)` with **`vr.created_at < OLD.updated_at`** (rejecting `23514` if latest `'approved'` submission was created before subsequent property updates, without using `reviewed_at` as a substitute). |
| `public.validate_room_options_before_write()` | `BEFORE INSERT OR UPDATE` on `public.room_options` (`trg_10_room_options_before_write_validate`) | 1. Added `FOR UPDATE` on parent `public.properties` lookup (consistent lock order).<br>2. Enforced review-queue freeze for ordinary owners while a `'pending'` verification record exists: blocks `INSERT` and material field/archive updates (`label`, `room_type`, `sharing_capacity`, `is_ac`, `has_attached_bath`, `monthly_rent_inr`, `security_deposit_inr`, `total_beds`, `archived_at`), while preserving safe operational updates (`available_beds`, `is_available`, `sort_order`). |
| `public.prevent_room_option_delete_with_inquiries()` | `BEFORE DELETE` on `public.room_options` (`trg_10_room_options_before_delete_protect`) | Added `FOR UPDATE` on parent `public.properties` and blocked owner deletions while a `'pending'` verification record exists (`42501`). |
| `public.guard_property_images_before_write()` | `BEFORE INSERT OR UPDATE` on `public.property_images` (`trg_10_property_images_before_write_guard`) | Added `FOR UPDATE` on parent `public.properties` and blocked ordinary owner image `INSERT`, `storage_path` replacement, and `is_cover` changes while a `'pending'` verification record exists (`42501`). |
| `public.guard_property_images_before_delete()` | `BEFORE DELETE` on `public.property_images` (`trg_10_property_images_before_delete_protect`) | Added `FOR UPDATE` on parent `public.properties`, blocked owner deletions on `archived` or `suspended` properties (`42501`), and blocked owner image deletions while a `'pending'` verification record exists (`42501`). |
| `public.guard_verification_records_before_insert()` | `BEFORE INSERT` on `public.verification_records` (`trg_10_verification_records_before_insert_guard`) | Added `FOR UPDATE` on parent `public.properties` row before checking `EXISTS (... decision = 'pending')` (`23505`) to eliminate the concurrent duplicate-pending TOCTOU race under `READ COMMITTED`. |
| `public.guard_verification_records_before_update()` | `BEFORE UPDATE` on `public.verification_records` (`trg_10_verification_records_before_update_guard`) | Locked parent `public.properties` row `FOR UPDATE` during non-service reviews and rejected approving (`NEW.decision = 'approved'`) any submission whose `OLD.created_at < p.updated_at` (`23514`), forcing a fresh submission cycle after edits. |
| `uq_verification_one_pending_per_property` | `CREATE UNIQUE INDEX` on `public.verification_records (property_id) WHERE decision = 'pending'` | Added database-enforced partial unique index as defense-in-depth alongside parent `properties FOR UPDATE` locking (pre-populated DBs must confirm zero pre-existing duplicates before index creation). |

---

## 3. Cascade Delete Correction (`F-08` — PostgreSQL `ON DELETE CASCADE`)

| Function | Trigger Event & Table | Correction Applied & Rationale |
| :--- | :--- | :--- |
| `public.prevent_room_option_delete_with_inquiries()` | `BEFORE DELETE` on `public.room_options` (`trg_10_room_options_before_delete_protect`) | Added `IF v_prop_owner_id IS NULL AND pg_catalog.pg_trigger_depth() > 1 THEN` right after locking the parent property lookup. Still checks `EXISTS (SELECT 1 FROM public.inquiries i WHERE i.room_option_id = OLD.id)` (`23503`) and returns `OLD`. Using `pg_trigger_depth() >= 1` was explicitly avoided because direct child `DELETE` triggers also run at `depth = 1`. |
| `public.guard_property_images_before_delete()` | `BEFORE DELETE` on `public.property_images` (`trg_10_property_images_before_delete_protect`) | Added `IF v_prop_owner_id IS NULL AND pg_catalog.pg_trigger_depth() > 1 THEN RETURN OLD; END IF;` right after locking the parent property lookup. Normal direct child deletes (`depth = 1`, parent exists) continue enforcing active owner, archived/suspended lock, pending-review lock, and minimum 1-image retention on `'approved'`/`'pending'` listings. |

Empirical PostgreSQL 18.4 verification confirmed `pg_catalog.pg_trigger_depth() = 1` (with `parent_exists = true`) on direct `DELETE` of `room_options`/`property_images` and `pg_catalog.pg_trigger_depth() = 2` (with `parent_exists = false`) during parent `ON DELETE CASCADE`, and all 7 focused reproduction cases passed on a disposable PostgreSQL 18.4 cluster.

---

## 4. Cumulative Baseline Corrections Retained from Prior Review Passes

- `public.prevent_property_delete_with_history()`: authenticated owner ownership (`auth.uid() = OLD.owner_id`), active non-retired `'owner'` check, history protection, separate `is_service_role_or_db_admin()` maintenance path.
- `public.validate_room_options_before_write()` & `public.prevent_room_option_delete_with_inquiries()`: active non-retired `'owner'` check, `id`/`property_id`/`created_at` immutability, safe vs. material edit separation on `'approved'` listings, inquiry reference + minimum active room retention checks.
- `public.guard_property_images_before_write()` & `public.guard_property_images_before_delete()`: active non-retired `'owner'` check, `id`/`property_id`/`created_at` immutability, metadata vs. `storage_path` moderation on `'approved'` properties, minimum 1 image retention on `'approved'`/`'pending'` listings.
- `public.guard_inquiry_before_update()`: active non-retired matching participant check + strict forward-only seeker/owner status matrix.
- `public.guard_verification_records_before_update()`: immutable submission fields locked for non-`service_role` callers, decision transition guards, metadata-only spoofing protection, and server-derived `reviewed_by` / `reviewed_at`.

