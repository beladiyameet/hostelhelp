import type { Metadata } from "next";
import { InfoPageShell } from "@/components/layout/InfoPageShell";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "Informational overview of how HostelHelp handles account, listing, location, visit, review, messaging, analytics, and security data.",
};

const PRIVACY_SECTIONS = [
  {
    title: "1. Draft Notice",
    body: "This page is an informational summary of HostelHelp's implemented data flows prior to public launch. It is not a formally audited legal privacy notice and requires formal legal review before public production launch.",
  },
  {
    title: "2. Account Information & Avatars",
    body: "When you register or sign in, HostelHelp stores authentication credentials and optional TOTP MFA factors through Supabase Auth, along with profile details (full name, email address, role, phone number, host display name, active status, and optional profile avatar stored in the avatars bucket) in PostgreSQL.",
  },
  {
    title: "3. Property Listings & Location Consent",
    body: "Property Owners provide descriptions, city and locality details, room pricing, bed inventory, amenities, and property coordinates with explicit consent. Only approved, verified, non-archived property details are exposed publicly; raw private coordinates and owner-only records remain restricted.",
  },
  {
    title: "4. Saved Searches, Alerts & Notification Preferences",
    body: "Stay Seekers may save discovery filters to their account and subscribe to room price-drop or availability alerts. Optional notification preference flags (price-drop alerts, room availability alerts, low-availability alerts, visit reminders, and review updates) are private to each account. Mandatory security and transactional notifications remain enabled.",
  },
  {
    title: "5. Visit Requests, Inquiries & Messaging",
    body: "Preferred move-in dates, occupant counts, visit scheduling requests, conversation threads, quoted replies, and owner quick-reply templates are stored in PostgreSQL and restricted by Row Level Security, active-session checks, and MFA assurance rules to participating users and authorized Administrators.",
  },
  {
    title: "6. Reviews, Reports & Support Tickets",
    body: "Post-visit reviews, owner replies, review reports, listing reports, and support tickets are stored in PostgreSQL with moderation states. Only approved public reviews and replies appear on listing pages; reports and support tickets remain visible only to their submitting user and Administrators.",
  },
  {
    title: "7. Uploaded Images & Verification Documents",
    body: "Uploaded files undergo MIME/magic-byte inspection, image decoding/sanitization, antivirus scanning (ClamAV), and PDF structural checks (qpdf) before storage. Both property-images and verification-evidence buckets are private: property photos are served through an authorized application endpoint, and verification documents are restricted to the submitting Owner and Administrators via short-lived signed URLs.",
  },
  {
    title: "8. View Analytics & Security Audit Events",
    body: "Public property visits record deduplicated daily view counts using a session-scoped browser token (excluding owners and administrators) without storing full browsing histories across external sites. Security audit events record sanitized authentication, upload, and moderation signals to protect accounts and support administrative review.",
  },
  {
    title: "9. Infrastructure, Retention & Support Requests",
    body: "HostelHelp relies on Supabase Auth, PostgreSQL Row Level Security, Storage, and Realtime. Retention controls and automated cleanup routines apply to temporary upload/audit artifacts where implemented; formal retention schedules and account-deletion workflows will be finalized during legal review. For privacy or account-related requests, contact hostelhelp.support@gmail.com.",
  },
] as const;

export default function PrivacyPage() {
  return (
    <InfoPageShell
      badge="Informational Draft"
      title="Privacy Policy"
      subtitle="Overview of the account, listing, location, messaging, analytics, and security data handled by HostelHelp. Subject to formal legal review prior to public launch."
    >
      <div className="space-y-4">
        {PRIVACY_SECTIONS.map((section) => (
          <Card key={section.title}>
            <CardContent className="space-y-2 p-6">
              <h2 className="text-base font-bold text-foreground">
                {section.title}
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {section.body}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
    </InfoPageShell>
  );
}
