BEGIN;

-- Phase 3.7B: Atomic message sending with Owner first-reply status transition.
-- Additive SECURITY INVOKER RPC that enforces all existing RLS policies,
-- column-level grants, and table triggers in a single database transaction.

CREATE OR REPLACE FUNCTION public.send_conversation_message(
    p_conversation_id uuid,
    p_body text
)
RETURNS TABLE (
    id uuid,
    conversation_id uuid,
    sender_id uuid,
    body text,
    is_read boolean,
    read_at timestamp with time zone,
    created_at timestamp with time zone,
    inquiry_id uuid,
    inquiry_status text,
    status_transitioned boolean
)
LANGUAGE plpgsql
SECURITY INVOKER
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
    v_msg_id uuid;
    v_msg_conv_id uuid;
    v_msg_sender_id uuid;
    v_msg_body text;
    v_msg_is_read boolean;
    v_msg_read_at timestamp with time zone;
    v_msg_created_at timestamp with time zone;
BEGIN
    v_uid := auth.uid();
    IF COALESCE(auth.role(), '') <> 'authenticated' OR v_uid IS NULL THEN
        RAISE EXCEPTION 'Authentication required to send messages.'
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

    -- Subject to conversations_auth_select and inquiries_auth_select RLS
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

    -- Subject to messages column INSERT/SELECT grants, messages_auth_insert/select RLS,
    -- trg_10_messages_before_insert_validate, and trg_20_messages_after_insert_conversation.
    INSERT INTO public.messages (conversation_id, sender_id, body)
    VALUES (p_conversation_id, v_uid, v_trimmed_body)
    RETURNING
        messages.id,
        messages.conversation_id,
        messages.sender_id,
        messages.body,
        messages.is_read,
        messages.read_at,
        messages.created_at
    INTO
        v_msg_id,
        v_msg_conv_id,
        v_msg_sender_id,
        v_msg_body,
        v_msg_is_read,
        v_msg_read_at,
        v_msg_created_at;

    v_next_status := v_inquiry_status;

    -- Automatically transition inquiry from open -> responded on the Owner's first reply.
    -- Guarded atomically in the same transaction; never modifies status on Seeker messages.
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
            SELECT i.status
            INTO v_next_status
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
        v_msg_is_read,
        v_msg_read_at,
        v_msg_created_at,
        v_inquiry_id,
        COALESCE(v_next_status, v_inquiry_status),
        v_status_transitioned;
END;
$$;

REVOKE ALL ON FUNCTION public.send_conversation_message(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.send_conversation_message(uuid, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.send_conversation_message(uuid, text) TO authenticated;

COMMIT;
