import type { Metadata } from "next";
import { Suspense } from "react";
import { SeekerPortalHeader } from "@/components/dashboard/SeekerPortalHeader";
import { applyUnreadSnapshot } from "@/lib/inquiries/inbox-filters";
import { InquiryListView } from "@/components/inquiries/InquiryListView";
import { PortalLoadingShell } from "@/components/layout/PortalLoadingShell";
import { requireRole } from "@/lib/auth/session";
import {
  getSeekerInquiryListResult,
  getUnreadInboxCounts,
} from "@/lib/inquiries/data";

export const metadata: Metadata = {
  title: "My Inquiries | HostelHelp",
  description:
    "View and manage your hostel and PG inquiries and real-time owner conversations.",
};

async function SeekerInquiriesContent() {
  const user = await requireRole(["seeker"], "/dashboard/inquiries");
  const [inquiries, unreadCounts] = await Promise.all([
    getSeekerInquiryListResult(),
    getUnreadInboxCounts(),
  ]);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SeekerPortalHeader user={user} activeTab="inquiries" />
      <main className="hh-portal-main">
        <InquiryListView
          viewerRole="seeker"
          items={applyUnreadSnapshot(inquiries.items, unreadCounts.byInquiry)}
          hasError={inquiries.hasError}
          totalUnread={unreadCounts.totalUnread}
          unreadCountUnavailable={unreadCounts.hasError}
        />
      </main>
    </div>
  );
}

export default function SeekerInquiriesPage() {
  return (
    <Suspense fallback={<PortalLoadingShell variant="list" />}>
      <SeekerInquiriesContent />
    </Suspense>
  );
}
