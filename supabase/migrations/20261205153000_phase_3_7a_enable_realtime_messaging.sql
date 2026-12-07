BEGIN;

-- Phase 3.7A: Enable Supabase Realtime for messaging and inquiry tables.
-- Additive and idempotent: adds only public.messages, public.conversations,
-- and public.inquiries to the existing supabase_realtime publication.
-- Does not add public.notifications, drop/recreate the publication, or alter
-- schemas, triggers, functions, grants, or RLS policies.

DO $$
DECLARE
    v_table text;
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_publication
        WHERE pubname = 'supabase_realtime'
    ) THEN
        RAISE EXCEPTION 'Publication supabase_realtime does not exist.';
    END IF;

    FOREACH v_table IN ARRAY ARRAY['messages', 'conversations', 'inquiries']
    LOOP
        IF NOT EXISTS (
            SELECT 1
            FROM pg_publication_tables
            WHERE pubname = 'supabase_realtime'
              AND schemaname = 'public'
              AND tablename = v_table
        ) THEN
            EXECUTE pg_catalog.format(
                'ALTER PUBLICATION supabase_realtime ADD TABLE public.%I',
                v_table
            );
        END IF;
    END LOOP;
END
$$;

COMMIT;
