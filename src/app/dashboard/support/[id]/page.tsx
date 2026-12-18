import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { SeekerPortalHeader } from "@/components/dashboard/SeekerPortalHeader";
import { PortalLoadingShell } from "@/components/layout/PortalLoadingShell";
import { SupportThreadView } from "@/components/support/SupportThreadView";
import { requireRole } from "@/lib/auth/session";
import { getMySupportTicketDetail } from "@/lib/support/data";
import { isValidSupportUuid } from "@/lib/support/validation";

export const metadata: Metadata = {
  title: "Support Ticket | HostelHelp",
  description: "View HostelHelp Support replies and continue your conversation.",
};

async function SeekerSupportDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireRole(["seeker"], `/dashboard/support/${id}`);

  if (!isValidSupportUuid(id)) {
    notFound();
  }

  const ticket = await getMySupportTicketDetail(id);
  if (!ticket) {
    notFound();
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SeekerPortalHeader user={user} activeTab="support" />
      <main className="hh-portal-main-narrow">
        <SupportThreadView ticket={ticket} backHref="/dashboard/support" />
      </main>
    </div>
  );
}

export default function SeekerSupportDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<PortalLoadingShell variant="detail" />}>
      <SeekerSupportDetailContent params={params} />
    </Suspense>
  );
}
