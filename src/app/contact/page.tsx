import type { Metadata } from "next";
import Link from "next/link";
import { Building2, Flag, Info, MessageSquare, Search } from "lucide-react";
import { InfoPageShell } from "@/components/layout/InfoPageShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Contact & Support | HostelHelp",
  description:
    "Guidance on verified in-app support, listing reporting, and Seeker–Owner communication channels on HostelHelp.",
};

export default function ContactPage() {
  return (
    <InfoPageShell
      badge="Support & Contact Guidance"
      title="Contact HostelHelp"
      subtitle="Use our built-in platform workflows below to message property owners, report inaccurate listings, or manage verification submissions."
    >
      <div
        role="note"
        className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/75 p-4 text-sm text-amber-950"
      >
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
        <p className="leading-relaxed">
          Dedicated external email, phone, and live helpline support channels
          are not published in this release. All currently verified support and
          moderation workflows operate through your signed-in HostelHelp portal.
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Card>
          <CardContent className="space-y-3 p-6">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-primary">
              <Flag className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="text-lg font-bold text-foreground">
              Report an Inaccurate or Unsafe Listing
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Signed-in Stay Seekers can flag misleading pricing, unavailable
              beds, inappropriate content, or safety concerns directly from any
              property detail page using the Report Listing form. Reports are
              reviewed by platform administrators.
            </p>
            <Button asChild variant="outline" size="sm">
              <Link href="/search">
                <Search className="h-4 w-4" aria-hidden="true" />
                <span>Browse Verified Listings</span>
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-3 p-6">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-primary">
              <MessageSquare className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="text-lg font-bold text-foreground">
              Questions About a Specific Stay
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              For rent clarification, room availability, or visit scheduling,
              send an inquiry directly on the property page and continue the
              conversation through your portal inbox.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline" size="sm">
                <Link href="/dashboard/inquiries">Seeker Inquiries</Link>
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link href="/owner/inquiries">Owner Inbox</Link>
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="sm:col-span-2">
          <CardContent className="flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-primary" aria-hidden="true" />
                <h2 className="text-base font-bold text-foreground">
                  Property Verification &amp; Owner Submissions
                </h2>
              </div>
              <p className="max-w-2xl text-sm text-muted-foreground">
                Property Owners can review checklist feedback, update drafts,
                upload verification documents, and resubmit listings directly in
                the Owner Portal.
              </p>
            </div>
            <Button asChild size="sm" className="shrink-0">
              <Link href="/owner">Open Owner Portal</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </InfoPageShell>
  );
}
