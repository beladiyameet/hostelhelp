-- =============================================================================
-- HostelHelp — Migration 34 (Phase 5.4.2): Least-Privilege Table Grants
-- =============================================================================
-- Additive security hardening only. Preserves all existing RLS policies,
-- active-session / MFA checks, column-level rules, and legitimate CRUD flows.
--
-- Removes unnecessary default Supabase public-schema privileges (TRUNCATE,
-- REFERENCES, TRIGGER) inherited by authenticated / anon / PUBLIC on the three
-- Phase 4.7 tables introduced prior to explicit privilege tightening:
--   - public.owner_reply_templates
--   - public.notification_preferences
--   - public.saved_searches
--
-- Also revokes unnecessary DELETE on public.notification_preferences (no
-- product workflow deletes preference rows; accounts toggle flags via upsert).
-- =============================================================================

REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLE
  public.owner_reply_templates,
  public.notification_preferences,
  public.saved_searches
FROM PUBLIC, anon, authenticated;

REVOKE DELETE ON TABLE public.notification_preferences
FROM PUBLIC, anon, authenticated;

-- Ensure anon has zero table-level privileges on these private tables.
REVOKE ALL ON TABLE
  public.owner_reply_templates,
  public.notification_preferences,
  public.saved_searches
FROM anon;

-- Ensure authenticated retains only the required least-privilege capabilities.
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.owner_reply_templates,
  public.saved_searches
TO authenticated;

GRANT SELECT, INSERT, UPDATE ON TABLE
  public.notification_preferences
TO authenticated;
