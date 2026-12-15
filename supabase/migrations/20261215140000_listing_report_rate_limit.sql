-- ============================================================================
-- HostelHelp - Listing Report Rate Limiting
-- Forward-only migration enforcing a database-level limit of 5 new listing
-- reports per signed-in account in a rolling 1-hour window inside
-- guard_reports_before_write(), while preserving existing permissions,
-- immutability protections, and active duplicate handling.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Index for per-account rolling 1-hour report lookups
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_reports_reporter_created
    ON public.reports (reporter_id, created_at DESC)
    WHERE reporter_id IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 2. Replace guard_reports_before_write with per-account lock & quota check
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_reports_before_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_is_service boolean;
    v_is_admin boolean;
    v_uid uuid;
    v_reporter_active boolean;
    v_now timestamptz;
    v_recent_count integer;
    v_fifth_newest_created_at timestamptz;
    v_retry_seconds integer;
    v_retry_minutes integer;
BEGIN
    v_is_service := public.is_service_role_or_db_admin();
    v_is_admin := public.is_admin();

    IF TG_OP = 'INSERT' THEN
        -- Only service_role/DB admin maintenance may insert synthetic reports;
        -- all authenticated callers (including admins) cannot spoof reporter_id
        -- or pre-populate moderation fields on INSERT.
        IF NOT v_is_service THEN
            v_uid := auth.uid();
            IF COALESCE(auth.role(), '') <> 'authenticated' OR v_uid IS NULL THEN
                RAISE EXCEPTION 'Authentication required to submit a report.'
                    USING ERRCODE = '42501';
            END IF;

            SELECT EXISTS (
                SELECT 1
                FROM public.profiles pr
                WHERE pr.id = v_uid
                  AND pr.role IN ('seeker', 'owner')
                  AND pr.is_active = true
                  AND pr.deleted_at IS NULL
            ) INTO v_reporter_active;

            IF NOT v_reporter_active THEN
                RAISE EXCEPTION 'Active, non-retired seeker or owner account required to submit a report.'
                    USING ERRCODE = '42501';
            END IF;

            -- Never trust client-supplied reporter identity, initial status, or moderation fields
            NEW.reporter_id := v_uid;
            NEW.status := 'open';
            NEW.reviewed_by := NULL;
            NEW.resolution_notes := NULL;

            -- Serialize concurrent report creations per signed-in account without blocking other users.
            PERFORM pg_catalog.pg_advisory_xact_lock(
                pg_catalog.hashtextextended('listing_report_create:' || v_uid::text, 0)
            );

            -- Preserve duplicate active-report handling before checking the rolling quota so
            -- double-submits on an already-reported listing always report a duplicate conflict.
            IF EXISTS (
                SELECT 1
                FROM public.reports r_dup
                WHERE r_dup.reporter_id = v_uid
                  AND r_dup.property_id = NEW.property_id
                  AND r_dup.status IN ('open', 'under_review')
            ) THEN
                RAISE EXCEPTION 'duplicate key value violates unique constraint "uq_reports_open_user_property"'
                    USING ERRCODE = '23505';
            END IF;

            -- Read wall-clock time after acquiring the per-account lock so waiting calls see committed inserts.
            v_now := pg_catalog.clock_timestamp();

            SELECT
                COUNT(*),
                (
                    SELECT r2.created_at
                    FROM public.reports r2
                    WHERE r2.reporter_id = v_uid
                      AND r2.created_at > v_now - interval '1 hour'
                    ORDER BY r2.created_at DESC, r2.id DESC
                    OFFSET 4
                    LIMIT 1
                )
            INTO v_recent_count, v_fifth_newest_created_at
            FROM public.reports r
            WHERE r.reporter_id = v_uid
              AND r.created_at > v_now - interval '1 hour';

            IF v_recent_count >= 5 THEN
                v_retry_seconds := GREATEST(
                    1,
                    COALESCE(
                        pg_catalog.ceil(
                            EXTRACT(EPOCH FROM ((v_fifth_newest_created_at + interval '1 hour') - v_now))
                        )::integer,
                        60
                    )
                );
                v_retry_minutes := GREATEST(
                    1,
                    LEAST(60, pg_catalog.ceil(v_retry_seconds / 60.0)::integer)
                );

                RAISE EXCEPTION
                    'You have reached the limit of 5 new listing reports per hour. Please try again in about %.',
                    CASE
                        WHEN v_retry_minutes = 1 THEN '1 minute'
                        ELSE v_retry_minutes::text || ' minutes'
                    END
                    USING ERRCODE = 'P0429',
                          HINT = 'listing_report_rate_limit';
            END IF;

            NEW.created_at := v_now;
        END IF;
    ELSIF TG_OP = 'UPDATE' THEN
        IF NOT v_is_service AND NOT v_is_admin THEN
            RAISE EXCEPTION 'Only authorized administrators may update or review reports.'
                USING ERRCODE = '42501';
        END IF;

        IF NOT v_is_service THEN
            IF NEW.id IS DISTINCT FROM OLD.id
               OR NEW.property_id IS DISTINCT FROM OLD.property_id
               OR NEW.reporter_id IS DISTINCT FROM OLD.reporter_id
               OR NEW.reason IS DISTINCT FROM OLD.reason
               OR NEW.details IS DISTINCT FROM OLD.details
               OR NEW.created_at IS DISTINCT FROM OLD.created_at
            THEN
                RAISE EXCEPTION 'Original report submission fields (id, property_id, reporter_id, reason, details, created_at) are immutable.'
                    USING ERRCODE = '42501';
            END IF;

            IF NEW.status IS NOT DISTINCT FROM OLD.status
               AND NEW.resolution_notes IS NOT DISTINCT FROM OLD.resolution_notes
            THEN
                IF NEW.reviewed_by IS DISTINCT FROM OLD.reviewed_by THEN
                    RAISE EXCEPTION 'Administrators cannot modify reviewed_by without a report moderation or resolution action.'
                        USING ERRCODE = '42501';
                END IF;
                RETURN NEW;
            END IF;

            IF OLD.status <> 'open' AND NEW.status = 'open' THEN
                RAISE EXCEPTION 'Moderated reports cannot revert to open status.'
                    USING ERRCODE = '42501';
            END IF;

            -- Derive reviewer identity strictly from the authenticated administrator
            NEW.reviewed_by := auth.uid();
        ELSE
            IF NEW.status IN ('under_review', 'resolved', 'dismissed')
               AND NEW.status IS DISTINCT FROM OLD.status
            THEN
                NEW.reviewed_by := COALESCE(NEW.reviewed_by, auth.uid());
            END IF;
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_reports_before_write() FROM PUBLIC;

COMMIT;
