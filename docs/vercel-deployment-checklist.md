# HostelHelp educational deployment checklist

Target Vercel Hobby, Supabase Free, Gmail SMTP, Cloudflare Turnstile and Geoapify. Use a fresh hosted project and test accounts for the educational showcase. The steps below are for the separate hosted configuration pass.

## Vercel project

- Select Next.js, Node.js **24.x**, and the approved GitHub branch. The repository pins Node 24 and the existing verification workflow is manual.
- Before connecting or enabling automatic production deploys, prepare the hosted database, authentication, and variables below. Keep preview environments isolated from production data and redirect allowlists.
- Set **`HOSTELHELP_SECURE_UPLOADS_ENABLED=false`** in each showcase environment. Leave the flag unset for any environment that has not completed scanner verification. Both settings return HTTP 503 before the app reads the file or reserves capacity.
- Keep the existing report-only CSP until authenticated browser acceptance. Do not enable Geoapify Places or Routing for the showcase.

| Vercel variable | Value or purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Fresh hosted Supabase project URL. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Browser-facing Supabase publishable key for that project (`sb_publishable_` prefix). |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase secret key (`sb_secret_` prefix), restricted to server-side operations such as private Storage and email dispatch tracking. |
| `NEXT_PUBLIC_SITE_URL` | Canonical production HTTPS origin, with no path. Set explicitly for email, redirects and canonical links. |
| `NEXT_PUBLIC_APP_URL` | Optional legacy site URL fallback. Leave unset or set to the same canonical origin. |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Production public widget key for the deployed hostname. |
| `HOSTELHELP_CAPTCHA_REQUIRED` | `true`; production also fails closed in the absence of a valid CAPTCHA configuration. |
| `NEXT_PUBLIC_GEOAPIFY_TILE_KEY` | Public tile key restricted to the showcase origin. |
| `GEOAPIFY_GEOCODING_KEY` | Private server geocoding key for permitted address lookup. |
| `GEOAPIFY_PLACES_ENABLED` | `false`. Leave `GEOAPIFY_API_KEY` for optional Places/Routing unset. |
| `SMTP_HOST`, `SMTP_PORT` | `smtp.gmail.com`, `587` (STARTTLS). |
| `SMTP_USER`, `SMTP_PASS` | Gmail sender account and Google App Password in the server environment. |
| `EMAIL_FROM`, `EMAIL_FROM_NAME` | Authorized Gmail sender address and name. Use HostelHelp and the official support mailbox. |
| `ADMIN_EMAIL` | Authorized inbox for property submission and support escalation email. |
| `SUPPORT_EMAIL` | Optional override for the suspended-account support page. Use the official support mailbox. |
| `RECOVERY_SIGNING_KEY` | Recommended independent private key for reset proof signing, at least 32 characters. Keep stable across instances. Existing fallback derives it from the service credential. |
| `HOSTELHELP_INSTAGRAM_URL`, `HOSTELHELP_LINKEDIN_URL`, `HOSTELHELP_FACEBOOK_URL`, `HOSTELHELP_YOUTUBE_URL` | Optional official URLs. Leave unconfigured links unset. |

Vercel supplies `VERCEL_URL` automatically. Production links should still use the explicit canonical origin. `TURNSTILE_SECRET_KEY` belongs in Supabase Auth CAPTCHA configuration for the hosted service. It is referenced by local Supabase configuration and does not belong in the Vercel browser environment. Any Gmail App Password used by hosted Supabase is also entered privately in Supabase's custom SMTP settings. Local Supabase's `GMAIL_APP_PASSWORD` name does not replace `SMTP_PASS` in Vercel.

Keep the existing environment variable names when replacing legacy keys. Set the publishable key in `NEXT_PUBLIC_SUPABASE_ANON_KEY` and the secret key in `SUPABASE_SERVICE_ROLE_KEY`. Keep the secret key out of client bundles, logs and source control. Configure a stable, independent `RECOVERY_SIGNING_KEY` before switching the server key so subsequent credential rotation can leave recovery signing intact. If recovery previously used the service-key fallback, setting the dedicated key invalidates outstanding proofs signed with that fallback. After redeployment, verify anonymous access, authenticated sessions, private image delivery, recovery and the email dispatch ledger before retiring legacy keys. [Supabase key migration guide](https://supabase.com/docs/guides/getting-started/migrating-to-new-api-keys)

## Supabase database and authentication

1. Verify the hosted project identifier and empty migration ledger. Review a CLI migration dry run and apply the **35 checked-in migrations** in timestamp order, from `20261202175000` through `20270101110000`. Confirm all 35 versions, PostGIS, application grants, and RLS. Verify that application roles lack the unnecessary maintenance and structural privileges revoked by Migration 35. Avoid copying development rows or local configuration credentials.
2. Verify buckets created by the migration history and their restrictions. `property-images` is private, 5 MiB, JPEG/PNG/WebP. `verification-evidence` is private, 10 MiB, JPEG/PNG/PDF. `avatars` retains the existing public-read policy and 2 MiB JPEG/PNG/WebP limit. Keep restricted browser writes to all three buckets and existing signed image delivery.
3. Set Auth Site URL to the canonical HTTPS origin. Allow the production `/auth/callback` and `/reset-password` paths and verify callback query parameters, intended role redirects and recovery state. Avoid broad wildcard redirect rules.
4. Enable email confirmations and configure hosted custom SMTP on `smtp.gmail.com:587`. Use the authorized sender account and Google App Password. Install the checked-in [confirmation](../supabase/templates/confirmation.html) and [recovery](../supabase/templates/recovery.html) templates, which build token-hash links from the Auth Site URL. Preserve auth rate limits and enable TOTP enrollment and verification.
5. Configure production Turnstile in Supabase Auth with its private secret and deployed hostname. Check registration, resend, login and recovery from the canonical origin. Retain least-privilege role guards and private storage access.

6. Set the hosted Auth minimum password length to 15 alongside this release. Registration and recovery count Unicode code points and reject passwords longer than 72 UTF-8 bytes to stay within bcrypt’s input limit. Verify supported password boundaries and that existing users can still sign in with their current passwords.

## Email acceptance

Supabase Auth handles confirmation, resend and recovery independently of the app's Nodemailer transport. Validate each with a disposable account and an approved inbox. Confirm timely delivery, sender, link destination, role redirect, expired or reused link handling, and successful recovery. Exercise rate limits safely.

Verify actual inbox delivery and dispatch ledger outcomes for all eight application producers:

| Producer | Hosted scenario |
| --- | --- |
| `sendVerifiedWelcomeEmail` | First successful seeker or owner confirmation. |
| `sendInquiryCreatedEmails` | One synthetic inquiry, covering the seeker confirmation and owner alert. |
| `sendConversationMessageEmail` | One message to the authorized counterparty. |
| `sendPropertySubmittedEmails` | Synthetic listing submission to the owner and configured admin. |
| `sendPropertyVerificationOutcomeEmail` | Admin decision to the owner, including applicable approval, rejection or suspension. |
| `sendPropertyLifecycleStatusEmail` | Applicable listing lifecycle change to the owner. |
| `sendSupportTicketSubmittedAdminEmail` | Support submission to the configured admin. |
| `sendSupportAdminReplyEmail` | Admin reply to the signed-in ticket sender. |

Confirm optional in-app price, availability, visit reminder and review-update preferences still work. The existing Gmail producers are transactional and are separate from those toggles. Confirm duplicate events are suppressed by `email_dispatch_logs`, primary actions survive delivery failures, and logs contain only sanitized errors. Failed or pending ledger rows do not retry automatically. Verify Vercel and Supabase can both authenticate to Gmail and deliver to an inbox. If either host's outbound attempt is rejected by Gmail, keep it as a release blocker and request approval before considering a transport change.

## Synthetic listings and hosted smoke tests

- Create fresh synthetic seeker, owner and administrator accounts with approved inboxes. Seed fictional listings and rooms, use properly licensed or project-owned demonstration photographs, and label the records as demo data. Use non-sensitive locations and omit private evidence files. Transfer no development accounts, visits, messages, backups, documents or secrets.
- With uploads disabled on Vercel, prepare demonstration assets through the existing secure workflow on a compatible isolated local setup. For the later hosted seed, an authorized operator can transfer only the checked, scan-approved asset bytes into the hosted private bucket under that synthetic owner's listing path, match asset checksums, register metadata and use the normal verification workflow. Do not loosen buckets, change RLS, reuse dev identities or manually mark unverified real content as approved.
- Verify owner photo and evidence notices and HTTP 503 from the disabled endpoint, existing image delivery, public listing visibility, map tiles and geocoding limits, search, notifications, Realtime, MFA, role access and signed-out handling. Verify the CSP report-only behavior during the later browser pass.

## Opt in on compatible local development

Set `HOSTELHELP_SECURE_UPLOADS_ENABLED=true` explicitly in the local server environment and restart the local Next.js process only after checking ClamAV connectivity via `HOSTELHELP_CLAMD_HOST` and `HOSTELHELP_CLAMD_PORT`, the `HOSTELHELP_QPDF_PATH` binary and `HOSTELHELP_UPLOAD_TEMP` scratch location, and installed Sharp support. Remove the flag or set it to `false` to close uploads again. The enabled route still requires every existing validation, scanner and authorization check. No unscanned upload is supported.
