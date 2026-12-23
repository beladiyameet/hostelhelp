-- =============================================================================
-- Migration 33 (Phase 5.2.1 — Security Remediation & Quoted Reply RPC):
-- 1. Distinct versioned RPC public.send_conversation_message_v2() with optional
--    reply_to_message_id (zero overload ambiguity; preserves legacy 2-arg RPC).
-- 2. SEC-01 Remediation: Require public.hh_session_active() + active profile
--    on ALL direct RLS policies for owner_reply_templates, notification_preferences,
--    and saved_searches.
-- 3. DB-level rejection of sensitive/private keys inside saved_searches.filters.
-- =============================================================================
-- Additive only. M1..M32 remain byte-for-byte unchanged.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Column-level INSERT/SELECT grant for reply_to_message_id (no UPDATE grant)
-- -----------------------------------------------------------------------------
GRANT SELECT (reply_to_message_id), INSERT (reply_to_message_id)
  ON TABLE public.messages TO authenticated;

-- -----------------------------------------------------------------------------
-- 2. Versioned reply-aware message RPC (leaves legacy 2-arg RPC untouched)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.send_conversation_message_v2(
  p_conversation_id uuid,
  p_body text,
  p_reply_to_message_id uuid DEFAULT NULL
)
RETURNS TABLE(
  id uuid,
  conversation_id uuid,
  sender_id uuid,
  body text,
  reply_to_message_id uuid,
  is_read boolean,
  read_at timestamp with time zone,
  created_at timestamp with time zone,
  inquiry_id uuid,
  inquiry_status text,
  status_transitioned boolean
)
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_trimmed_body text;
  v_conv_id uuid;
  v_inquiry_id uuid;
  v_seeker_id uuid;
  v_owner_id uuid;
  v_inquiry_status text;
  v_next_status text;
  v_status_transitioned boolean := false;
  v_ref_conv_id uuid;
  v_msg_id uuid;
  v_msg_conv_id uuid;
  v_msg_sender_id uuid;
  v_msg_body text;
  v_msg_reply_to uuid;
  v_msg_is_read boolean;
  v_msg_read_at timestamp with time zone;
  v_msg_created_at timestamp with time zone;
BEGIN
  v_uid := auth.uid();
  IF COALESCE(auth.role(), '') <> 'authenticated'
     OR v_uid IS NULL
     OR public.hh_session_active() IS NOT TRUE
  THEN
    RAISE EXCEPTION 'Active authenticated session required to send messages.'
      USING ERRCODE = '42501';
  END IF;

  IF p_conversation_id IS NULL THEN
    RAISE EXCEPTION 'Conversation ID is required.'
      USING ERRCODE = '22023';
  END IF;

  v_trimmed_body := pg_catalog.btrim(COALESCE(p_body, ''));
  IF pg_catalog.char_length(v_trimmed_body) < 1
     OR pg_catalog.char_length(v_trimmed_body) > 2000
  THEN
    RAISE EXCEPTION 'Message body must be between 1 and 2000 characters.'
      USING ERRCODE = '22023';
  END IF;

  -- Subject to conversations & inquiries RLS.
  SELECT c.id, c.inquiry_id, c.seeker_id, c.owner_id, i.status
    INTO v_conv_id, v_inquiry_id, v_seeker_id, v_owner_id, v_inquiry_status
  FROM public.conversations c
  JOIN public.inquiries i ON i.id = c.inquiry_id
  WHERE c.id = p_conversation_id;

  IF v_conv_id IS NULL THEN
    RAISE EXCEPTION 'Conversation not found or inaccessible.'
      USING ERRCODE = '42501';
  END IF;

  IF v_uid NOT IN (v_seeker_id, v_owner_id) THEN
    RAISE EXCEPTION 'Only conversation participants may send messages.'
      USING ERRCODE = '42501';
  END IF;

  IF v_inquiry_status NOT IN ('open', 'responded', 'visit_scheduled') THEN
    RAISE EXCEPTION 'Messages cannot be sent to a closed or withdrawn inquiry.'
      USING ERRCODE = '23514';
  END IF;

  -- Explicit same-conversation check (reinforced independently by trg_11_messages_validate_reply).
  IF p_reply_to_message_id IS NOT NULL THEN
    SELECT m.conversation_id INTO v_ref_conv_id
    FROM public.messages m
    WHERE m.id = p_reply_to_message_id;

    IF v_ref_conv_id IS NULL THEN
      RAISE EXCEPTION 'Referenced message not found or inaccessible.'
        USING ERRCODE = '23503';
    END IF;

    IF v_ref_conv_id IS DISTINCT FROM p_conversation_id THEN
      RAISE EXCEPTION 'Reply reference must belong to the same conversation.'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  INSERT INTO public.messages (conversation_id, sender_id, body, reply_to_message_id)
  VALUES (p_conversation_id, v_uid, v_trimmed_body, p_reply_to_message_id)
  RETURNING
    messages.id,
    messages.conversation_id,
    messages.sender_id,
    messages.body,
    messages.reply_to_message_id,
    messages.is_read,
    messages.read_at,
    messages.created_at
  INTO
    v_msg_id,
    v_msg_conv_id,
    v_msg_sender_id,
    v_msg_body,
    v_msg_reply_to,
    v_msg_is_read,
    v_msg_read_at,
    v_msg_created_at;

  v_next_status := v_inquiry_status;

  IF v_uid = v_owner_id AND v_inquiry_status = 'open' THEN
    UPDATE public.inquiries
    SET status = 'responded'
    WHERE public.inquiries.id = v_inquiry_id
      AND public.inquiries.owner_id = v_uid
      AND public.inquiries.status = 'open';

    IF FOUND THEN
      v_next_status := 'responded';
      v_status_transitioned := true;
    ELSE
      SELECT i.status INTO v_next_status
      FROM public.inquiries i
      WHERE i.id = v_inquiry_id;
    END IF;
  END IF;

  RETURN QUERY
  SELECT
    v_msg_id,
    v_msg_conv_id,
    v_msg_sender_id,
    v_msg_body,
    v_msg_reply_to,
    v_msg_is_read,
    v_msg_read_at,
    v_msg_created_at,
    v_inquiry_id,
    COALESCE(v_next_status, v_inquiry_status),
    v_status_transitioned;
END;
$$;

REVOKE ALL ON FUNCTION public.send_conversation_message_v2(uuid, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.send_conversation_message_v2(uuid, text, uuid) TO authenticated;

-- -----------------------------------------------------------------------------
-- 3. SEC-01 Remediation — Active-session & active-profile RLS on M32 tables
-- -----------------------------------------------------------------------------

-- 3a. public.owner_reply_templates
DROP POLICY IF EXISTS owner_reply_templates_select_own ON public.owner_reply_templates;
DROP POLICY IF EXISTS owner_reply_templates_insert_own ON public.owner_reply_templates;
DROP POLICY IF EXISTS owner_reply_templates_update_own ON public.owner_reply_templates;
DROP POLICY IF EXISTS owner_reply_templates_delete_own ON public.owner_reply_templates;

CREATE POLICY owner_reply_templates_select_own ON public.owner_reply_templates
  FOR SELECT TO authenticated
  USING (
    owner_id = auth.uid()
    AND public.hh_session_active()
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'owner' AND p.is_active = true AND p.deleted_at IS NULL
    )
  );

CREATE POLICY owner_reply_templates_insert_own ON public.owner_reply_templates
  FOR INSERT TO authenticated
  WITH CHECK (
    owner_id = auth.uid()
    AND public.hh_session_active()
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'owner' AND p.is_active = true AND p.deleted_at IS NULL
    )
  );

CREATE POLICY owner_reply_templates_update_own ON public.owner_reply_templates
  FOR UPDATE TO authenticated
  USING (
    owner_id = auth.uid()
    AND public.hh_session_active()
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'owner' AND p.is_active = true AND p.deleted_at IS NULL
    )
  )
  WITH CHECK (
    owner_id = auth.uid()
    AND public.hh_session_active()
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'owner' AND p.is_active = true AND p.deleted_at IS NULL
    )
  );

CREATE POLICY owner_reply_templates_delete_own ON public.owner_reply_templates
  FOR DELETE TO authenticated
  USING (
    owner_id = auth.uid()
    AND public.hh_session_active()
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'owner' AND p.is_active = true AND p.deleted_at IS NULL
    )
  );

-- 3b. public.notification_preferences
DROP POLICY IF EXISTS notification_preferences_select_own ON public.notification_preferences;
DROP POLICY IF EXISTS notification_preferences_insert_own ON public.notification_preferences;
DROP POLICY IF EXISTS notification_preferences_update_own ON public.notification_preferences;

CREATE POLICY notification_preferences_select_own ON public.notification_preferences
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    AND public.hh_session_active()
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.is_active = true AND p.deleted_at IS NULL
    )
  );

CREATE POLICY notification_preferences_insert_own ON public.notification_preferences
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND public.hh_session_active()
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.is_active = true AND p.deleted_at IS NULL
    )
  );

CREATE POLICY notification_preferences_update_own ON public.notification_preferences
  FOR UPDATE TO authenticated
  USING (
    user_id = auth.uid()
    AND public.hh_session_active()
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.is_active = true AND p.deleted_at IS NULL
    )
  )
  WITH CHECK (
    user_id = auth.uid()
    AND public.hh_session_active()
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.is_active = true AND p.deleted_at IS NULL
    )
  );

-- 3c. public.saved_searches
DROP POLICY IF EXISTS saved_searches_select_own ON public.saved_searches;
DROP POLICY IF EXISTS saved_searches_insert_own ON public.saved_searches;
DROP POLICY IF EXISTS saved_searches_update_own ON public.saved_searches;
DROP POLICY IF EXISTS saved_searches_delete_own ON public.saved_searches;

CREATE POLICY saved_searches_select_own ON public.saved_searches
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    AND public.hh_session_active()
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'seeker' AND p.is_active = true AND p.deleted_at IS NULL
    )
  );

CREATE POLICY saved_searches_insert_own ON public.saved_searches
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND public.hh_session_active()
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'seeker' AND p.is_active = true AND p.deleted_at IS NULL
    )
  );

CREATE POLICY saved_searches_update_own ON public.saved_searches
  FOR UPDATE TO authenticated
  USING (
    user_id = auth.uid()
    AND public.hh_session_active()
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'seeker' AND p.is_active = true AND p.deleted_at IS NULL
    )
  )
  WITH CHECK (
    user_id = auth.uid()
    AND public.hh_session_active()
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'seeker' AND p.is_active = true AND p.deleted_at IS NULL
    )
  );

CREATE POLICY saved_searches_delete_own ON public.saved_searches
  FOR DELETE TO authenticated
  USING (
    user_id = auth.uid()
    AND public.hh_session_active()
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'seeker' AND p.is_active = true AND p.deleted_at IS NULL
    )
  );

-- -----------------------------------------------------------------------------
-- 4. Reject sensitive/private keys inside saved_searches.filters at DB boundary
-- -----------------------------------------------------------------------------
ALTER TABLE public.saved_searches
  DROP CONSTRAINT IF EXISTS chk_saved_searches_no_sensitive_keys;

ALTER TABLE public.saved_searches
  ADD CONSTRAINT chk_saved_searches_no_sensitive_keys
  CHECK (NOT (filters ?| ARRAY[
    'latitude', 'longitude', 'lat', 'lng',
    'token', 'access_token', 'refresh_token',
    'redirect', 'url', 'password', 'email'
  ]));

COMMIT;
