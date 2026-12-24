BEGIN;

-- PostgreSQL 17 hosted defaults retain MAINTAIN even with automatic API grants disabled.
REVOKE MAINTAIN ON TABLE
    public.owner_reply_templates,
    public.notification_preferences,
    public.saved_searches
FROM authenticated;

-- The security-invoker listing view only needs read access for API clients.
REVOKE MAINTAIN, TRUNCATE, REFERENCES, TRIGGER ON TABLE
    public.public_property_listings
FROM anon, authenticated;

COMMIT;
