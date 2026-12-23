-- =============================================================================
-- Migration 32 (Phase 4.7 — Proposed, NOT yet applied to dev DB):
-- 4.7A: Message reply references + Owner Quick-Reply Templates (max 10)
-- 4.7B: Notification Preferences (optional vs essential) + Account Saved Searches (max 20)
-- =============================================================================
-- Additive only. Preserves all 31 historical migrations and existing data.
-- Development DB remains at 31/31 until separately authorized.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. 4.7A — Quoted Reply Reference on public.messages (nullable, additive)
-- -----------------------------------------------------------------------------
ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS reply_to_message_id uuid NULL
    REFERENCES public.messages(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_messages_reply_to
  ON public.messages (reply_to_message_id)
  WHERE reply_to_message_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.validate_message_reply_same_conversation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_ref_conv_id uuid;
BEGIN
  IF NEW.reply_to_message_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.reply_to_message_id = NEW.id THEN
    RAISE EXCEPTION 'A message cannot reply to itself.' USING ERRCODE = '22023';
  END IF;

  SELECT m.conversation_id INTO v_ref_conv_id
  FROM public.messages m
  WHERE m.id = NEW.reply_to_message_id;

  IF v_ref_conv_id IS NULL THEN
    RAISE EXCEPTION 'Referenced message does not exist.' USING ERRCODE = '23503';
  END IF;

  IF v_ref_conv_id IS DISTINCT FROM NEW.conversation_id THEN
    RAISE EXCEPTION 'Reply reference must belong to the same conversation.'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.validate_message_reply_same_conversation() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_11_messages_validate_reply ON public.messages;
CREATE TRIGGER trg_11_messages_validate_reply
  BEFORE INSERT OR UPDATE OF reply_to_message_id
  ON public.messages
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_message_reply_same_conversation();

-- -----------------------------------------------------------------------------
-- 2. 4.7A — Owner Quick-Reply Templates (private, atomic max 10 per owner)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.owner_reply_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 2 AND 60),
  category text NOT NULL CHECK (category IN (
    'availability', 'pricing', 'amenities', 'visit', 'location', 'general'
  )),
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 2 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_owner_reply_templates_owner
  ON public.owner_reply_templates (owner_id, updated_at DESC);

ALTER TABLE public.owner_reply_templates ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.owner_reply_templates FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.owner_reply_templates TO authenticated;

CREATE POLICY owner_reply_templates_select_own ON public.owner_reply_templates
  FOR SELECT TO authenticated
  USING (owner_id = auth.uid());

CREATE POLICY owner_reply_templates_insert_own ON public.owner_reply_templates
  FOR INSERT TO authenticated
  WITH CHECK (
    owner_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'owner' AND p.is_active = true AND p.deleted_at IS NULL
    )
  );

CREATE POLICY owner_reply_templates_update_own ON public.owner_reply_templates
  FOR UPDATE TO authenticated
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY owner_reply_templates_delete_own ON public.owner_reply_templates
  FOR DELETE TO authenticated
  USING (owner_id = auth.uid());

CREATE OR REPLACE FUNCTION hh_access.enforce_owner_template_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_count integer;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('hh_tpl:' || NEW.owner_id::text, 0));
  SELECT count(*)::integer INTO v_count
  FROM public.owner_reply_templates
  WHERE owner_id = NEW.owner_id;

  IF v_count >= 10 THEN
    RAISE EXCEPTION 'Maximum of 10 quick-reply templates reached.'
      USING ERRCODE = '22023';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION hh_access.enforce_owner_template_limit() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_10_owner_template_limit ON public.owner_reply_templates;
CREATE TRIGGER trg_10_owner_template_limit
  BEFORE INSERT ON public.owner_reply_templates
  FOR EACH ROW
  EXECUTE FUNCTION hh_access.enforce_owner_template_limit();

-- -----------------------------------------------------------------------------
-- 3. 4.7B — Notification Preferences (optional only; essential always enabled)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notification_preferences (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  price_drop_alerts boolean NOT NULL DEFAULT true,
  availability_alerts boolean NOT NULL DEFAULT true,
  low_availability_alerts boolean NOT NULL DEFAULT true,
  visit_reminders boolean NOT NULL DEFAULT true,
  review_updates boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.notification_preferences FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE ON TABLE public.notification_preferences TO authenticated;

CREATE POLICY notification_preferences_select_own ON public.notification_preferences
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY notification_preferences_insert_own ON public.notification_preferences
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY notification_preferences_update_own ON public.notification_preferences
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Enforce optional preferences at the authoritative notification insert boundary.
-- Essential notifications (security/system, verification, moderation, inquiry,
-- message, visit_update, review_pending) are NEVER suppressed.
CREATE OR REPLACE FUNCTION hh_access.check_notification_preferences()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_prefs record;
BEGIN
  IF NEW.type NOT IN (
    'price_drop',
    'availability_alert',
    'low_availability',
    'visit_reminder',
    'review_decision',
    'review_published',
    'review_reply_published',
    'review_report_resolved'
  ) THEN
    RETURN NEW;
  END IF;

  SELECT * INTO v_prefs
  FROM public.notification_preferences np
  WHERE np.user_id = NEW.user_id;

  IF NOT FOUND THEN
    RETURN NEW;
  END IF;

  IF NEW.type = 'price_drop' AND v_prefs.price_drop_alerts IS FALSE THEN
    RETURN NULL;
  END IF;
  IF NEW.type = 'availability_alert' AND v_prefs.availability_alerts IS FALSE THEN
    RETURN NULL;
  END IF;
  IF NEW.type = 'low_availability' AND v_prefs.low_availability_alerts IS FALSE THEN
    RETURN NULL;
  END IF;
  IF NEW.type = 'visit_reminder' AND v_prefs.visit_reminders IS FALSE THEN
    RETURN NULL;
  END IF;
  IF NEW.type IN ('review_decision', 'review_published', 'review_reply_published', 'review_report_resolved')
     AND v_prefs.review_updates IS FALSE THEN
    RETURN NULL;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION hh_access.check_notification_preferences() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_05_notifications_respect_preferences ON public.notifications;
CREATE TRIGGER trg_05_notifications_respect_preferences
  BEFORE INSERT ON public.notifications
  FOR EACH ROW
  EXECUTE FUNCTION hh_access.check_notification_preferences();

-- -----------------------------------------------------------------------------
-- 4. 4.7B — Account-Backed Saved Searches (private, atomic max 20 per seeker)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.saved_searches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 60),
  filters jsonb NOT NULL CHECK (jsonb_typeof(filters) = 'object' AND pg_column_size(filters) <= 4096),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_saved_searches_user_name
  ON public.saved_searches (user_id, lower(btrim(name)));

CREATE INDEX IF NOT EXISTS idx_saved_searches_user_updated
  ON public.saved_searches (user_id, updated_at DESC);

ALTER TABLE public.saved_searches ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.saved_searches FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.saved_searches TO authenticated;

CREATE POLICY saved_searches_select_own ON public.saved_searches
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY saved_searches_insert_own ON public.saved_searches
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'seeker' AND p.is_active = true AND p.deleted_at IS NULL
    )
  );

CREATE POLICY saved_searches_update_own ON public.saved_searches
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY saved_searches_delete_own ON public.saved_searches
  FOR DELETE TO authenticated
  USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION hh_access.enforce_saved_search_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_count integer;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('hh_saved_search:' || NEW.user_id::text, 0));
  SELECT count(*)::integer INTO v_count
  FROM public.saved_searches
  WHERE user_id = NEW.user_id;

  IF v_count >= 20 THEN
    RAISE EXCEPTION 'Maximum of 20 saved searches reached.'
      USING ERRCODE = '22023';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION hh_access.enforce_saved_search_limit() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_10_saved_search_limit ON public.saved_searches;
CREATE TRIGGER trg_10_saved_search_limit
  BEFORE INSERT ON public.saved_searches
  FOR EACH ROW
  EXECUTE FUNCTION hh_access.enforce_saved_search_limit();

COMMIT;
