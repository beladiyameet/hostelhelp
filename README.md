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

For local Supabase Auth SMTP, configure `supabase/.env` (gitignored) with the secret referenced by `supabase/config.jsonc` (`GMAIL_APP_PASSWORD`).

## Local Development

```bash
# Install dependencies
npm install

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

# Run all test files including search-params tests
node --import ./tests/register-alias.mjs --test tests/*.test.ts

# Production build check
npm run build
```

## Database Migrations

SQL migrations live in `supabase/migrations/` and are ordered chronologically from `20261202175000_phase_3_2a_database_foundation.sql` through `20261215130000_support_reply_and_inquiry_rate_limits.sql` (including the Contact & Support schema `20261214120000_contact_support_queries.sql`, ticket-creation limit `20261215120000_support_ticket_rate_limit.sql`, and support-reply, message, and inquiry rate-limit guards `20261215130000_support_reply_and_inquiry_rate_limits.sql`). Apply pending migrations to your target Supabase environment carefully before production deployment.
