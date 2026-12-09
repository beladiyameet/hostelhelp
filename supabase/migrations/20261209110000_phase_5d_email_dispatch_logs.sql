BEGIN;

-- Phase 5D: Transactional email idempotency & delivery status ledger.
-- Additive server-only table (zero anon/authenticated grants) used via
-- createAdminClient() so repeated callbacks/requests never double-send emails
-- and SMTP failures are recorded safely without rolling back primary actions.

CREATE TABLE IF NOT EXISTS public.email_dispatch_logs (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    idempotency_key text NOT NULL,
    event_type text NOT NULL,
    recipient_email text NOT NULL,
    status text NOT NULL DEFAULT 'pending',
    error_message text NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    sent_at timestamptz NULL,
    CONSTRAINT pk_email_dispatch_logs PRIMARY KEY (id),
    CONSTRAINT uq_email_dispatch_logs_key UNIQUE (idempotency_key),
    CONSTRAINT chk_email_dispatch_logs_status CHECK (status IN ('pending', 'sent', 'failed'))
);

REVOKE ALL ON TABLE public.email_dispatch_logs FROM PUBLIC;
REVOKE ALL ON TABLE public.email_dispatch_logs FROM anon;
REVOKE ALL ON TABLE public.email_dispatch_logs FROM authenticated;
GRANT ALL ON TABLE public.email_dispatch_logs TO service_role;

ALTER TABLE public.email_dispatch_logs ENABLE ROW LEVEL SECURITY;

COMMIT;
