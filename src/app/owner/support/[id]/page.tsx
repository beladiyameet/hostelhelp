import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { OwnerPortalHeader } from "@/components/owner/OwnerPortalHeader";
import { SupportThreadView } from "@/components/support/SupportThreadView";
import { requireRole } from "@/lib/auth/session";
import { getMySupportTicketDetail } from "@/lib/support/data";
import { isValidSupportUuid } from "@/lib/support/validation";

export const metadata: Metadata = {
  title: "Support Ticket | Owner Portal | HostelHelp",
  description: "View HostelHelp Support replies and continue your conversation.",
};

async function OwnerSupportDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireRole(["owner"], `/owner/support/${id}`);

  if (!isValidSupportUuid(id)) {
    notFound();
  }

  const ticket = await getMySupportTicketDetail(id);
  if (!ticket) {
    notFound();
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <OwnerPortalHeader user={user} activeTab="support" />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <SupportThreadView ticket={ticket} backHref="/owner/support" />
      </main>
    </div>
  );
}

export default function OwnerSupportDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background">
          <div className="h-16 border-b border-border bg-card" />
          <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
            <div className="h-10 w-44 animate-pulse rounded-xl bg-muted" />
            <div className="h-96 animate-pulse rounded-2xl border border-border bg-card" />
          </div>
        </div>
      }
    >
      <OwnerSupportDetailContent params={params} />
    </Suspense>
  );
}
