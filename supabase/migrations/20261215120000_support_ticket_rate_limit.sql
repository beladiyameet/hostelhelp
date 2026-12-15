-- ============================================================================
-- HostelHelp - Support Ticket Creation Rate Limiting
-- Forward-only migration limiting new Support tickets to 5 successful creations
-- per signed-in account in a rolling 10-minute window inside create_support_ticket.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Index for per-account rolling creation-window lookups
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_support_tickets_sender_created
    ON public.support_tickets (sender_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 2. Replace create_support_ticket with per-account advisory lock & quota check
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

    -- Serialize concurrent ticket creations per authenticated account without blocking other accounts.
    PERFORM pg_catalog.pg_advisory_xact_lock(
        pg_catalog.hashtextextended('support_ticket_create:' || v_uid::text, 0)
    );

    -- Read wall-clock time after acquiring the per-account lock so waiting calls see committed inserts.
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

COMMIT;
