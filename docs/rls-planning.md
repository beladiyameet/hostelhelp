# HostelHelp — Row Level Security (RLS) & Storage Security Plan (Phase 3.1 — Final)

This document defines the authorization strategy for **HostelHelp** across all 16 PostgreSQL tables and Supabase Storage buckets.

> **Core Security Principle:** Hiding frontend buttons is **never** a security boundary. Authorization is enforced inside PostgreSQL using Row Level Security (`auth.uid()`), non-recursive `SECURITY DEFINER` helpers, column-level update revokes, composite foreign keys, and `BEFORE` triggers.

---

## 1. Non-Recursive Security Helpers & Admin Protection

### 1.1 `public.is_admin()` (Non-Recursive Role Check)
Querying `profiles` directly inside an RLS policy on `profiles` causes PostgreSQL infinite recursion (`42P17`).

- **Design**:
  - `public.is_admin()` (`LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''`) uses fully schema-qualified references (`public.profiles`, `auth.uid()`) to check `EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin' AND is_active = true AND deleted_at IS NULL)`.
  - Owned by a trusted privileged migration role, with zero dynamic SQL or caller-controlled object resolution.
  - **Privilege Hardening**:
    - `REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;`
    - `REVOKE ALL ON FUNCTION public.is_admin() FROM anon;`
    - `GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;`

### 1.2 `public.property_has_available_room(p_property_id uuid)` (Non-Recursive Availability Check)
Because `room_options` RLS checks `properties` ownership/visibility while `properties` public RLS must also require at least one available, non-archived room option, querying `room_options` directly inside `properties` RLS would risk mutual RLS recursion.

- **Design**:
  - `public.property_has_available_room(p_property_id uuid)` (`LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''`) uses fully schema-qualified references and returns `true` **only** when the property itself is publicly eligible **and** has at least one eligible room option:
    `EXISTS (SELECT 1 FROM public.properties p WHERE p.id = p_property_id AND p.status = 'approved' AND p.is_available = true AND p.archived_at IS NULL) AND EXISTS (SELECT 1 FROM public.room_options ro WHERE ro.property_id = p_property_id AND ro.is_available = true AND ro.available_beds > 0 AND ro.archived_at IS NULL)`
  - Even if a client invokes this function directly via RPC with a draft, suspended, or archived `property_id`, it strictly returns `false`.
  - Owned by a trusted privileged migration role with zero dynamic SQL.
  - `REVOKE ALL ON FUNCTION public.property_has_available_room(uuid) FROM PUBLIC;`
  - `GRANT EXECUTE ON FUNCTION public.property_has_available_room(uuid) TO anon, authenticated;`
  - Used consistently by `properties` public `SELECT` RLS, the `public_property_listings` view (`WITH (security_invoker = true)`), and `public_profiles` public `SELECT` RLS.

### 1.3 Hardening All `SECURITY DEFINER` Triggers & RPCs
All privileged trigger functions (`handle_user_signup`, `handle_inquiry_before_insert`, `handle_inquiry_after_insert`, `handle_message_after_insert`) and RPCs (`mark_conversation_messages_read(p_conversation_id uuid)`):
- Are owned by a trusted privileged database role and define `SET search_path = ''` with fully schema-qualified references (`public.*`, `auth.*`, `pg_catalog.*`).
- Contain zero dynamic SQL (`EXECUTE`) and zero caller-controlled schema/object names.
- Have `REVOKE ALL ON FUNCTION ... FROM PUBLIC` (and `anon` for RPCs); `mark_conversation_messages_read` grants `EXECUTE` strictly to `authenticated` and verifies `auth.uid()` is a participant of `p_conversation_id`.

### 1.4 Admin Operations & Privilege Escalation Prevention
- **Server-Verified Admin Operations**: Admin actions (approvals, rejections, suspensions, verification checklist updates, report resolution, account retirement, ownership transfers) run inside server-verified Next.js Server Actions / Route Handlers calling `supabase.auth.getUser()` and re-checking `profiles.role = 'admin' AND is_active = true`, or inside `SECURITY DEFINER` admin RPCs that check `public.is_admin()`.
- **Service-Role Secrecy**: `SUPABASE_SERVICE_ROLE_KEY` stays strictly server-side (never exposed via `NEXT_PUBLIC_` or client bundles).
- **Signup & Update Locks**:
  - Signup trigger only accepts `'seeker'` or `'owner'` (one role per account for MVP); any attempt to pass `'admin'` in auth metadata is ignored/rejected.
  - `REVOKE UPDATE (id, role, is_verified_owner, is_active, email, deleted_at, created_at) ON public.profiles FROM authenticated;`
  - `BEFORE UPDATE` triggers on `profiles` and `public_profiles` reject non-admin attempts to alter protected fields (`role`, `is_verified_owner`, `is_active`, `email`, `deleted_at`, `user_type`, `id`).

---

## 2. Profile Privacy Architecture

PostgreSQL RLS controls **row** access, not individual columns.

- **Private Table (`profiles`)**:
  - `SELECT`: Strictly `id = auth.uid() OR public.is_admin()`.
  - Neither `anon`, nor owners, nor other seekers can query `profiles`, guaranteeing `email`, `phone`, and private `full_name` remain private by default.
- **Public / Counterparty Table (`public_profiles`)**:
  - Exposes only `id`, `display_name`, `host_display_name`, `avatar_url`, `user_type`, and `is_verified_owner`.
  - **Public (`anon`) `SELECT`**: Allowed only when `EXISTS (SELECT 1 FROM public.properties p WHERE p.owner_id = public_profiles.id AND p.status = 'approved' AND p.is_available = true AND p.archived_at IS NULL AND public.property_has_available_room(p.id))`.
  - **Counterparty `SELECT`**: Authenticated users may read `public_profiles` rows of public listing owners and users with whom they share a `conversations` row (`seeker_id` or `owner_id`).
- **Public Property Search View (`public_property_listings`)**:
  - Created explicitly with `WITH (security_invoker = true)` so PostgreSQL evaluates underlying RLS (`properties`, `room_options`, `public_profiles`) using the caller's permissions and never bypasses visibility restrictions.
  - Filters strictly on `p.status = 'approved' AND p.is_available = true AND p.archived_at IS NULL AND public.property_has_available_room(p.id)`.

---

## 3. Table-by-Table RLS Access Matrix (16 Tables)

`ENABLE ROW LEVEL SECURITY` is enabled on all 16 tables (default deny).

| Table | Public (`anon`) | Seeker (`role = 'seeker'`) | Owner (`role = 'owner'`) | Admin (`role = 'admin'`) |
| :--- | :--- | :--- | :--- | :--- |
| `profiles` | **None** | `SELECT` / `UPDATE` own row (`id = auth.uid()`, protected fields locked) | `SELECT` / `UPDATE` own row (`id = auth.uid()`, protected fields locked) | `SELECT` / `UPDATE` all profiles |
| `public_profiles` | `SELECT` owners of currently public properties | `SELECT` own row, public listing owners, and conversation counterparties; `UPDATE` own `display_name` / `avatar_url` | `SELECT` own row, public listing owners, and conversation counterparties; `UPDATE` own `host_display_name` / `display_name` / `avatar_url` | `SELECT` / `UPDATE` all |
| `cities` | `SELECT` where `is_active = true` | `SELECT` where `is_active = true` | `SELECT` where `is_active = true` | Full `SELECT` / `INSERT` / `UPDATE` / `DELETE` |
| `colleges` | `SELECT` where `is_active = true` | `SELECT` where `is_active = true` | `SELECT` where `is_active = true` | Full `SELECT` / `INSERT` / `UPDATE` / `DELETE` |
| `amenities` | `SELECT` where `is_active = true` | `SELECT` where `is_active = true` | `SELECT` where `is_active = true` | Full `SELECT` / `INSERT` / `UPDATE` / `DELETE` |
| `properties` | `SELECT` where `status = 'approved' AND is_available = true AND archived_at IS NULL AND public.property_has_available_room(id)` | Same as Public | `SELECT` public + **own** listings (all statuses & archived); `INSERT` / `UPDATE` own (`owner_id = auth.uid()`); `DELETE` drafts with zero history only | `SELECT` / `UPDATE` all listings |
| `room_options` | `SELECT` where parent property is public AND `is_available = true AND available_beds > 0 AND archived_at IS NULL` | Same as Public + `SELECT` rows referenced by own historical `inquiries` | `SELECT` public + own property room options; `INSERT` / `UPDATE` own; `DELETE` unreferenced rows only *(otherwise archive via `archived_at`)* | `SELECT` / `UPDATE` all |
| `property_images` | `SELECT` where parent property is public | Same as Public | `SELECT` public + own property images; `INSERT` / `UPDATE` / `DELETE` where parent `properties.owner_id = auth.uid()` | `SELECT` / `DELETE` all |
| `property_amenities` | `SELECT` where parent property is public | Same as Public | `SELECT` public + own property amenities; `INSERT` / `UPDATE` / `DELETE` where parent `properties.owner_id = auth.uid()` | `SELECT` / `UPDATE` / `DELETE` all |
| `favourites` | **None** | `SELECT` / `INSERT` / `DELETE` where `seeker_id = auth.uid()` *(insert requires public property)* | **None** | `SELECT` *(analytics only)* |
| `inquiries` | **None** | `SELECT` where `seeker_id = auth.uid()`; `INSERT` where `seeker_id = auth.uid()` on public property & eligible room capacity (`available_beds >= occupant_count`, `sharing_capacity >= occupant_count`); `UPDATE` to `'withdrawn'` only *(no `DELETE`)* | `SELECT` where `owner_id = auth.uid()`; `UPDATE` `status` (`responded`, `visit_scheduled`, `closed`) where `owner_id = auth.uid()` *(no `DELETE`)* | `SELECT` / `UPDATE` all *(no `DELETE`)* |
| `conversations` | **None** | `SELECT` where `seeker_id = auth.uid()` *(no direct client `INSERT`/`UPDATE`/`DELETE`)* | `SELECT` where `owner_id = auth.uid()` *(no direct client `INSERT`/`UPDATE`/`DELETE`)* | `SELECT` *(moderation audit only)* |
| `messages` | **None** | `SELECT` if `auth.uid() IN (seeker_id, owner_id)` on parent conversation; `INSERT` if participant & `sender_id = auth.uid()` *(no direct `UPDATE`/`DELETE`)* | `SELECT` if `auth.uid() IN (seeker_id, owner_id)` on parent conversation; `INSERT` if participant & `sender_id = auth.uid()` *(no direct `UPDATE`/`DELETE`)* | `SELECT` *(moderation audit only)* |
| `verification_records` | **None** | **None** | `SELECT` for own properties (`submitted_by = auth.uid()`); `INSERT` `'pending'` record for own property *(no `UPDATE`/`DELETE`)* | `SELECT` / `UPDATE` all *(checklist, decision, notes; no `DELETE`)* |
| `reports` | **None** | `SELECT` own reports (`reporter_id = auth.uid()`); `INSERT` where `reporter_id = auth.uid()` *(no `DELETE`)* | `SELECT` own reports (`reporter_id = auth.uid()`); `INSERT` where `reporter_id = auth.uid()` *(no `DELETE`)* | `SELECT` / `UPDATE` all *(no `DELETE`)* |
| `notifications` | **None** | `SELECT` / `UPDATE` (`is_read`, `read_at` only) where `user_id = auth.uid()` | `SELECT` / `UPDATE` (`is_read`, `read_at` only) where `user_id = auth.uid()` | `SELECT` own; server/triggers `INSERT` |

---

## 4. Historical Record Protection, Deletion & Data Retention

1. **No Hard Deletion in Normal Operations**:
   - Client `DELETE` is denied by RLS on `inquiries`, `conversations`, `messages`, `verification_records`, and `reports`.
   - `BEFORE DELETE` triggers and `ON DELETE RESTRICT` foreign keys block deleting any `properties` row with inquiries/verification/reports, or any `room_options` row referenced by `inquiries`. Owners retire them with `archived_at = now()` and `is_available = false`.
2. **Account Retirement, Anonymization & Data Retention Strategy**:
   - Personal data is **not** retained indefinitely. Because historical `inquiries`, `conversations`, `messages`, and `verification_records` reference `profiles` via `ON DELETE RESTRICT`, **do not hard-delete `auth.users` while retained historical records still reference `profiles`**.
   - Instead, when a user requests account deletion, a server-side retirement workflow:
     1. Disables/bans the `auth.users` account and revokes all active sessions so login can never resume.
     2. Archives any owned non-draft `properties` (`archived_at = now()`, `is_available = false`) and closes active inquiries.
     3. Scrubs `profiles` PII (`full_name = 'Deleted User'`, `email = 'deleted+' || id || '@anon.invalid'`, `phone = NULL`, `organization_name = NULL`, `city_id = NULL`, `college_id = NULL`, `is_active = false`, `deleted_at = now()`), scrubs `public_profiles` (`display_name = 'Deleted User'`, `host_display_name = 'Former Host'`, `avatar_url = NULL`), and sets `reports.reporter_id = NULL` (`ON DELETE SET NULL` / explicit scrub).
     4. Deletes user `favourites`, `notifications`, and `avatars` Storage objects while keeping anonymized historical message threads legible for the remaining counterparty.
     5. Hard deletion of `auth.users` and tombstone `profiles` occurs **only after** the approved production retention process purges or detaches all dependent historical records (exact retention duration to be finalized before production launch).

---

## 5. Supabase Storage Security Architecture

RLS is enabled on `storage.objects` across three buckets:

| Bucket | Visibility | Allowed MIME Types | Max Size | Path Convention | Access & Authorization Rules |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `property-images` | **Private (`public = false`)** *(MVP)* | `image/jpeg`, `image/png`, `image/webp` | `5 MB` | `{owner_id}/{property_id}/{image_id}.{ext}` | **Upload (`INSERT`)**: Authenticated active owner (`profiles.role = 'owner' AND is_active = true`), folder `[1] = auth.uid()::text`, and `EXISTS (SELECT 1 FROM properties p WHERE p.id::text = (storage.foldername(name))[2] AND p.owner_id = auth.uid() AND p.archived_at IS NULL)`. **Direct `SELECT`**: Owning owner or `public.is_admin()` only. **Public Listing Delivery**: Server Components / Route Handlers verify `status = 'approved' AND is_available = true AND archived_at IS NULL AND public.property_has_available_room(id)` and issue short-lived signed URLs. **Delete**: Owner (own non-archived property) or `public.is_admin()` via server action deleting both DB row and Storage object. |
| `verification-evidence` | **Private (`public = false`)** | `image/jpeg`, `image/png`, `application/pdf` | `10 MB` | `{owner_id}/{property_id}/{uuid}.{ext}` | **Upload (`INSERT`)**: Must satisfy **all four checks** — (1) `auth.role() = 'authenticated'` and `profiles` has `role = 'owner' AND is_active = true`; (2) exact path structure `{owner_id}/{property_id}/{file}` with `[1] = auth.uid()::text` and valid UUID segment `[2]`; (3) `properties.owner_id = auth.uid()`; and (4) `properties.archived_at IS NULL AND properties.status IN ('draft', 'pending', 'rejected')`. **Read (`SELECT`)**: Submitting owner (`[1] = auth.uid()::text` and owns property) or `public.is_admin()` via short-lived signed URLs only — **never** public. **Delete**: Prohibited once reviewed (`decision <> 'pending'`). |
| `avatars` | **Public (`public = true`)** | `image/jpeg`, `image/png`, `image/webp` | `2 MB` | `{user_id}/{uuid}.{ext}` | **Write/Delete**: Authenticated user where `(storage.foldername(name))[1] = auth.uid()::text`. |

### Storage Tradeoffs & Signed URL Limitations
- Objects inside a private bucket (`public = false`) **cannot** be accessed via public bucket URLs, preventing unauthenticated discovery of `draft`, `pending`, `rejected`, `suspended`, or `archived` photos.
- However, a signed URL grants **temporary bearer access to anyone holding that URL until its expiry** (even if the listing is suspended or archived after the URL was generated).
- **Mitigations**: Use short expiry times (TTL), avoid placing signed URLs into long-lived static caches, and re-verify property/caller authorization on the server every time new signed URLs are issued. (Two-bucket promotion for CDN-cached public images remains a future scaling option.)
