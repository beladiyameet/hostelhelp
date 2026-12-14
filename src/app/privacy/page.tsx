import type { Metadata } from "next";
import { InfoPageShell } from "@/components/layout/InfoPageShell";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Privacy Policy | HostelHelp",
  description:
    "Initial draft overview of how HostelHelp collects, stores, and restricts access to account, listing, inquiry, and document data.",
};

const PRIVACY_SECTIONS = [
  {
    title: "1. Draft Notice",
    body: "This page is an initial informational summary of the application's actual data flows during development and pre-launch testing. It is not a formally audited legal privacy notice and should be reviewed legally before public production launch.",
  },
  {
    title: "2. Account Information",
    body: "When you register or sign in, HostelHelp stores authentication credentials through Supabase Auth along with profile details such as full name, email address, role (Stay Seeker or Property Owner), phone number (required during new account registration; optional when updating legacy profiles), host display name, and active status in PostgreSQL tables.",
  },
  {
    title: "3. Property Listing Information",
    body: "Property Owners provide property descriptions, city and locality details, room pricing, bed availability, and selected amenities. Only approved, available, non-archived property details are exposed publicly in search and listing views.",
  },
  {
    title: "4. Inquiries & Messages",
    body: "When a Stay Seeker initiates an inquiry, inquiry details (preferred move-in date, occupant count, and initial message) and conversation messages are stored in PostgreSQL and restricted by Row Level Security to the participating Seeker, Property Owner, and authorized Administrators.",
  },
  {
    title: "5. Uploaded Images & Verification Documents",
    body: "Property photographs uploaded by Owners are stored in Supabase Storage and streamed only when associated with an approved, publicly eligible listing (or while being managed by the Owner/Admin). Verification evidence files uploaded during review are stored in a private Supabase Storage bucket and accessed exclusively by the submitting Owner and Administrators using short-lived signed URLs.",
  },
  {
    title: "6. Listing Reports & Moderation Records",
    body: "Reports submitted by Stay Seekers (reason category, description, and moderation notes) are stored in PostgreSQL and visible only to the reporting Seeker (for their own reports) and platform Administrators.",
  },
  {
    title: "7. Infrastructure & Access Control",
    body: "HostelHelp relies on Supabase Authentication, PostgreSQL Row Level Security (RLS), and Supabase Storage for backend data processing and role-based access enforcement. No independent security certifications or statutory compliance guarantees are claimed in this draft notice.",
  },
] as const;

export default function PrivacyPage() {
  return (
    <InfoPageShell
      badge="Informational Draft"
      title="Privacy Policy"
      subtitle="Overview of the account, listing, messaging, and document data handled by HostelHelp. Subject to formal review prior to public launch."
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
