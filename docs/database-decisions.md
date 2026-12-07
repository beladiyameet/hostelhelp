# HostelHelp — Database Architecture Decisions, Finalized MVP Choices & Review (Phase 3.1 — Final)

This document captures the finalized MVP architecture decisions, security and data-integrity checks, data-retention strategy, remaining future-scope choices, and known limitations before Phase 3.2 SQL migrations begin.

---

## 1. Finalized MVP Decisions

1. **Private `property-images` Bucket with Short-Lived Signed URLs**:
   - `property-images` will be created as **private (`public = false`)** for the MVP, serving approved listing images through short-lived server-generated signed URLs.
   - Prevents `draft`, `pending`, `rejected`, `suspended`, and `archived` property images from leaking via direct bucket URLs.
2. **Authoritative `room_options` with `archived_at` Historical Preservation**:
   - All rent, deposit, sharing capacity, room type, and bed availability live exclusively on `room_options` (never duplicated on `properties`).
   - Added `room_options.archived_at` alongside `ON DELETE RESTRICT` on `inquiries.room_option_id`, preserving exact historical room labels, rent, and deposit on past inquiries without hard deletion.
3. **Unified Property & Room Availability Rule**:
   - `properties.is_available` acts as the overall property switch, while public search, `public_property_listings` (`WITH (security_invoker = true)`), public `SELECT` RLS (`public.property_has_available_room(id)`), and `inquiries` validation all require `properties.status = 'approved'`, `properties.is_available = true`, `properties.archived_at IS NULL`, and at least one `room_options` row with `is_available = true`, `archived_at IS NULL`, and `available_beds > 0` (and `>= occupant_count` with `sharing_capacity >= occupant_count` during inquiry creation).
4. **Same-City College Integrity via Composite Foreign Keys**:
   - Added `UNIQUE (city_id, id)` on `colleges`.
   - `properties(city_id, nearby_college_id)` and `profiles(city_id, college_id)` reference `colleges(city_id, id)` with PostgreSQL 15+ column-scoped `ON DELETE SET NULL` (`nearby_college_id` / `college_id`) and `chk_profiles_college_requires_city`.
5. **Fresh Inquiry Allowed After Previous Inquiry Closure**:
   - `uq_inquiries_active_pair` restricts uniqueness to `WHERE status IN ('open', 'responded', 'visit_scheduled')`. Once an inquiry is `'closed'` or `'withdrawn'` (including after an ownership transfer), the seeker may submit a fresh inquiry.
6. **One Role Per Account for MVP**:
   - Each account holds a single role (`seeker` or `owner`, plus `admin`). Dual-role accounts (one user acting as both seeker and owner) are deferred to future scope.
7. **Flexible JSON Verification Checklist (`verification_records.checklist`)**:
   - Uses a structured `jsonb` checklist initialized with standardized keys (`property_identity`, `owner_identity`, `address`, `photos`, `safety_review`) without hardcoding unconfirmed legal document rules.
8. **Private `profiles` + Separate `public_profiles` Table**:
   - Eliminates PostgreSQL RLS row-vs-column leakage so seeker `phone`/`email` and owner personal details remain private by default, while `public_profiles.host_display_name` and `is_verified_owner` display safely on approved listings.
9. **Approved Property & Room-Option Moderation Boundary**:
   - On `'approved'` properties, owners may toggle `properties.is_available`, soft-archive `properties.archived_at`, and update `room_options` availability (`available_beds`, `is_available`, `sort_order`, or soft-retire `archived_at`) without re-approval. Material `properties` edits, unarchiving an approved property, or material `room_options` `INSERT`/`UPDATE`s (`label`, `room_type`, `sharing_capacity`, `is_ac`, `has_attached_bath`, `monthly_rent_inr`, `security_deposit_inr`, `total_beds`, or unarchiving) cannot retain `status = 'approved'` and must move the parent property to `'draft'` or `'pending'` (clearing `is_verified = false`) for admin re-review.
10. **Property Image Moderation & Minimum Image Protection**:
    - Only active owning owners (or admins/`service_role`) may insert, update, or delete `property_images` for their own properties. Deleting the last image on an `'approved'` or `'pending'` listing is rejected, while adding a new image or replacing `storage_path` on an `'approved'` property requires admin re-review (`caption`, `alt_text`, `sort_order`, and `is_cover` metadata edits remain allowed without re-approval).
11. **Verification Audit Integrity & Approval Prerequisite**:
    - `verification_records` submission fields (`id`, `property_id`, `submitted_by`, `evidence_notes`, `evidence_storage_paths`, `created_at`) are immutable for non-`service_role` callers (including admins); authenticated admin reviews derive `reviewed_by` strictly from `auth.uid()`; verification submissions require an active, non-retired `'owner'` account (`is_active = true AND deleted_at IS NULL`); and promoting a property to `status = 'approved'` or `is_verified = true` requires the latest `verification_records` row (`ORDER BY created_at DESC, id DESC LIMIT 1`) to have `decision = 'approved'` in addition to `>= 1` image and `>= 1` non-archived room option.
12. **Phase 3.2A Resolution of `reports.reporter_id` Conflict**:
    - PostgreSQL does not allow a column to be `NOT NULL` alongside `ON DELETE SET NULL`. Phase 3.2A resolves this consistently by declaring `reports.reporter_id uuid NULL` with `FOREIGN KEY (reporter_id) REFERENCES public.profiles(id) ON DELETE SET NULL` and scoping `uq_reports_open_user_property` (`WHERE reporter_id IS NOT NULL AND status IN ('open', 'under_review')`), while Phase 3.2B enforces `reporter_id := auth.uid()` on `INSERT`.

---

## 2. Security, Integrity & Retention Summary

| Area | Enforced Mechanism |
| :--- | :--- |
| **Admin Role & Anti-Escalation** | `public.is_admin()` uses `SECURITY DEFINER SET search_path = ''` with fully schema-qualified references, trusted ownership, `PUBLIC`/`anon` execution revoked, and `authenticated` granted. Signup trigger rejects `'admin'`; `REVOKE UPDATE` + `BEFORE UPDATE` triggers lock `role`, `is_verified_owner`, `is_active`, `email`, and `deleted_at`. `SUPABASE_SERVICE_ROLE_KEY` stays server-only. |
| **Non-Recursive RLS & Safe Views** | `public.is_admin()` and `public.property_has_available_room(uuid)` use `SECURITY DEFINER SET search_path = ''` (with `property_has_available_room()` verifying both property eligibility and available rooms so direct RPC calls cannot leak private properties). `public_profiles` uses an `EXISTS` check over `properties.owner_id`, and `public_property_listings` uses `WITH (security_invoker = true)`. |
| **Inquiry & Conversation Integrity** | Composite FKs enforce `(property_id, room_option_id)` on `inquiries` and `(inquiry_id, property_id, seeker_id, owner_id)` on `conversations`. Hardened `SECURITY DEFINER` triggers (`SET search_path = ''`, no dynamic SQL) verify property eligibility, `available_beds >= occupant_count`, `sharing_capacity >= occupant_count`, overwrite `owner_id`, and prevent self-inquiries (`seeker_id <> owner_id`). Direct client `INSERT`/`UPDATE`/`DELETE` on `conversations` and `UPDATE`/`DELETE` on `messages` are disabled; unread counts update via triggers and `mark_conversation_messages_read()` (which also requires an active, non-retired participant account). |
| **Ownership Transfer Privacy** | Historical `inquiries` and `conversations` retain the original `owner_id` (open threads close with notification) so a new owner never silently reads past private messages. |
| **Verification Evidence Upload Auth** | Storage `INSERT` checks (1) authenticated active `owner`, (2) valid `{owner_id}/{property_id}/...` folder matching `auth.uid()`, (3) actual `properties.owner_id = auth.uid()`, and (4) `archived_at IS NULL AND status IN ('draft', 'pending', 'rejected')`. |
| **Cover Image Semantics** | `uq_property_images_cover` enforces *at most one* cover image (`0` or `1`); submission validation requires `>= 1` image before `draft -> pending`, and queries fall back to `ORDER BY is_cover DESC, sort_order ASC`. |
| **Account Retirement & Data Retention** | Client `DELETE` is prohibited on `inquiries`, `conversations`, `messages`, `verification_records`, and `reports`. Do not hard-delete `auth.users` while retained historical records reference `profiles`: retirement disables `auth.users`, scrubs `profiles`/`public_profiles` PII, sets `reports.reporter_id = NULL`, and deletes `favourites`/`notifications`/`avatars`. Hard deletion occurs only after the approved retention process purges dependent historical records (retention window left as a production-launch decision). |

---

## 3. Future Scope Decisions (Post-MVP)

1. **Two-Bucket Public CDN Promotion**: Adding a `property-images-public` bucket synced on listing approval/suspension if high image traffic outgrows short-lived signed URLs.
2. **Dual-Role Support**: Allowing a single account to hold both `seeker` and `owner` capabilities (e.g., via a multi-role join table or role switcher).
3. **Map & Distance Search**: Utilizing `properties.latitude`/`longitude` and `colleges.latitude`/`longitude` with PostGIS or Haversine queries for radius filtering.
4. **Automated Retention Purge Jobs**: Scheduled cleanup of aged deleted-account tombstones and retired verification evidence files.

---

## 4. Remaining Limitations & Items Requiring Approval

1. **Signed URL Temporary Bearer Access & Caching Overhead**: Objects in private `property-images` cannot be accessed via public bucket URLs, but a signed URL grants temporary bearer access until expiry. Use short expiry times, avoid caching signed URLs across state changes, and always re-verify authorization on the server before issuing new signed URLs.
2. **Orphan Storage Cleanup**: Failed client uploads or database rollbacks require server-action/Edge-Function reconciliation to delete unreferenced Storage objects.
3. **Starting-Rent Sorting Cost**: Deriving `MIN(monthly_rent_inr)` dynamically from `room_options` avoids duplicated rent columns on `properties`; if search latency grows at scale, an indexed view or read-only cache can be introduced in a later phase.
4. **Application-Layer Rate Limiting Needed**: Partial unique indexes prevent duplicate open inquiries/reports per property, so Upstash Redis rate limiting must still be added to Server Actions/Route Handlers during API implementation.
5. **Production-Launch Retention Window Decision**: The exact retention duration after account retirement before hard-deleting `auth.users`, anonymized `profiles` tombstones, and retired `verification-evidence` files remains a production-launch policy decision.
