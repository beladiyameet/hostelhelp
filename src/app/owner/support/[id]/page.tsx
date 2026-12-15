import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PortalLoadingShell } from "@/components/layout/PortalLoadingShell";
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
      <main className="hh-portal-main">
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
    <Suspense fallback={<PortalLoadingShell variant="detail" />}>
      <OwnerSupportDetailContent params={params} />
    </Suspense>
  );
}
