# Phase 3.2B Security Verification

This document summarizes the privilege boundaries, security modes, caller detection rules, and authorization invariants enforced in [`supabase/migrations/20261202180500_phase_3_2b_functions_triggers_indexes.sql`](../../supabase/migrations/20261202180500_phase_3_2b_functions_triggers_indexes.sql).

---

## 1. Privilege Detection & Isolation Model

- **Function Security Modes**:
  - `22` functions run as `SECURITY DEFINER` with `SET search_path = ''` and strictly schema-qualified references (`public.*`, `auth.*`, `pg_catalog.*`) so triggers/RPCs can safely enforce cross-table checks after Phase 3.2C enables RLS.
  - `6` functions run as `SECURITY INVOKER` with `SET search_path = ''`:
    - `public.is_service_role_or_db_admin()` — evaluates caller JWT `auth.role()` and `SESSION_USER`.
    - `public.set_updated_at()` — stamps `NEW.updated_at := pg_catalog.now()`.
    - Pure table-write guard triggers (`protect_public_profiles_before_update()`, `prevent_client_history_delete()`, `protect_conversations_before_write()`, `protect_messages_before_update_delete()`) — inspect `CURRENT_USER IN ('postgres', 'supabase_admin', 'service_role')` so direct HTTP `anon`/`authenticated` writes fail while internal `SECURITY DEFINER` triggers/RPCs (`sync_public_profile_from_profile()`, `create_conversation_after_inquiry_insert()`, `update_conversation_after_message_insert()`, `mark_conversation_messages_read()`) execute as trusted owner `'postgres'`.
- **Zero `CURRENT_USER` Misuse**: No `SECURITY DEFINER` function calls `CURRENT_USER` to identify callers.
- **Function Privileges**: All `28` functions run `REVOKE ALL ON FUNCTION ... FROM PUBLIC;`. Only `4` callable helpers/RPCs hold explicit `EXECUTE` grants:
  1. `public.is_service_role_or_db_admin()` → `authenticated, service_role`
  2. `public.is_admin()` → `authenticated` *(explicitly revoked from `anon`)*
  3. `public.property_has_available_room(uuid)` → `anon, authenticated`
  4. `public.mark_conversation_messages_read(uuid)` → `authenticated` *(explicitly revoked from `anon`)*

---

## 2. Authorization & Role Boundaries

| Domain | Anon | Seeker | Owner | Admin (`is_admin()`) | Service Role / DB Admin |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Signup (`auth.users`)** | `'seeker'` / `'owner'` only | — | — | `'admin'` rejected (`42501`) | `'admin'` rejected in signup trigger (`42501`) |
| **`profiles` Update** | Rejected (`42501`) | Own active row; protected cols locked | Own active row; protected cols locked | All profiles | All profiles *(incl. retirement)* |
| **`public_profiles` Update** | Rejected (`42501`) | Own active row (`display_name`, `avatar_url`) | Own active row (+ `host_display_name`) | All rows | All + `sync_public_profile_from_profile()` |
| **`properties` Create / Delete** | Rejected (`42501`) | Rejected (`42501`) | Create `'draft'`; delete own unreferenced active `'draft'` | Create non-approved; delete unreferenced `'draft'` | Full |
| **`properties` Update & Moderation** | Rejected (`42501`) | Rejected (`42501`) | Own active non-suspended only; **frozen while pending VR exists**; safe availability/archive on `'approved'` | Approve only w/ image + non-archived room + latest `'approved'` VR (`vr.created_at >= OLD.updated_at`); clears `is_verified` off `'approved'` | Full |
| **`room_options` Write / Delete** | Rejected (`42501`) | Rejected (`42501`) | Own active non-suspended; `id`/`property_id`/`created_at` locked; **material fields/inserts/deletes frozen while pending VR exists**; min `1` room on `approved`/`pending` | Full non-inquiry-referenced | Full |
| **`property_images` Write / Delete** | Rejected (`42501`) | Rejected (`42501`) | Own active non-archived/non-suspended; `id`/`property_id`/`created_at` locked; **inserts/file replace/cover changes/deletes frozen while pending VR exists**; min `1` image on `approved`/`pending` | Allowed *(min `1` image enforced)* | Full |
| **`inquiries` Insert / Update** | Rejected (`42501`) | Active seeker on eligible room (`1–12` occupants); withdraw own active | Forward-only (`responded`, `visit_scheduled`, `closed`) on own active; role-matched | Transfers / privileged close | Full |
| **`conversations` Write** | Rejected (`42501`) | Rejected (`42501`) | Rejected (`42501`) | Rejected (`42501`) | Allowed + internal triggers/RPC |
| **`messages` Insert / Read RPC** | Rejected (`42501`) / Revoked | Active `'seeker'` participant (`sender_id := auth.uid()`, `is_read = false`) | Active `'owner'` participant (`sender_id := auth.uid()`, `is_read = false`) | Rejected unless participant matching `'seeker'`/`'owner'` | Allowed (`INSERT`, `UPDATE`, `DELETE`) |
| **`verification_records` Insert / Update** | Rejected (`42501`) | Rejected (`42501`) | Insert single `'pending'` on own non-archived `'draft'|'pending'|'rejected'` *(serialized via `properties FOR UPDATE` + `uq_verification_one_pending_per_property`, `23505`)* | Review update only (`reviewed_by := auth.uid()`, DB `reviewed_at`, `created_at >= property.updated_at` on `'approved'`, allowed transitions, submission locked) | Full |
| **`reports` Insert / Update** | Rejected (`42501`) | Insert own active (`status = 'open'`) | Insert own active (`status = 'open'`) | Moderate (`status`, `resolution_notes`, `reviewed_by := auth.uid()`; original cols locked) | Full *(incl. `reporter_id := NULL` retirement)* |
| **History Hard `DELETE`** (`inquiries`, `verification_records`, `reports`) | Rejected (`42501`) | Rejected (`42501`) | Rejected (`42501`) | Rejected (`42501`) | Retention cleanup only |

