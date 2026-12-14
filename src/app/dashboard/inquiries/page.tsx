import type { Metadata } from "next";
import { Suspense } from "react";
import { SeekerPortalHeader } from "@/components/dashboard/SeekerPortalHeader";
import { InquiryListView } from "@/components/inquiries/InquiryListView";
import { requireRole } from "@/lib/auth/session";
import {
  getSeekerInquiries,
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
    getSeekerInquiries(),
    getUnreadInboxCounts(),
  ]);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SeekerPortalHeader user={user} activeTab="inquiries" />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <InquiryListView
          viewerRole="seeker"
          items={inquiries}
          totalUnread={unreadCounts.totalUnread}
        />
      </main>
    </div>
  );
}

export default function SeekerInquiriesPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
          <div className="h-10 w-64 animate-pulse rounded-xl bg-muted" />
          <div className="h-28 animate-pulse rounded-2xl border border-border bg-card" />
          <div className="h-28 animate-pulse rounded-2xl border border-border bg-card" />
        </div>
      }
    >
      <SeekerInquiriesContent />
    </Suspense>
  );
}
