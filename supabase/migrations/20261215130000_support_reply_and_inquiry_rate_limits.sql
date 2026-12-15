-- ============================================================================
-- HostelHelp - Support Replies, Property Conversation Messages & Inquiry Limits
-- Forward-only migration adding database-enforced, concurrency-safe rolling
-- rate limits to support_messages, messages, and inquiries:
--   1. Support replies: 15 successful replies / sender / rolling 10 minutes
--      (excludes the initial message inserted when creating a ticket)
--   2. Property conversation messages: 20 successful messages / sender / rolling 1 minute
--   3. New property inquiries: 10 successful new inquiries / seeker / rolling 1 hour
--      (preserves existing active-inquiry reuse including concurrent double-submits)
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Support messages: mark initial ticket-creation messages & add reply index
-- ----------------------------------------------------------------------------
ALTER TABLE public.support_messages
    ADD COLUMN IF NOT EXISTS is_initial boolean NOT NULL DEFAULT false;

WITH first_ticket_messages AS (
    SELECT
        sm.id,
        ROW_NUMBER() OVER (
            PARTITION BY sm.ticket_id
            ORDER BY sm.created_at ASC, sm.id ASC
        ) AS rn
    FROM public.support_messages sm
)
UPDATE public.support_messages sm
SET is_initial = true
FROM first_ticket_messages ftm
WHERE sm.id = ftm.id
  AND ftm.rn = 1
  AND sm.is_initial = false;

CREATE INDEX IF NOT EXISTS idx_support_messages_sender_reply_created
    ON public.support_messages (sender_id, created_at DESC)
    WHERE is_initial = false;

CREATE INDEX IF NOT EXISTS idx_messages_sender_created
    ON public.messages (sender_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 2. Update create_support_ticket so initial message sets is_initial = true
--    (preserving 5 tickets / 10m limit and 5th-newest retry calculation)
-- ----------------------------------------------------------------------------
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
    v_recent_count integer;
    v_fifth_newest_created_at timestamptz;
    v_retry_seconds integer;
    v_retry_minutes integer;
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

    PERFORM pg_catalog.pg_advisory_xact_lock(
        pg_catalog.hashtextextended('support_ticket_create:' || v_uid::text, 0)
    );

    v_now := pg_catalog.clock_timestamp();

    SELECT
        COUNT(*),
        (
            SELECT st2.created_at
            FROM public.support_tickets st2
            WHERE st2.sender_id = v_uid
              AND st2.created_at > v_now - interval '10 minutes'
            ORDER BY st2.created_at DESC, st2.id DESC
            OFFSET 4
            LIMIT 1
        )
    INTO v_recent_count, v_fifth_newest_created_at
    FROM public.support_tickets st
    WHERE st.sender_id = v_uid
      AND st.created_at > v_now - interval '10 minutes';

    IF v_recent_count >= 5 THEN
        v_retry_seconds := GREATEST(
            1,
            COALESCE(
                pg_catalog.ceil(
                    EXTRACT(EPOCH FROM ((v_fifth_newest_created_at + interval '10 minutes') - v_now))
                )::integer,
                60
            )
        );
        v_retry_minutes := GREATEST(
            1,
            LEAST(10, pg_catalog.ceil(v_retry_seconds / 60.0)::integer)
        );

        RAISE EXCEPTION
            'You have reached the limit of 5 new support requests in 10 minutes. Please try again in about %.',
            CASE
                WHEN v_retry_minutes = 1 THEN '1 minute'
                ELSE v_retry_minutes::text || ' minutes'
            END
            USING ERRCODE = 'P0429',
                  HINT = 'support_ticket_rate_limit';
    END IF;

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
        is_initial,
        created_at
    )
    VALUES (
        v_ticket_id,
        v_uid,
        v_role,
        v_message,
        true,
        v_now
    );

    RETURN v_ticket_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_support_ticket(text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_support_ticket(text, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.create_support_ticket(text, text, text) TO authenticated;

-- ----------------------------------------------------------------------------
-- 3. Enforce 15 support replies / sender / 10 minutes inside BEFORE INSERT guard
-- ----------------------------------------------------------------------------
-- SECURITY INVOKER context guard runs BEFORE trg_10_support_messages_before_insert_guard.
-- Only trusted internal SECURITY DEFINER callers (create_support_ticket running as
-- postgres) or service_role/db_admin may pass NEW.is_initial = true; ordinary
-- authenticated client inserts ALWAYS have NEW.is_initial forced to false.
CREATE OR REPLACE FUNCTION public.context_support_messages_is_initial()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
    IF CURRENT_USER IN ('postgres', 'supabase_admin', 'service_role')
       OR public.is_service_role_or_db_admin()
    THEN
        NEW.is_initial := COALESCE(NEW.is_initial, false);
    ELSE
        NEW.is_initial := false;
    END IF;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.context_support_messages_is_initial() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_05_support_messages_before_insert_context ON public.support_messages;
CREATE TRIGGER trg_05_support_messages_before_insert_context
    BEFORE INSERT ON public.support_messages
    FOR EACH ROW
    EXECUTE FUNCTION public.context_support_messages_is_initial();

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
    v_now timestamptz;
    v_recent_count integer;
    v_fifteenth_newest_created_at timestamptz;
    v_retry_seconds integer;
    v_retry_minutes integer;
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
        NEW.is_initial := COALESCE(NEW.is_initial, false);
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

    IF NOT NEW.is_initial THEN
        -- Serialize support replies per sender independently of new-ticket creation.
        PERFORM pg_catalog.pg_advisory_xact_lock(
            pg_catalog.hashtextextended('support_reply_create:' || v_uid::text, 0)
        );

        v_now := pg_catalog.clock_timestamp();

        SELECT
            COUNT(*),
            (
                SELECT sm2.created_at
                FROM public.support_messages sm2
                WHERE sm2.sender_id = v_uid
                  AND sm2.is_initial = false
                  AND sm2.created_at > v_now - interval '10 minutes'
                ORDER BY sm2.created_at DESC, sm2.id DESC
                OFFSET 14
                LIMIT 1
            )
        INTO v_recent_count, v_fifteenth_newest_created_at
        FROM public.support_messages sm
        WHERE sm.sender_id = v_uid
          AND sm.is_initial = false
          AND sm.created_at > v_now - interval '10 minutes';

        IF v_recent_count >= 15 THEN
            v_retry_seconds := GREATEST(
                1,
                COALESCE(
                    pg_catalog.ceil(
                        EXTRACT(EPOCH FROM ((v_fifteenth_newest_created_at + interval '10 minutes') - v_now))
                    )::integer,
                    60
                )
            );
            v_retry_minutes := GREATEST(
                1,
                LEAST(10, pg_catalog.ceil(v_retry_seconds / 60.0)::integer)
            );

            RAISE EXCEPTION
                'You have reached the limit of 15 support replies in 10 minutes. Please try again in about %.',
                CASE
                    WHEN v_retry_minutes = 1 THEN '1 minute'
                    ELSE v_retry_minutes::text || ' minutes'
                END
                USING ERRCODE = 'P0429',
                      HINT = 'support_reply_rate_limit';
        END IF;

        NEW.created_at := v_now;
    END IF;

    -- Authoritatively derive sender_role from profiles, ignoring client input.
    NEW.sender_role := v_role;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_support_messages_before_insert() FROM PUBLIC;

-- ----------------------------------------------------------------------------
-- 4. Enforce 20 conversation messages / sender / 1 minute inside BEFORE INSERT guard
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.validate_message_before_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_is_service boolean;
    v_uid uuid;
    v_sender_active boolean;
    v_seeker_id uuid;
    v_owner_id uuid;
    v_inquiry_status text;
    v_trimmed_body text;
    v_now timestamptz;
    v_recent_count integer;
    v_twentieth_newest_created_at timestamptz;
    v_retry_seconds integer;
BEGIN
    v_is_service := public.is_service_role_or_db_admin();

    SELECT c.seeker_id, c.owner_id, i.status
    INTO v_seeker_id, v_owner_id, v_inquiry_status
    FROM public.conversations c
    JOIN public.inquiries i ON i.id = c.inquiry_id
    WHERE c.id = NEW.conversation_id;

    IF v_seeker_id IS NULL THEN
        RAISE EXCEPTION 'Referenced conversation does not exist.'
            USING ERRCODE = '23503';
    END IF;

    v_trimmed_body := pg_catalog.btrim(COALESCE(NEW.body, ''));
    IF pg_catalog.char_length(v_trimmed_body) < 1
       OR pg_catalog.char_length(v_trimmed_body) > 2000
    THEN
        RAISE EXCEPTION 'Message body must be between 1 and 2000 characters.'
            USING ERRCODE = '22023';
    END IF;

    IF NOT v_is_service THEN
        v_uid := auth.uid();
        IF COALESCE(auth.role(), '') <> 'authenticated' OR v_uid IS NULL THEN
            RAISE EXCEPTION 'Authentication required to send messages.'
                USING ERRCODE = '42501';
        END IF;

        IF v_uid NOT IN (v_seeker_id, v_owner_id) THEN
            RAISE EXCEPTION 'Only conversation participants may send messages.'
                USING ERRCODE = '42501';
        END IF;

        SELECT EXISTS (
            SELECT 1
            FROM public.profiles pr
            WHERE pr.id = v_uid
              AND pr.is_active = true
              AND pr.deleted_at IS NULL
              AND (
                  (v_uid = v_seeker_id AND pr.role = 'seeker')
                  OR (v_uid = v_owner_id AND pr.role = 'owner')
              )
        ) INTO v_sender_active;

        IF NOT v_sender_active THEN
            RAISE EXCEPTION 'Active participant account with matching seeker/owner role required to send messages.'
                USING ERRCODE = '42501';
        END IF;

        IF v_inquiry_status NOT IN ('open', 'responded', 'visit_scheduled') THEN
            RAISE EXCEPTION 'Messages cannot be sent to a closed or withdrawn inquiry.'
                USING ERRCODE = '23514';
        END IF;

        -- Serialize conversation message inserts per sender across all conversations.
        PERFORM pg_catalog.pg_advisory_xact_lock(
            pg_catalog.hashtextextended('conversation_message_create:' || v_uid::text, 0)
        );

        v_now := pg_catalog.clock_timestamp();

        SELECT
            COUNT(*),
            (
                SELECT m2.created_at
                FROM public.messages m2
                WHERE m2.sender_id = v_uid
                  AND m2.created_at > v_now - interval '1 minute'
                ORDER BY m2.created_at DESC, m2.id DESC
                OFFSET 19
                LIMIT 1
            )
        INTO v_recent_count, v_twentieth_newest_created_at
        FROM public.messages m
        WHERE m.sender_id = v_uid
          AND m.created_at > v_now - interval '1 minute';

        IF v_recent_count >= 20 THEN
            v_retry_seconds := GREATEST(
                1,
                LEAST(
                    60,
                    COALESCE(
                        pg_catalog.ceil(
                            EXTRACT(EPOCH FROM ((v_twentieth_newest_created_at + interval '1 minute') - v_now))
                        )::integer,
                        60
                    )
                )
            );

            RAISE EXCEPTION
                'You have reached the limit of 20 messages per minute. Please try again in about %.',
                CASE
                    WHEN v_retry_seconds = 1 THEN '1 second'
                    ELSE v_retry_seconds::text || ' seconds'
                END
                USING ERRCODE = 'P0429',
                      HINT = 'conversation_message_rate_limit';
        END IF;

        -- Never trust client-supplied sender_id, read flags, or timestamp.
        NEW.sender_id := v_uid;
        NEW.body := v_trimmed_body;
        NEW.is_read := false;
        NEW.read_at := NULL;
        NEW.created_at := v_now;
        RETURN NEW;
    END IF;

    IF NEW.sender_id NOT IN (v_seeker_id, v_owner_id) THEN
        RAISE EXCEPTION 'Only conversation participants may send messages.'
            USING ERRCODE = '42501';
    END IF;

    IF v_inquiry_status NOT IN ('open', 'responded', 'visit_scheduled') THEN
        RAISE EXCEPTION 'Messages cannot be sent to a closed or withdrawn inquiry.'
            USING ERRCODE = '23514';
    END IF;

    NEW.body := v_trimmed_body;
    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.validate_message_before_insert() FROM PUBLIC;

-- ----------------------------------------------------------------------------
-- 5. Enforce 10 new inquiries / seeker / 1 hour inside BEFORE INSERT guard
--    while preserving duplicate active-pair handling under concurrency.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.validate_inquiry_before_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_is_service boolean;
    v_uid uuid;
    v_seeker_valid boolean;
    v_prop_owner_id uuid;
    v_prop_status text;
    v_prop_available boolean;
    v_prop_archived_at timestamptz;
    v_room public.room_options%ROWTYPE;
    v_has_eligible_room boolean;
    v_now timestamptz;
    v_recent_count integer;
    v_tenth_newest_created_at timestamptz;
    v_retry_seconds integer;
    v_retry_minutes integer;
BEGIN
    v_is_service := public.is_service_role_or_db_admin();

    IF NOT v_is_service THEN
        v_uid := auth.uid();
        IF COALESCE(auth.role(), '') <> 'authenticated' OR v_uid IS NULL THEN
            RAISE EXCEPTION 'Authentication required to submit an inquiry.'
                USING ERRCODE = '42501';
        END IF;
        -- Never trust client-supplied seeker_id or initial status
        NEW.seeker_id := v_uid;
        NEW.status := 'open';
    END IF;

    -- Only active seeker accounts may submit inquiries
    SELECT EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.id = NEW.seeker_id
          AND p.role = 'seeker'
          AND p.is_active = true
          AND p.deleted_at IS NULL
    ) INTO v_seeker_valid;

    IF NOT v_seeker_valid THEN
        RAISE EXCEPTION 'Only active seeker accounts may submit inquiries.'
            USING ERRCODE = '42501';
    END IF;

    IF NEW.occupant_count IS NULL OR NEW.occupant_count < 1 OR NEW.occupant_count > 12 THEN
        RAISE EXCEPTION 'Occupant count must be between 1 and 12.'
            USING ERRCODE = '22023';
    END IF;

    IF pg_catalog.char_length(pg_catalog.btrim(COALESCE(NEW.initial_message, ''))) < 10 THEN
        RAISE EXCEPTION 'Initial message must be at least 10 characters.'
            USING ERRCODE = '22023';
    END IF;

    -- Verify parent property is publicly eligible
    SELECT p.owner_id, p.status, p.is_available, p.archived_at
    INTO v_prop_owner_id, v_prop_status, v_prop_available, v_prop_archived_at
    FROM public.properties p
    WHERE p.id = NEW.property_id;

    IF v_prop_owner_id IS NULL THEN
        RAISE EXCEPTION 'Referenced property does not exist.'
            USING ERRCODE = '23503';
    END IF;

    IF v_prop_status <> 'approved' OR v_prop_available <> true OR v_prop_archived_at IS NOT NULL THEN
        RAISE EXCEPTION 'Inquiries are allowed only for approved, available, non-archived properties.'
            USING ERRCODE = '23514';
    END IF;

    -- Always derive owner_id from properties; never trust client owner_id
    NEW.owner_id := v_prop_owner_id;

    IF NEW.seeker_id = NEW.owner_id THEN
        RAISE EXCEPTION 'Users cannot submit an inquiry for their own property.'
            USING ERRCODE = '23514';
    END IF;

    -- Validate room option and occupant_count
    IF NEW.room_option_id IS NOT NULL THEN
        SELECT * INTO v_room
        FROM public.room_options ro
        WHERE ro.id = NEW.room_option_id;

        IF v_room.id IS NULL OR v_room.property_id <> NEW.property_id THEN
            RAISE EXCEPTION 'Selected room option does not belong to the inquired property.'
                USING ERRCODE = '23503';
        END IF;

        IF v_room.archived_at IS NOT NULL OR v_room.is_available <> true THEN
            RAISE EXCEPTION 'Selected room option is unavailable or archived.'
                USING ERRCODE = '23514';
        END IF;

        IF v_room.available_beds < NEW.occupant_count OR v_room.sharing_capacity < NEW.occupant_count THEN
            RAISE EXCEPTION 'Selected room option cannot accommodate % occupant(s).', NEW.occupant_count
                USING ERRCODE = '23514';
        END IF;
    ELSE
        SELECT EXISTS (
            SELECT 1
            FROM public.room_options ro
            WHERE ro.property_id = NEW.property_id
              AND ro.archived_at IS NULL
              AND ro.is_available = true
              AND ro.available_beds >= NEW.occupant_count
              AND ro.sharing_capacity >= NEW.occupant_count
        ) INTO v_has_eligible_room;

        IF NOT v_has_eligible_room THEN
            RAISE EXCEPTION 'No available room option on this property can accommodate % occupant(s).', NEW.occupant_count
                USING ERRCODE = '23514';
        END IF;
    END IF;

    IF NOT v_is_service THEN
        -- Serialize inquiry creation per seeker across properties and concurrent double-submits.
        PERFORM pg_catalog.pg_advisory_xact_lock(
            pg_catalog.hashtextextended('inquiry_create:' || v_uid::text, 0)
        );

        -- Check existing active inquiry under the lock BEFORE quota so a concurrent
        -- double-submit on the same property resolves to 23505 -> thread reuse even
        -- when the first successful insert reaches the 10-inquiry limit.
        IF EXISTS (
            SELECT 1
            FROM public.inquiries existing_inq
            WHERE existing_inq.seeker_id = v_uid
              AND existing_inq.property_id = NEW.property_id
              AND existing_inq.status IN ('open', 'responded', 'visit_scheduled')
        ) THEN
            RAISE EXCEPTION 'An active inquiry already exists for this property.'
                USING ERRCODE = '23505';
        END IF;

        v_now := pg_catalog.clock_timestamp();

        SELECT
            COUNT(*),
            (
                SELECT i2.created_at
                FROM public.inquiries i2
                WHERE i2.seeker_id = v_uid
                  AND i2.created_at > v_now - interval '1 hour'
                ORDER BY i2.created_at DESC, i2.id DESC
                OFFSET 9
                LIMIT 1
            )
        INTO v_recent_count, v_tenth_newest_created_at
        FROM public.inquiries i
        WHERE i.seeker_id = v_uid
          AND i.created_at > v_now - interval '1 hour';

        IF v_recent_count >= 10 THEN
            v_retry_seconds := GREATEST(
                1,
                COALESCE(
                    pg_catalog.ceil(
                        EXTRACT(EPOCH FROM ((v_tenth_newest_created_at + interval '1 hour') - v_now))
                    )::integer,
                    60
                )
            );
            v_retry_minutes := GREATEST(
                1,
                LEAST(60, pg_catalog.ceil(v_retry_seconds / 60.0)::integer)
            );

            RAISE EXCEPTION
                'You have reached the limit of 10 new property inquiries per hour. Please try again in about %.',
                CASE
                    WHEN v_retry_minutes = 1 THEN '1 minute'
                    ELSE v_retry_minutes::text || ' minutes'
                END
                USING ERRCODE = 'P0429',
                      HINT = 'inquiry_create_rate_limit';
        END IF;

        NEW.created_at := v_now;
    END IF;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.validate_inquiry_before_insert() FROM PUBLIC;

COMMIT;
