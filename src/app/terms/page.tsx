import type { Metadata } from "next";
import { InfoPageShell } from "@/components/layout/InfoPageShell";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Terms of Service | HostelHelp",
  description:
    "Initial draft Terms of Service outlining user responsibilities, owner listing accuracy, moderation, and platform limitations on HostelHelp.",
};

const TERMS_SECTIONS = [
  {
    title: "1. Draft Notice & Scope",
    body: "This document is an initial informational draft describing expected platform usage during HostelHelp development and pre-launch review. It does not constitute final legally reviewed terms and will require formal legal review prior to public commercial launch.",
  },
  {
    title: "2. Account & Platform Usage",
    body: "HostelHelp provides separate portals for Stay Seekers, Property Owners, and platform Administrators. Users must register with accurate information under the role appropriate to their use (Seeker or Property Owner). Accounts may be suspended or deactivated if misuse, impersonation, or policy violations occur.",
  },
  {
    title: "3. Stay Seeker Responsibilities",
    body: "Stay Seekers are responsible for conducting independent due diligence before entering any rental agreement, visiting accommodations in person where possible, submitting truthful inquiry details, and using the listing report mechanism only for genuine accuracy or safety concerns.",
  },
  {
    title: "4. Property Owner Responsibilities & Listing Accuracy",
    body: "Property Owners must publish truthful, up-to-date details including property address, locality, gender policy, room types, available bed counts, monthly rent, security deposit, and authentic photographs. Material updates to approved properties require re-submission for administrator review.",
  },
  {
    title: "5. Verification & Moderation",
    body: "Listings submitted for publication undergo administrator review and may be approved, returned with requested changes, rejected, or suspended. Approval reflects review of submitted listing information and uploaded evidence at the time of moderation, and listings may later be suspended or archived if reports or policy issues arise.",
  },
  {
    title: "6. Platform Limitations",
    body: "HostelHelp acts solely as an accommodation discovery and inquiry facilitation platform. HostelHelp does not own, manage, or inspect listed properties in person, does not process rent or security deposit payments, and is not a party to offline tenancy, hostel, or PG agreements made between Stay Seekers and Property Owners.",
  },
] as const;

export default function TermsPage() {
  return (
    <InfoPageShell
      badge="Informational Draft"
      title="Terms of Service"
      subtitle="Draft platform usage guidelines for Stay Seekers and Property Owners using HostelHelp. Subject to formal review prior to public launch."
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
