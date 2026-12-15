-- ============================================================================
-- HostelHelp - Contact Us & Support Tickets / Messages System
-- Forward-only migration creating isolated support tables, RPC, triggers,
-- RLS policies, indexes, and notification entity_type support.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. support_tickets
-- ----------------------------------------------------------------------------
CREATE TABLE public.support_tickets (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    sender_id uuid NOT NULL,
    sender_role text NOT NULL,
    category text NOT NULL,
    subject text NOT NULL,
    status text NOT NULL DEFAULT 'open',
    last_message_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    resolved_at timestamptz NULL,
    resolved_by uuid NULL,
    created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    CONSTRAINT pk_support_tickets PRIMARY KEY (id),
    CONSTRAINT fk_support_tickets_sender_id FOREIGN KEY (sender_id)
        REFERENCES public.profiles(id) ON DELETE RESTRICT,
    CONSTRAINT fk_support_tickets_resolved_by FOREIGN KEY (resolved_by)
        REFERENCES public.profiles(id) ON DELETE SET NULL,
    CONSTRAINT chk_support_tickets_sender_role CHECK (sender_role IN ('seeker', 'owner')),
    CONSTRAINT chk_support_tickets_category CHECK (
        category IN (
            'general',
            'account',
            'listing_help',
            'verification_question',
            'technical_issue',
            'other'
        )
    ),
    CONSTRAINT chk_support_tickets_subject CHECK (
        pg_catalog.char_length(pg_catalog.btrim(subject)) BETWEEN 5 AND 160
    ),
    CONSTRAINT chk_support_tickets_status CHECK (status IN ('open', 'in_progress', 'resolved'))
);

-- ----------------------------------------------------------------------------
-- 2. support_messages (immutable append-only history)
-- ----------------------------------------------------------------------------
CREATE TABLE public.support_messages (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    ticket_id uuid NOT NULL,
    sender_id uuid NOT NULL,
    sender_role text NOT NULL,
    body text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    CONSTRAINT pk_support_messages PRIMARY KEY (id),
    CONSTRAINT fk_support_messages_ticket_id FOREIGN KEY (ticket_id)
        REFERENCES public.support_tickets(id) ON DELETE RESTRICT,
    CONSTRAINT fk_support_messages_sender_id FOREIGN KEY (sender_id)
        REFERENCES public.profiles(id) ON DELETE RESTRICT,
    CONSTRAINT chk_support_messages_sender_role CHECK (sender_role IN ('seeker', 'owner', 'admin')),
    CONSTRAINT chk_support_messages_body CHECK (
        pg_catalog.char_length(pg_catalog.btrim(body)) BETWEEN 1 AND 2000
    )
);

-- ----------------------------------------------------------------------------
-- 3. Indexes
-- ----------------------------------------------------------------------------
CREATE INDEX idx_support_tickets_sender_activity
    ON public.support_tickets (sender_id, last_message_at DESC);

CREATE INDEX idx_support_tickets_status_activity
    ON public.support_tickets (status, last_message_at DESC);

CREATE INDEX idx_support_messages_ticket_created
    ON public.support_messages (ticket_id, created_at ASC, id ASC);

-- ----------------------------------------------------------------------------
-- 4. Extend public.notifications entity_type CHECK constraint safely
-- ----------------------------------------------------------------------------
ALTER TABLE public.notifications
    DROP CONSTRAINT IF EXISTS chk_notifications_entity_type;

ALTER TABLE public.notifications
    ADD CONSTRAINT chk_notifications_entity_type CHECK (
        entity_type IS NULL OR entity_type IN (
            'property',
            'room_option',
            'inquiry',
            'conversation',
            'verification_record',
            'report',
            'support_ticket'
        )
    );

-- ----------------------------------------------------------------------------
-- 5. Triggers & Atomic RPC
-- ----------------------------------------------------------------------------

-- SECURITY INVOKER guard on support_tickets so CURRENT_USER reflects direct
-- client PostgREST calls ('authenticated') vs. internal SECURITY DEFINER
-- RPC/trigger functions ('postgres') or service_role.
CREATE OR REPLACE FUNCTION public.guard_support_tickets_before_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    v_is_internal boolean;
    v_is_admin boolean;
BEGIN
    v_is_internal :=
        CURRENT_USER IN ('postgres', 'supabase_admin', 'service_role')
        OR public.is_service_role_or_db_admin();

    IF TG_OP = 'INSERT' THEN
        IF NOT v_is_internal THEN
            RAISE EXCEPTION 'Support tickets must be created via create_support_ticket().'
                USING ERRCODE = '42501';
        END IF;
        RETURN NEW;
    ELSIF TG_OP = 'UPDATE' THEN
        IF v_is_internal THEN
            RETURN NEW;
        END IF;

        v_is_admin := public.is_admin();
        IF NOT v_is_admin THEN
            RAISE EXCEPTION 'Only authorized administrators may update support ticket status.'
                USING ERRCODE = '42501';
        END IF;

        IF NEW.id IS DISTINCT FROM OLD.id
           OR NEW.sender_id IS DISTINCT FROM OLD.sender_id
           OR NEW.sender_role IS DISTINCT FROM OLD.sender_role
           OR NEW.category IS DISTINCT FROM OLD.category
           OR NEW.subject IS DISTINCT FROM OLD.subject
           OR NEW.last_message_at IS DISTINCT FROM OLD.last_message_at
           OR NEW.created_at IS DISTINCT FROM OLD.created_at
        THEN
            RAISE EXCEPTION 'Support ticket identity, category, subject, and activity timestamps are immutable.'
                USING ERRCODE = '42501';
        END IF;

        IF NEW.status IS DISTINCT FROM OLD.status THEN
            IF NEW.status = 'resolved' THEN
                NEW.resolved_at := pg_catalog.now();
                NEW.resolved_by := auth.uid();
            ELSE
                NEW.resolved_at := NULL;
                NEW.resolved_by := NULL;
            END IF;
        ELSE
            IF NEW.resolved_at IS DISTINCT FROM OLD.resolved_at
               OR NEW.resolved_by IS DISTINCT FROM OLD.resolved_by
            THEN
                RAISE EXCEPTION 'Resolution metadata can only change with ticket status.'
                    USING ERRCODE = '42501';
            END IF;
        END IF;

        RETURN NEW;
    END IF;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_support_tickets_before_write() FROM PUBLIC;

CREATE TRIGGER trg_10_support_tickets_before_write_guard
    BEFORE INSERT OR UPDATE ON public.support_tickets
    FOR EACH ROW
    EXECUTE FUNCTION public.guard_support_tickets_before_write();

CREATE TRIGGER trg_10_support_tickets_before_delete_protect
    BEFORE DELETE ON public.support_tickets
    FOR EACH ROW
    EXECUTE FUNCTION public.prevent_client_history_delete();

CREATE TRIGGER trg_90_support_tickets_set_updated_at
    BEFORE UPDATE ON public.support_tickets
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

-- Validates support_messages insertion authoritatively against profiles and
-- support_tickets, deriving sender_role from the database and blocking
-- unauthorized or cross-ticket messages.
CREATE OR REPLACE FUNCTION public.guard_support_messages_before_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_is_service boolean;
    v_uid uuid;
    v_role text;
    v_is_active boolean;
    v_deleted_at timestamptz;
    v_ticket_sender_id uuid;
    v_trimmed_body text;
BEGIN
    v_is_service := public.is_service_role_or_db_admin();

    v_trimmed_body := pg_catalog.btrim(COALESCE(NEW.body, ''));
    IF pg_catalog.char_length(v_trimmed_body) < 1
       OR pg_catalog.char_length(v_trimmed_body) > 2000
    THEN
        RAISE EXCEPTION 'Support message must be between 1 and 2000 characters.'
            USING ERRCODE = '22023';
    END IF;
    NEW.body := v_trimmed_body;

    IF v_is_service THEN
        IF NEW.sender_role IS NULL THEN
            SELECT p.role
            INTO NEW.sender_role
            FROM public.profiles p
            WHERE p.id = NEW.sender_id;
        END IF;
        RETURN NEW;
    END IF;

    v_uid := auth.uid();
    IF COALESCE(auth.role(), '') <> 'authenticated' OR v_uid IS NULL THEN
        RAISE EXCEPTION 'Authentication required to send support messages.'
            USING ERRCODE = '42501';
    END IF;

    IF NEW.sender_id IS DISTINCT FROM v_uid THEN
        RAISE EXCEPTION 'Support message sender_id must match the authenticated user.'
            USING ERRCODE = '42501';
    END IF;

    SELECT p.role, p.is_active, p.deleted_at
    INTO v_role, v_is_active, v_deleted_at
    FROM public.profiles p
    WHERE p.id = v_uid;

    IF v_role IS NULL
       OR v_is_active IS DISTINCT FROM true
       OR v_deleted_at IS NOT NULL
       OR v_role NOT IN ('seeker', 'owner', 'admin')
    THEN
        RAISE EXCEPTION 'Active Seeker, Owner, or Admin account required.'
            USING ERRCODE = '42501';
    END IF;

    SELECT t.sender_id
    INTO v_ticket_sender_id
    FROM public.support_tickets t
    WHERE t.id = NEW.ticket_id;

    IF v_ticket_sender_id IS NULL THEN
        RAISE EXCEPTION 'Support ticket not found.'
            USING ERRCODE = 'P0002';
    END IF;

    IF v_role <> 'admin' AND v_ticket_sender_id IS DISTINCT FROM v_uid THEN
        RAISE EXCEPTION 'Users can only reply to their own support tickets.'
            USING ERRCODE = '42501';
    END IF;

    -- Authoritatively derive sender_role from profiles, ignoring client input.
    NEW.sender_role := v_role;
    NEW.created_at := pg_catalog.now();

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_support_messages_before_insert() FROM PUBLIC;

CREATE TRIGGER trg_10_support_messages_before_insert_guard
    BEFORE INSERT ON public.support_messages
    FOR EACH ROW
    EXECUTE FUNCTION public.guard_support_messages_before_insert();

CREATE OR REPLACE FUNCTION public.prevent_support_message_mutation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
    IF CURRENT_USER IN ('postgres', 'supabase_admin', 'service_role')
       OR public.is_service_role_or_db_admin()
    THEN
        IF TG_OP = 'DELETE' THEN
            RETURN OLD;
        END IF;
        RETURN NEW;
    END IF;

    RAISE EXCEPTION 'Support message history is immutable and cannot be edited or deleted.'
        USING ERRCODE = '42501';
END;
$$;

REVOKE ALL ON FUNCTION public.prevent_support_message_mutation() FROM PUBLIC;

CREATE TRIGGER trg_10_support_messages_before_mutate_protect
    BEFORE UPDATE OR DELETE ON public.support_messages
    FOR EACH ROW
    EXECUTE FUNCTION public.prevent_support_message_mutation();

-- Updates parent ticket activity timestamp on every message and automatically
-- reopens resolved tickets when the original Seeker/Owner sends a reply.
CREATE OR REPLACE FUNCTION public.sync_support_ticket_after_message()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF NEW.sender_role IN ('seeker', 'owner') THEN
        UPDATE public.support_tickets
        SET last_message_at = GREATEST(last_message_at, NEW.created_at),
            status = CASE
                WHEN status = 'resolved' THEN 'open'
                ELSE status
            END,
            resolved_at = CASE
                WHEN status = 'resolved' THEN NULL
                ELSE resolved_at
            END,
            resolved_by = CASE
                WHEN status = 'resolved' THEN NULL
                ELSE resolved_by
            END
        WHERE id = NEW.ticket_id;
    ELSE
        UPDATE public.support_tickets
        SET last_message_at = GREATEST(last_message_at, NEW.created_at)
        WHERE id = NEW.ticket_id;
    END IF;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.sync_support_ticket_after_message() FROM PUBLIC;

CREATE TRIGGER trg_20_support_messages_after_insert_sync
    AFTER INSERT ON public.support_messages
    FOR EACH ROW
    EXECUTE FUNCTION public.sync_support_ticket_after_message();

-- Atomic ticket + initial message creation RPC restricted to active Seekers and Owners.
CREATE OR REPLACE FUNCTION public.create_support_ticket(
    p_category text,
    p_subject text,
    p_message text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_uid uuid;
    v_role text;
    v_is_active boolean;
    v_deleted_at timestamptz;
    v_category text;
    v_subject text;
    v_message text;
    v_now timestamptz;
    v_ticket_id uuid;
BEGIN
    v_uid := auth.uid();
    IF COALESCE(auth.role(), '') <> 'authenticated' OR v_uid IS NULL THEN
        RAISE EXCEPTION 'Authentication required to submit a support request.'
            USING ERRCODE = '42501';
    END IF;

    SELECT p.role, p.is_active, p.deleted_at
    INTO v_role, v_is_active, v_deleted_at
    FROM public.profiles p
    WHERE p.id = v_uid;

    IF v_role IS NULL
       OR v_is_active IS DISTINCT FROM true
       OR v_deleted_at IS NOT NULL
    THEN
        RAISE EXCEPTION 'An active account is required to submit a support request.'
            USING ERRCODE = '42501';
    END IF;

    IF v_role NOT IN ('seeker', 'owner') THEN
        RAISE EXCEPTION 'Only Stay Seekers and Property Owners can create user support tickets.'
            USING ERRCODE = '42501';
    END IF;

    v_category := pg_catalog.btrim(COALESCE(p_category, ''));
    IF v_category NOT IN (
        'general',
        'account',
        'listing_help',
        'verification_question',
        'technical_issue',
        'other'
    ) THEN
        RAISE EXCEPTION 'Invalid support category.'
            USING ERRCODE = '22023';
    END IF;

    v_subject := pg_catalog.btrim(COALESCE(p_subject, ''));
    IF pg_catalog.char_length(v_subject) < 5
       OR pg_catalog.char_length(v_subject) > 160
    THEN
        RAISE EXCEPTION 'Subject must be between 5 and 160 characters.'
            USING ERRCODE = '22023';
    END IF;

    v_message := pg_catalog.btrim(COALESCE(p_message, ''));
    IF pg_catalog.char_length(v_message) < 1
       OR pg_catalog.char_length(v_message) > 2000
    THEN
        RAISE EXCEPTION 'Message must be between 1 and 2000 characters.'
            USING ERRCODE = '22023';
    END IF;

    v_now := pg_catalog.now();

    INSERT INTO public.support_tickets (
        sender_id,
        sender_role,
        category,
        subject,
        status,
        last_message_at,
        created_at,
        updated_at
    )
    VALUES (
        v_uid,
        v_role,
        v_category,
        v_subject,
        'open',
        v_now,
        v_now,
        v_now
    )
    RETURNING id INTO v_ticket_id;

    INSERT INTO public.support_messages (
        ticket_id,
        sender_id,
        sender_role,
        body,
        created_at
    )
    VALUES (
        v_ticket_id,
        v_uid,
        v_role,
        v_message,
        v_now
    );

    RETURN v_ticket_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_support_ticket(text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_support_ticket(text, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.create_support_ticket(text, text, text) TO authenticated;

-- ----------------------------------------------------------------------------
-- 6. Grants & Row Level Security
-- ----------------------------------------------------------------------------
REVOKE ALL ON TABLE public.support_tickets FROM PUBLIC;
REVOKE ALL ON TABLE public.support_tickets FROM anon;
REVOKE ALL ON TABLE public.support_tickets FROM authenticated;
GRANT ALL ON TABLE public.support_tickets TO service_role;
GRANT SELECT ON TABLE public.support_tickets TO authenticated;
GRANT UPDATE (status) ON TABLE public.support_tickets TO authenticated;

REVOKE ALL ON TABLE public.support_messages FROM PUBLIC;
REVOKE ALL ON TABLE public.support_messages FROM anon;
REVOKE ALL ON TABLE public.support_messages FROM authenticated;
GRANT ALL ON TABLE public.support_messages TO service_role;
GRANT SELECT ON TABLE public.support_messages TO authenticated;
GRANT INSERT (ticket_id, sender_id, body) ON TABLE public.support_messages TO authenticated;

ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_messages ENABLE ROW LEVEL SECURITY;

-- support_tickets policies
CREATE POLICY support_tickets_auth_select ON public.support_tickets
    FOR SELECT TO authenticated
    USING (sender_id = auth.uid() OR public.is_admin());

CREATE POLICY support_tickets_auth_update ON public.support_tickets
    FOR UPDATE TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

-- support_messages policies
CREATE POLICY support_messages_auth_select ON public.support_messages
    FOR SELECT TO authenticated
    USING (
        public.is_admin()
        OR EXISTS (
            SELECT 1
            FROM public.support_tickets t
            WHERE t.id = ticket_id
              AND t.sender_id = auth.uid()
        )
    );

CREATE POLICY support_messages_auth_insert ON public.support_messages
    FOR INSERT TO authenticated
    WITH CHECK (
        sender_id = auth.uid()
        AND EXISTS (
            SELECT 1
            FROM public.profiles p
            WHERE p.id = auth.uid()
              AND p.is_active = true
              AND p.deleted_at IS NULL
        )
        AND (
            public.is_admin()
            OR EXISTS (
                SELECT 1
                FROM public.support_tickets t
                WHERE t.id = ticket_id
                  AND t.sender_id = auth.uid()
            )
        )
    );

COMMIT;
