# HostelHelp Admin Provisioning & Bootstrap Procedure

## Security Policy

- **No public Admin signup:** `public.handle_new_user()` strictly restricts public registration to `'seeker'` or `'owner'` roles (`SQLSTATE 42501` otherwise). No `/admin` registration route exists.
- **No seeded credentials:** Never place Admin emails, passwords, or service-role keys in `supabase/seed.sql` or repository files.
- **Self-promotion / self-demotion blocked:** Normal authenticated users and Admins cannot alter `profiles.role` through application routes or PostgREST column grants.

---

## Local Development Bootstrap (Explicit Operator Action)

To provision an Admin account in your **local** Supabase environment:

1. Register a test user normally through `/register` (for example, as a Seeker).
2. Confirm your `.env.local` points to local Supabase (`127.0.0.1` or `localhost`).
3. Run the local-only bootstrap script explicitly naming that registered user's email:

```bash
node --env-file=.env.local supabase/scripts/bootstrap-local-admin.mjs --email your-admin-test@example.com
```

4. If that user is currently signed in, sign out and sign back in via `/login` so session/portal redirects route cleanly to `/admin`.

Note: The script verifies that `NEXT_PUBLIC_SUPABASE_URL` points exclusively to `127.0.0.1` or `localhost` and refuses to run against remote hosts.

---

## Production Admin Provisioning

In staging or production environments:

- Initial and subsequent Admin accounts **must be provisioned manually by an authorized operator** through controlled administrative database / Supabase dashboard access (with audit logging and MFA):
  1. Have the authorized administrator complete standard Auth registration and email verification.
  2. Promote only that verified `auth.users` UUID in `public.profiles` (`role = 'admin'`, `user_type = NULL`, `is_verified_owner = false`, `is_active = true`) and clear `public.public_profiles.host_display_name = NULL, user_type = NULL, is_verified_owner = false`.
- Never expose an Admin bootstrap endpoint or route in Next.js.
