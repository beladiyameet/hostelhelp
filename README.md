# HostelHelp

HostelHelp is a web platform for students and working professionals to discover verified hostels, PGs, and rental rooms across Gujarat, with dedicated portals for Stay Seekers, Property Owners, and Administrators.

## Technology Stack

- **Framework:** Next.js 16 (App Router, `cacheComponents: true`), React 19, TypeScript
- **Styling:** Tailwind CSS v4, shadcn/ui conventions
- **Backend:** Supabase (PostgreSQL, Row Level Security, Authentication, Storage, Realtime)
- **Email:** Supabase Auth SMTP (`supabase/config.jsonc`) + server-side Nodemailer transport (`SMTP_*`)

## Prerequisites

- Node.js 20+ and npm
- Docker Desktop and Supabase CLI (for local Supabase development)

## Environment Variables

Configure Next.js server variables in `.env.local` (gitignored; never commit secrets):

- **Supabase:**
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  - `SUPABASE_SERVICE_ROLE_KEY`
- **Application Origin:**
  - `NEXT_PUBLIC_SITE_URL` (e.g., `http://localhost:3000` locally)
  - `NEXT_PUBLIC_APP_URL` (optional fallback)
- **Transactional SMTP (`src/lib/email/config.ts`):**
  - `SMTP_HOST`
  - `SMTP_PORT`
  - `SMTP_USER`
  - `SMTP_PASS`
  - `EMAIL_FROM`
  - `EMAIL_FROM_NAME`
  - `ADMIN_EMAIL`
- **Local Upload Security Services (`src/lib/security/scan.ts`):**
  - `HOSTELHELP_CLAMD_HOST` (e.g., `127.0.0.1`)
  - `HOSTELHELP_CLAMD_PORT` (e.g., `3310`)
  - `HOSTELHELP_QPDF_PATH` (absolute path to `qpdf` executable)
  - `HOSTELHELP_UPLOAD_TEMP` (private restricted scratch directory)
- **CAPTCHA (Cloudflare Turnstile):**
  - `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (optional in dev; required for live enforcement)
  - `HOSTELHELP_CAPTCHA_REQUIRED` (`true` to enforce server-side outside production)

For local Supabase Auth SMTP, configure `supabase/.env` (gitignored) with the secret referenced by `supabase/config.jsonc` (`GMAIL_APP_PASSWORD`).

## Local Development

```bash
# Install dependencies
npm install

# Start local ClamAV daemon (must be healthy for secure uploads)
docker start hostelhelp_clamav

# Check local Supabase service readiness
npm run dev:check

# Start Next.js development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Verification Commands

```bash
# TypeScript type checking
npx tsc --noEmit

# ESLint
npm run lint

# Automated unit & integration tests (Node test runner)
npm test

# Security & diagnostics test suite (with react-server condition for server-only)
npm run test:security

# Complete regression + security test run (no duplicates)
npm run test:all

# Production build check
npm run build
```

## Database Migrations

SQL migrations live in `supabase/migrations/` and are ordered chronologically from `20261202175000_phase_3_2a_database_foundation.sql` through `20261221130000_secure_files_retention.sql` (23 applied migrations in the current local baseline). Apply pending migrations to your target Supabase environment carefully before production deployment.
