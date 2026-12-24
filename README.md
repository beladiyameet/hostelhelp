# HostelHelp

> **Find your stay. Focus on your future.**

HostelHelp is a full-stack web platform for students and working professionals to discover verified hostels, PGs, and rental rooms across Gujarat, with dedicated role-based portals for **Stay Seekers**, **Property Owners**, and **Administrators**.

*Status: Feature-frozen local technical baseline (`34/34` migrations). Not yet publicly deployed.*

## Technology Stack

- **Framework:** Next.js 16 (App Router, Turbopack, `cacheComponents: true`, `partialPrefetching: true`), React 19, TypeScript
- **Styling:** Tailwind CSS v4, shadcn/ui conventions, Lucide icons (Urban Calm design system)
- **Backend:** Supabase (PostgreSQL + PostGIS, Row Level Security, Auth + TOTP MFA, private Storage, Realtime)
- **Maps:** Leaflet / React Leaflet + Geoapify Free tiles and server-side geocoding (`GEOAPIFY_PLACES_ENABLED` remains disabled)
- **Security Tools:** ClamAV (`clamd` TCP), `qpdf` PDF structure validation, Sharp image decoding, Cloudflare Turnstile CAPTCHA, nonce-based CSP (currently Report-Only pending browser acceptance)
- **Email:** Supabase Auth SMTP (`supabase/config.jsonc`) + server-side Nodemailer transport (`SMTP_*`)

## Key Features by Role

- **Stay Seekers (`/dashboard`):** Explore Stays (Grid/Map/Split view with college distance & radius filter), side-by-side comparison (`/compare`), favourites, account-backed saved searches, room price/availability alerts, property visit scheduling, verified post-visit reviews, real-time inquiries & quoted replies, notification preferences, and support tickets.
- **Property Owners (`/owner`):** Multi-step property submission with owner location consent, secure image & PDF verification uploads, flexible room bed inventory, visit request management, owner analytics & interactive Property Performance chart (`/owner/analytics`), quick-reply templates, review replies, and support tickets.
- **Administrators (`/admin`):** Verification queue, property & review moderation, user directory & account suspension, catalog management (cities, colleges, amenities), support ticket queue, and Security Center with event logs and CSV export (`/admin/security`).

## Prerequisites

- Node.js 20+ and npm
- Docker Desktop and Supabase CLI (local Supabase development)
- Local `hostelhelp_clamav` container and `qpdf` binary (required for fail-closed secure uploads)

## Environment Variables

Configure Next.js server variables in `.env.local` (gitignored — never commit secrets):

- **Supabase:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- **Application Origin:** `NEXT_PUBLIC_SITE_URL` (e.g., `http://localhost:3000`), `NEXT_PUBLIC_APP_URL` (optional fallback)
- **Transactional SMTP:** `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`, `EMAIL_FROM_NAME`, `ADMIN_EMAIL`, `SUPPORT_EMAIL`
- **Maps (Geoapify Free):** `NEXT_PUBLIC_GEOAPIFY_TILE_KEY`, `GEOAPIFY_GEOCODING_KEY` (keep `GEOAPIFY_PLACES_ENABLED` unset/`false`)
- **Upload Security (fail-closed):** `HOSTELHELP_CLAMD_HOST`, `HOSTELHELP_CLAMD_PORT`, `HOSTELHELP_QPDF_PATH`, `HOSTELHELP_UPLOAD_TEMP`
- **CAPTCHA (Cloudflare Turnstile):** `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `HOSTELHELP_CAPTCHA_REQUIRED`
- **Optional Social Footer Profiles (HTTPS, domain-allowlisted, leave blank until accounts exist):**
  - `HOSTELHELP_INSTAGRAM_URL` (e.g., `https://www.instagram.com/your-handle`)
  - `HOSTELHELP_LINKEDIN_URL` (e.g., `https://www.linkedin.com/company/your-page`)
  - `HOSTELHELP_FACEBOOK_URL` (e.g., `https://www.facebook.com/your-page`)
  - `HOSTELHELP_YOUTUBE_URL` (e.g., `https://www.youtube.com/@your-channel`)

In both development and production, all four social icons remain functional links. Valid official profile URLs open those official profiles; missing or invalid URLs safely fall back to each platform's trusted homepage (`https://www.instagram.com/`, `https://www.linkedin.com/`, `https://www.facebook.com/`, `https://www.youtube.com/`). When any profile remains unconfigured, the footer heading shows **Social media** with a subtle pending notice; once all four official URLs are configured, the heading automatically switches to **Follow HostelHelp** with the notice removed.

For local Supabase Auth SMTP, configure `supabase/.env` (gitignored) with `GMAIL_APP_PASSWORD` (and `TURNSTILE_SECRET_KEY` when enforcing CAPTCHA).

## Local Development

```bash
npm install
docker start hostelhelp_clamav
npm run dev:check
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Verification Commands

```bash
npx tsc --noEmit     # TypeScript type checking
npm run lint         # ESLint
npm test             # Core unit tests
npm run test:security
npm run test:maps
npm run test:compare
npm run test:decision
npm run test:visits
npm run test:reviews
npm run test:analytics
npm run test:phase47
npm run test:seo
npm run test:phase60
npm run test:all     # Full 11-suite regression run
npm run build        # Production build (stop npm run dev first)
```

## Database Migrations

SQL migrations live in `supabase/migrations/` and span **34 applied local migrations** from `20261202175000_phase_3_2a_database_foundation.sql` through `20270101100000_phase5_4_2_least_privilege_hardening.sql`.

Storage buckets:
- `avatars`: public (`2 MB`, JPEG/PNG/WebP)
- `property-images`: **private** (`5 MB`, JPEG/PNG/WebP, streamed via `/api/property-images/[id]`)
- `verification-evidence`: **private** (`10 MB`, JPEG/PNG/PDF, short-lived signed URLs for owner/admin only)

## Deployment Prerequisites & Current Limitations

- Hosted deployment is **not yet completed**. Before public launch: select a zero-budget hosting architecture for `ClamAV` + `qpdf` (serverless functions cannot run local `clamd`/Windows `qpdf.exe`), complete browser acceptance for enforcing CSP (`SEC-02`), configure production Supabase/Auth redirects/Turnstile/SMTP, and obtain legal review for Privacy Policy and Terms.
- HostelHelp does **not** process bookings, rent/deposit payments, or in-person property inspections.
- External Geoapify Places/Routing ("What's nearby") is intentionally disabled and removed from the public UI for this release.
