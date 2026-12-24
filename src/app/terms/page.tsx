import type { Metadata } from "next";
import { InfoPageShell } from "@/components/layout/InfoPageShell";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "Informational Terms of Service outlining user responsibilities, owner listing accuracy, visits, reviews, moderation, and platform limitations on HostelHelp.",
};

const TERMS_SECTIONS = [
  {
    title: "1. Draft Notice & Scope",
    body: "This document is an informational draft describing platform usage rules for HostelHelp prior to public launch. It does not constitute final legally reviewed terms and requires formal legal review before public commercial launch.",
  },
  {
    title: "2. Account & Security Responsibilities",
    body: "HostelHelp provides separate portals for Stay Seekers, Property Owners, and Administrators. Users must register with accurate information, safeguard account credentials and optional MFA authenticators, and use only the role appropriate to them. Accounts may be suspended or deactivated for misuse, impersonation, or policy violations.",
  },
  {
    title: "3. Stay Seeker Responsibilities",
    body: "Stay Seekers are responsible for independent due diligence before entering any rental agreement, visiting accommodations in person where possible, submitting truthful inquiry and visit details, and using listing/review reports only for genuine accuracy or safety concerns.",
  },
  {
    title: "4. Property Owner Responsibilities & Inventory Accuracy",
    body: "Property Owners must publish truthful, up-to-date details including property address, location consent, gender policy, room types, total and available bed counts, monthly rent, security deposit, and authentic photographs. Material updates to approved listings require re-submission for administrator review.",
  },
  {
    title: "5. Visits, Reviews & Moderation",
    body: "Scheduled visits coordinate communication between Seekers and Owners but do not create a tenancy agreement. Post-visit reviews and owner replies are subject to moderation and may be approved, rejected, or removed if they violate platform guidelines. Approval of a listing reflects review of submitted information and uploaded evidence at the time of moderation.",
  },
  {
    title: "6. Uploads & Acceptable Use",
    body: "Users must not upload malicious, misleading, or unauthorized files, attempt to bypass authentication or security controls, scrape private data, or harass other participants through inquiries, messages, or support tickets.",
  },
  {
    title: "7. Platform Limitations",
    body: "HostelHelp acts solely as an accommodation discovery, inquiry, and visit-coordination platform. HostelHelp does not own, manage, or inspect listed properties in person, does not process bookings or rent/security-deposit payments, does not guarantee real-world safety or availability, and is not a party to offline tenancy, hostel, or PG agreements.",
  },
] as const;

export default function TermsPage() {
  return (
    <InfoPageShell
      badge="Informational Draft"
      title="Terms of Service"
      subtitle="Draft platform usage guidelines for Stay Seekers and Property Owners using HostelHelp. Subject to formal legal review prior to public launch."
    >
      <div className="space-y-4">
        {TERMS_SECTIONS.map((section) => (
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
