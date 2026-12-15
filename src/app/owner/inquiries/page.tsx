import type { Metadata } from "next";
import { Suspense } from "react";
import { InquiryListView } from "@/components/inquiries/InquiryListView";
import { PortalLoadingShell } from "@/components/layout/PortalLoadingShell";
import { OwnerPortalHeader } from "@/components/owner/OwnerPortalHeader";
import { requireRole } from "@/lib/auth/session";
import {
  getOwnerInquiries,
  getUnreadInboxCounts,
} from "@/lib/inquiries/data";

export const metadata: Metadata = {
  title: "Owner Inquiries Inbox | HostelHelp",
  description:
    "Review and respond to property inquiries from prospective students and working professionals.",
};

async function OwnerInquiriesContent() {
  const user = await requireRole(["owner"], "/owner/inquiries");
  const [inquiries, unreadCounts] = await Promise.all([
    getOwnerInquiries(),
    getUnreadInboxCounts(),
  ]);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <OwnerPortalHeader user={user} activeTab="inquiries" />
      <main className="hh-portal-main">
        <InquiryListView
          viewerRole="owner"
          items={inquiries}
          totalUnread={unreadCounts.totalUnread}
          pendingResponseCount={unreadCounts.pendingResponseCount}
        />
      </main>
    </div>
  );
}

export default function OwnerInquiriesPage() {
  return (
    <Suspense fallback={<PortalLoadingShell variant="list" />}>
      <OwnerInquiriesContent />
    </Suspense>
  );
}
