import type { Metadata } from "next";
import { Suspense } from "react";
import { InquiryListView } from "@/components/inquiries/InquiryListView";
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
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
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
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl space-y-4 px-4 py-12 sm:px-6 lg:px-8">
          <div className="h-10 w-64 animate-pulse rounded-xl bg-muted" />
          <div className="h-28 animate-pulse rounded-2xl border border-border bg-card" />
          <div className="h-28 animate-pulse rounded-2xl border border-border bg-card" />
        </div>
      }
    >
      <OwnerInquiriesContent />
    </Suspense>
  );
}
