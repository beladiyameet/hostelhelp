<p align="center">
  <img src="src/app/apple-icon.png" width="72" height="72" alt="HostelHelp house icon">
</p>

<h1 align="center">HostelHelp</h1>

<p align="center"><strong>Find your stay. Focus on your future.</strong></p>

<p align="center">
  <a href="https://hostelhelp-stays.vercel.app"><img src="https://img.shields.io/badge/Showcase-Live-2b6555?style=flat-square" alt="Live educational showcase"></a>
  <img src="https://img.shields.io/badge/Node.js-24-304f6d?style=flat-square&amp;logo=nodedotjs&amp;logoColor=white" alt="Node.js 24">
  <img src="https://img.shields.io/badge/Next.js-16-20364b?style=flat-square&amp;logo=nextdotjs" alt="Next.js 16">
  <img src="https://img.shields.io/badge/React-19-304f6d?style=flat-square&amp;logo=react&amp;logoColor=white" alt="React 19">
  <img src="https://img.shields.io/badge/Supabase-PostgreSQL-2b6555?style=flat-square&amp;logo=supabase&amp;logoColor=white" alt="Supabase PostgreSQL">
</p>

<p align="center">Find hostels, PGs, and rental rooms across Gujarat.</p>

<p align="center">
  <strong><a href="https://hostelhelp-stays.vercel.app">Open the live showcase ↗</a></strong>
  · <a href="https://hostelhelp-stays.vercel.app/search">Explore stays</a>
  · <a href="https://hostelhelp-stays.vercel.app/compare">Compare stays</a>
</p>

## Overview

HostelHelp helps students and working professionals discover hostels, paying-guest accommodation, and rental rooms across Gujarat. It also gives property owners a structured way to publish accurate room and availability information, and gives administrators a review queue and an audit trail.

Students moving for college or work often have to compare incomplete listings and confirm basic details through separate chats. HostelHelp puts room inventory, eligibility, and direct inquiries alongside the listing. Operators can update availability at the source, and moderators can review a submission before it becomes discoverable.

- **Compare with context.** Narrow the search by location, budget, accommodation type, and amenities, then compare shortlisted stays.
- **Keep decisions traceable.** Move from draft to review to discovery through explicit listing states and separate role permissions.
- **Keep sensitive material private.** Use dedicated evidence access for authorized reviewers and a separate public photo path.

> The live site is an educational showcase. Listings marked as demos represent fictional accommodation. An approval records a decision in HostelHelp’s moderation workflow and carries no claim of an in-person inspection.

## Contents

[Overview](#overview) · [Features by role](#features-by-role) · [Property workflow](#property-workflow) · [Architecture and stack](#architecture-and-stack) · [Security controls](#security-controls) · [Preview](#preview) · [Local development](#local-development) · [Route directory](#route-directory) · [Testing](#testing) · [Deployment](#deployment) · [Project structure](#project-structure) · [Roadmap](#roadmap) · [Developer](#developer)

## Features by role

### Seeker

- **Discover and compare.** Use the grid and map, filter by city, accommodation, budget and amenities, or compare selected listings side by side.
- **Plan a shortlist.** Save properties and searches. Set supported price and availability alerts from the seeker area.
- **Contact hosts.** Start inquiries on eligible listings, continue private conversations, request visits, and leave eligible post-visit reviews. Manage support requests and notifications in the dashboard.

### Owner

- **Build a listing.** Create a draft, manage property details and a map pin, add photos and amenities, and maintain room options and bed counts.
- **Submit and maintain.** Send an eligible draft for review, track its verification state, and manage listing availability in the owner portal.
- **Run day-to-day operations.** Reply to inquiries with reusable templates, respond to visit requests and reviews, and inspect listing performance.

### Administrator

- **Review and moderate.** Review property details and private supporting evidence, record moderation decisions, and handle reports and reviews.
- **Maintain platform data.** Manage accounts, access status, and the city, college, and amenity catalogs. Respond to support tickets.
- **Review security activity.** Filter security events and export authorized audit data from the Security Center.

## Property workflow

1. An owner adds the host brand, property details, at least one photo, and an active room with available beds. The owner can include private supporting evidence.
2. The owner submits the draft. An administrator reviews the listing and records an approval, rejection, request for changes, or suspension as applicable.
3. Public discovery applies listing eligibility checks, including approval, availability, archive state, and room inventory. The public photo route applies anonymous access rules to registered images.
4. A seeker can start an inquiry from an eligible listing. The seeker and owner can continue the conversation, and use the separate visit workflow to arrange a visit.

```mermaid
flowchart LR
    Owner["Owner draft"] --> Submit["Submit for review"]
    Submit --> Review["Admin verification"]
    Review -->|Approved and eligible| Search["Public search and property detail"]
    Review -->|Changes requested or rejected| Owner
    Search --> Inquiry["Seeker inquiry"]
    Inquiry --> Conversation["Private owner and seeker conversation"]
```

## Architecture and stack

```mermaid
flowchart LR
    Browser["Browser: public site and role portals"] --> App["Next.js App Router on Vercel"]
    Browser --> Realtime["Supabase Realtime"]
    App --> Auth["Supabase Auth and TOTP MFA"]
    App --> Database["PostgreSQL and PostGIS"]
    App --> Storage["Supabase private property and evidence buckets"]
    App --> Maps["Geoapify map tiles and geocoding"]
    App --> Mail["Nodemailer with Gmail SMTP"]
    Auth --> AuthMail["Supabase Auth SMTP"]
    Auth --> Captcha["Cloudflare Turnstile"]
```

| Layer | Stack | Responsibility |
| --- | --- | --- |
| Application | Node.js 24, Next.js 16 App Router, React 19, TypeScript | Public discovery, role portals, route handlers, and server actions |
| Interface | Tailwind CSS 4, Lucide, Urban Calm design tokens | Responsive dashboard, search, and moderation views |
| Data and identity | Supabase PostgreSQL 17, PostGIS, Auth, Storage, and Realtime | Data access, sessions, geographic queries, private files, and conversation updates |
| Maps | Leaflet, React Leaflet, and Geoapify | Interactive tiles and server-side geocoding |
| File handling | Sharp and PDF.js, with ClamAV and qpdf in strict mode | Image validation and re-encoding, educational PDF page conversion, and strict scanning |
| Email | Supabase Auth SMTP, Nodemailer, and Gmail SMTP | Authentication mail and application events, with an application dispatch ledger |

## Security controls

| Surface | Implemented controls and status |
| --- | --- |
| **Identity** | Server-side role and account-status checks, Turnstile on configured Auth flows, TOTP MFA, and safe redirect handling. Registration and recovery use a 15-character minimum and reject over-limit UTF-8 input before bcrypt. |
| **Data and moderation** | RLS and scoped grants, access checks at protected entry points, serialized moderation operations, and restricted audit and export access. |
| **Storage** | Private property-photo and evidence buckets with restricted writes. Public photo delivery checks listing and image eligibility. Owner and admin evidence links are short-lived and authorized. |
| **Uploads** | Explicit server-side mode selection, ownership and rate-limit checks, bounded image decoding and re-encoding, and fail-closed configuration. The upload cutoff is 4 MiB per request on Vercel and in educational mode. |
| **Email** | Recipient-scoped sending and optional inline cover images from registered property photos. Private covers are restricted to eligible recipients. The message still sends without a cover when the image is unavailable. Verification evidence stays in private Storage. |
| **Browser** | Security headers and a nonce-based Content Security Policy in report-only mode. Enforced CSP still requires acceptance testing. |

## Preview

<p align="center">
  <img src="docs/screenshots/transactional-email-demo.png" width="620" alt="Synthetic HostelHelp property submission email preview with status, sample photo, and review link">
</p>

The screenshot is an existing local preview of a fictional listing. It shows the submission status and email design using synthetic data.

## Local development

### Prerequisites

- Node.js **24.x**, npm, and a Docker-compatible container runtime for Supabase.
- The repository includes the Supabase CLI. The local API uses port **55321** and the app uses port **3000**.
- Strict uploads require working ClamAV, qpdf, and a writable scratch directory. Start with uploads disabled until the chosen mode is configured.
- Use local keys and isolated test data. The checked-in local Auth configuration enables Turnstile and custom SMTP. Supply local test configuration for `TURNSTILE_SECRET_KEY` and `GMAIL_APP_PASSWORD` as applicable, or use a disposable local config with external SMTP disabled and capture mail locally. See the [Supabase CLI guide](https://supabase.com/docs/guides/local-development).

```bash
git clone https://github.com/beladiyameet/hostelhelp.git
cd hostelhelp
npm ci
npx supabase start
npx supabase status
```

Copy the **local** API URL and credentials into an ignored `.env.local`. The angle-bracket values below are placeholders. Keep server credentials and the recovery signing key private.

```dotenv
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:55321
NEXT_PUBLIC_SUPABASE_ANON_KEY=<local-publishable-or-anon-key>
SUPABASE_SERVICE_ROLE_KEY=<local-server-secret-or-service-role-key>
RECOVERY_SIGNING_KEY=<unique-stable-server-only-secret-at-least-32-characters>
HOSTELHELP_SECURE_UPLOADS_ENABLED=false
GEOAPIFY_PLACES_ENABLED=false
```

```bash
npm run dev:check
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The readiness check targets the local API and checks Auth, Storage, catalog reads, and the search RPC. On a fresh database, the checked-in seed contains reference cities, colleges, and amenities. For a local administrator, follow the [admin provisioning guide](docs/admin-bootstrap.md).

| Optional integration | Variable names |
| --- | --- |
| **Turnstile** | `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `HOSTELHELP_CAPTCHA_REQUIRED`. Supply `TURNSTILE_SECRET_KEY` separately to Supabase Auth. |
| **Application SMTP** | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`, `EMAIL_FROM_NAME`, `ADMIN_EMAIL`. Leave application SMTP unconfigured during ordinary development to skip outgoing mail. |
| **Geoapify** | `NEXT_PUBLIC_GEOAPIFY_TILE_KEY`, `GEOAPIFY_GEOCODING_KEY`, `GEOAPIFY_PLACES_ENABLED`. Leave external Places and Routing disabled for the showcase. |
| **Uploads** | `HOSTELHELP_SECURE_UPLOADS_ENABLED` and `HOSTELHELP_UPLOAD_MODE`. Strict mode also uses `HOSTELHELP_CLAMD_HOST`, `HOSTELHELP_CLAMD_PORT`, `HOSTELHELP_QPDF_PATH`, and `HOSTELHELP_UPLOAD_TEMP`. |
| **Origin and support** | Use `NEXT_PUBLIC_SITE_URL` as the canonical origin. `NEXT_PUBLIC_APP_URL` is a legacy fallback and can stay unset. `SUPPORT_EMAIL` is optional. |

See the [deployment checklist](docs/vercel-deployment-checklist.md) for production variables, modern Supabase keys under the existing variable names, upload rollback, and hosted acceptance steps.

## Route directory

| Area | Example routes |
| --- | --- |
| Public | [Home](https://hostelhelp-stays.vercel.app), [Explore Stays](https://hostelhelp-stays.vercel.app/search), [Compare](https://hostelhelp-stays.vercel.app/compare), and `/properties/[id]` |
| Account | `/login`, `/register`, `/forgot-password`, `/reset-password`, `/account/security` |
| Seeker | `/dashboard`, `/dashboard/favourites`, `/dashboard/inquiries`, `/dashboard/visits` |
| Owner | `/owner`, `/owner/properties`, `/owner/inquiries`, `/owner/analytics` |
| Admin | `/admin`, `/admin/users`, `/admin/verifications`, `/admin/catalogs`, `/admin/security` |

## Testing

| Command | Scope |
| --- | --- |
| `npx tsc --noEmit` | TypeScript checks |
| `npm run lint` | ESLint |
| `npm test` | Core authentication, moderation, inquiries, accounts, and support tests |
| `npm run test:security` | Security events, upload processing primitives, diagnostics, and logout |
| `npm run test:upload` | Upload modes, authorization, limits, and evidence cleanup |
| `npm run test:email` | Email dispatch contract, private cover handling, and Auth template links |
| `npm run test:all` | Combined configured Node.js regression suites |
| `npm run build` | Next.js production build |

`npm run test:all` runs the configured regression suites. The [test scripts](package.json) also expose focused maps, comparison, visits, reviews, analytics, and SEO commands. SQL checks in [supabase/tests](supabase/tests) are separate and belong on a disposable local stack.

There are **35 checked-in migrations**, from `20261202175000` through `20270101110000`, in [supabase/migrations](supabase/migrations). Keep their ordering intact. See the [database design](docs/database-design.md), [ER diagram](docs/database-erd.md), and [seed catalog](supabase/seed.sql).

## Deployment

The educational showcase runs on Vercel Hobby and Supabase Free. Git integration deploys the application from the approved branch. Hosted migrations, Auth templates, and third-party credentials follow a separate operator-controlled rollout. The [deployment checklist](docs/vercel-deployment-checklist.md) documents the controls and acceptance steps.

### Educational and industrial security

| Area | Educational showcase | Industrial deployment path |
| --- | --- | --- |
| **Hosting** | Vercel Hobby, Supabase Free, Gmail SMTP, Cloudflare Turnstile, and Geoapify. | Select hosting and database capacity based on production load, scanner requirements, backup and operational needs. |
| **Image processing** | Sharp checks and normalizes image uploads. ClamAV is skipped in explicitly enabled educational mode. | Use strict mode on a compatible host with ClamAV and Sharp. Scanner failures block publication. |
| **Verification evidence** | PDFs of up to five pages are converted in the browser. Validated page images are uploaded to private Storage. Image copies lose PDF digital signatures. | Use strict PDF uploads with mandatory ClamAV and qpdf checks. Confirm retention, reviewer access, and handling of historical educational uploads before launch. |
| **Data** | Use fictional listings, approved demo assets, and redacted or fictional supporting documents. | Establish an operational review process and privacy, retention, and incident-response procedures before collecting real evidence. |

**Hosted evidence:** The stable Step 50 commit was deployed through Vercel’s Git integration, and the hosted Supabase migration ledger was previously verified at 35/35. The educational upload path, transactional templates, and authorization fallbacks have local test coverage. Hosted end-to-end upload and email acceptance remain separate checks. The refreshed Supabase Auth templates and sender avatar require manual application.

## Project structure

| Path | Purpose |
| --- | --- |
| [`src/app/`](src/app) | Next.js routes, route handlers, pages, and server actions |
| [`src/components/`](src/components) | Shared UI and feature components |
| [`src/lib/`](src/lib) | Authentication, domain logic, Storage helpers, and integrations |
| [`supabase/`](supabase) | Configuration, ordered migrations, reference seed, and Auth templates |
| [`tests/`](tests) | Node.js regression tests |
| [`docs/`](docs) | Architecture, operational guides, and audit records |

## Roadmap

- Visits and conversations support discovery and coordination. Rent, deposits, bookings, and payments are outside the application.
- Keep Geoapify Places and Routing disabled in the educational release.
- Complete hosted acceptance for secure image delivery, authentication email links, inbox delivery, and the refreshed email branding. Verify browser behavior before moving CSP from report-only to enforcement.
- Before broader use, validate the strict scanner workflow on its intended host, establish documented retention and cleanup procedures, and obtain appropriate privacy and legal review.

## Developer

Developed by [Meet Beladiya](https://github.com/beladiyameet) as an educational full-stack and cybersecurity showcase.
