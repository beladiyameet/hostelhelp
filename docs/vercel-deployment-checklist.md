# HostelHelp educational deployment checklist

Target Vercel Hobby, Supabase Free, Gmail SMTP, Cloudflare Turnstile and Geoapify. Use a fresh hosted project and test accounts for the educational showcase. The steps below are for the separate hosted configuration pass.

## Vercel project

- Select Next.js, Node.js **24.x**, and the approved GitHub branch. The repository pins Node 24 and the existing verification workflow is manual.
- Before connecting or enabling automatic production deploys, prepare the hosted database, authentication, and variables below. Keep preview environments isolated from production data and redirect allowlists.
- Keep uploads disabled until the selected mode is approved. For this educational release enable both server-side settings as described under [Upload mode, hosting limits and rollback](#upload-mode-hosting-limits-and-rollback).
- Keep the existing report-only CSP until authenticated browser acceptance. Do not enable Geoapify Places or Routing for the showcase.

| Vercel variable | Value or purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Fresh hosted Supabase project URL. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Browser-facing Supabase publishable key for that project (`sb_publishable_` prefix). |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase secret key (`sb_secret_` prefix), restricted to server-side operations such as private Storage and email dispatch tracking. |
| `NEXT_PUBLIC_SITE_URL` | `https://hostelhelp-stays.vercel.app` in Production, with no path or trailing slash. Used for email, redirects and canonical links. |
| `NEXT_PUBLIC_APP_URL` | Optional legacy fallback and additional trusted origin for Auth when configured. Leave it unset for this migration, or use the same canonical origin. |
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

## Production domain transition

- Use [hostelhelp-stays.vercel.app](https://hostelhelp-stays.vercel.app) for new links. Keep `https://hostelhelp-two.vercel.app` attached to Production for existing bookmarks and rollback. Treat it as a legacy alias until any redirect is separately approved.
- Keep the canonical Production value in Vercel and the Supabase Auth Site URL aligned. Allow exactly `https://hostelhelp-stays.vercel.app/auth/callback` and `https://hostelhelp-stays.vercel.app/reset-password` for the new domain. Preserve existing authorized redirect entries during the transition.
- Keep both hostnames in Turnstile and both origin filters in Geoapify during the transition. Preserve the loopback origin for local development.
- After the next approved Production deployment, verify both domains resolve and check that the canonical sitemap, Auth email links, and `/apple-icon.png` use the new HTTPS origin. Ask users to sign in on the new origin and request a fresh link there if an older verification or recovery link fails.

## Supabase database and authentication

1. Verify the hosted project identifier and empty migration ledger. Review a CLI migration dry run and apply the **35 checked-in migrations** in timestamp order, from `20261202175000` through `20270101110000`. Confirm all 35 versions, PostGIS, application grants, and RLS. Verify that application roles lack the unnecessary maintenance and structural privileges revoked by Migration 35. Avoid copying development rows or local configuration credentials.
2. Verify buckets created by the migration history and their restrictions. `property-images` is private, 5 MiB, JPEG/PNG/WebP. `verification-evidence` is private, 10 MiB, JPEG/PNG/PDF. `avatars` retains the existing public-read policy and 2 MiB JPEG/PNG/WebP limit. Keep restricted browser writes to all three buckets and existing signed image delivery.
3. Set Auth Site URL to the canonical HTTPS origin. Allow the production `/auth/callback` and `/reset-password` paths and verify callback query parameters, intended role redirects and recovery state. Avoid broad wildcard redirect rules.
4. Enable email confirmations and configure hosted custom SMTP on `smtp.gmail.com:587`. Use the authorized sender account and Google App Password. Install the checked-in [confirmation](../supabase/templates/confirmation.html) and [recovery](../supabase/templates/recovery.html) templates, whose `{{ .SiteURL }}` supplies the callback origin, logo and footer links. Preserve their `{{ .TokenHash }}` placeholders and callback parameters. Preserve auth rate limits and enable TOTP enrollment and verification.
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

### Email branding rollout

- Deploy the application first and confirm its canonical `/apple-icon.png` and `/contact` URLs are reachable. The logo is the existing HostelHelp icon. Clients that block external images still show the brand name and all message text.
- In hosted Supabase Auth Email Templates, manually replace the Confirm signup and Reset password HTML with the checked-in `supabase/templates/confirmation.html` and `supabase/templates/recovery.html`. Keep the subjects, expiration settings, Site URL and redirect allowlist. The existing confirmation template is also used by resend. Supabase exposes an HTML template field for each message. These templates retain a copyable callback link and readable copy when images are blocked. Application emails include a separate plain-text MIME body.
- Upload the prepared 512 × 512 PNG to the support Google Account profile manually. Gmail controls the sender avatar independently of the email markup. Its appearance can depend on the recipient or mail client.
- Keep `ADMIN_EMAIL` mapped to an active administrator account to receive a private cover photo in a review alert. Other configured review inboxes still receive the email without the cover. Seeker emails use the existing public listing and image access rules. Only the selected registered cover may be attached. Keep real verification evidence out of transactional email.
- Use approved test inboxes after deployment to verify images enabled and blocked, inbox delivery, Auth links, and that the photo and CID resolve together. [Supabase Auth templates](https://supabase.com/docs/guides/auth/auth-email-templates)

## Synthetic listings and hosted smoke tests

- Create fresh synthetic seeker, owner and administrator accounts with approved inboxes. Seed fictional listings and rooms, use properly licensed or project-owned demonstration photographs, and label the records as demo data. Use non-sensitive locations and omit private evidence files. Transfer no development accounts, visits, messages, backups, documents or secrets.
- Use synthetic listing assets with the normal authenticated educational upload and moderation workflow. Do not loosen bucket policies, reuse development identities or manually mark unverified real content as approved.
- Verify owner photo uploads and PDF page evidence, HTTP 503 when uploads are disabled, existing image delivery, public listing visibility, map tiles and geocoding limits, search, notifications, Realtime, MFA, role access and signed-out handling. Verify the CSP report-only behavior during the later browser pass.

## Upload mode, hosting limits and rollback

- **Educational on Vercel Hobby.** Set server-side `HOSTELHELP_SECURE_UPLOADS_ENABLED=true` and `HOSTELHELP_UPLOAD_MODE=educational`. Eligible owners can upload photos and private supporting evidence. Sharp validates and re-encodes images. ClamAV and qpdf are skipped, so these images are never represented as malware-scanned. The storage filename carries an `educational-` prefix for identification. Existing assets and signed URLs remain usable. This deployment is for fictional or redacted demonstration material. Avoid real identity, license or financial documents.
- **Limits.** Allow 4 MiB per request on Vercel and in educational mode, subject to any lower feature limit. Photo formats are JPEG, PNG and WebP. Evidence accepts JPEG and PNG, plus a locally rendered PDF of at most 4 MiB and five pages. Each PDF page is previewed, submitted as a separate validated JPEG under the existing private evidence path, and attached only after the full document has uploaded. Page copies do not preserve the PDF signature. Educational mode rejects raw PDF requests.
- **Strict on a compatible host.** Set `HOSTELHELP_SECURE_UPLOADS_ENABLED=true` and `HOSTELHELP_UPLOAD_MODE=strict`. An unset mode with exact `true` also selects strict for legacy local compatibility. Verify ClamAV via `HOSTELHELP_CLAMD_HOST` and `HOSTELHELP_CLAMD_PORT`, qpdf via `HOSTELHELP_QPDF_PATH`, scratch storage via `HOSTELHELP_UPLOAD_TEMP`, and the native Sharp module. Keep raw and normalized malware checks, plus PDF structure checks. Scanner outages fail closed, and strict file limits outside Vercel remain 5 MiB for photos and 10 MiB for evidence.
- **Rollback.** Set `HOSTELHELP_SECURE_UPLOADS_ENABLED=false` and redeploy to block uploads. An unset master switch, malformed flag or unrecognized mode also blocks uploads. A mode does not override the master switch. Previously saved assets still display.
- **Industrial migration.** Move upload processing to scanner-compatible infrastructure, validate ClamAV, qpdf and Sharp on harmless fixtures, then switch to strict. Review the existing `educational-` assets and reprocess or retire them under approved procedures before representing them as scanned. Keep Storage policies, review prerequisites and private buckets intact. This release contains no avatar uploader, so it makes no avatar Storage changes.

### Abandoned upload maintenance

Use this procedure only after separate maintenance approval. Retain upload objects for **at least seven days** after creation or their most recent update, whichever is later. The grace period allows owners to retry a discard, finish a draft or resume a PDF upload. Investigate newer objects without deleting them.

1. **Dry run.** Confirm the project and collect a private candidate list from the Storage catalog using this read-only query. It protects every registered photo and every evidence path attached to any verification record, regardless of status. Investigate unexpected paths separately. Keep bucket names, object keys and counts in a restricted operator record, and exclude file contents and credentials.

   ```sql
   SELECT o.bucket_id, o.name, o.created_at, o.updated_at
   FROM storage.objects AS o
   WHERE o.bucket_id IN ('property-images', 'verification-evidence')
     AND o.name ~* '^[0-9a-f-]{36}/[0-9a-f-]{36}/(educational-)?[0-9a-f-]{36}\.(jpeg|png|webp|pdf)$'
     AND greatest(o.created_at, coalesce(o.updated_at, o.created_at)) < now() - interval '7 days'
     AND (
       (o.bucket_id = 'property-images' AND NOT EXISTS (
         SELECT 1 FROM public.property_images AS p WHERE p.storage_path = o.name
       ))
       OR
       (o.bucket_id = 'verification-evidence' AND NOT EXISTS (
         SELECT 1 FROM public.verification_records AS v WHERE o.name = ANY(v.evidence_storage_paths)
       ))
     )
   ORDER BY o.bucket_id, o.name;
   ```

2. **Review and recheck.** Approve exact keys and counts with the operator. Use a maintenance window that pauses uploads, photo registration and evidence submission, then allow in-flight work to finish. The upload flag alone does not pause photo registration or verification submissions. If the affected writes cannot be paused, leave the candidates for a later window. Immediately rerun the dry run and remove any key that is no longer eligible.
3. **Delete and verify.** From an authorized admin session using the existing Storage policies, delete only the approved exact keys, in small batches by bucket, through the Supabase Storage API. Keep every attached or registered object and avoid SQL deletes from `storage.objects`. Compare returned names with the approved keys. Recheck unconfirmed keys before retrying, record confirmed removals and exceptions, and verify retained attachments are still accessible. [Supabase Storage deletion guidance](https://supabase.com/docs/guides/storage/management/delete-objects)

The Security Center records successful educational uploads as `upload.accepted`, which means Storage accepted the validated file. The event contains the upload operation. It does not attest to malware scanning. Use the `educational-` object-name prefix to identify those uploads during maintenance.
