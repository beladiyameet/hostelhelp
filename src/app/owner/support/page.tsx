import type { Metadata } from "next";
import { Suspense } from "react";
import { PortalLoadingShell } from "@/components/layout/PortalLoadingShell";
import { OwnerPortalHeader } from "@/components/owner/OwnerPortalHeader";
import { SupportTicketList } from "@/components/support/SupportTicketList";
import { requireRole } from "@/lib/auth/session";
import { getMySupportTickets } from "@/lib/support/data";

export const metadata: Metadata = {
  title: "My Support | Owner Portal | HostelHelp",
  description:
    "View and continue your Property Owner support requests with HostelHelp Support.",
};

async function OwnerSupportListContent() {
  const user = await requireRole(["owner"], "/owner/support");
  const { items, hasError } = await getMySupportTickets();

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <OwnerPortalHeader user={user} activeTab="support" />
      <main className="hh-portal-main">
        <SupportTicketList
          items={items}
          hasError={hasError}
          basePath="/owner/support"
          roleLabel="Property Owner"
        />
      </main>
    </div>
  );
}

export default function OwnerSupportPage() {
  return (
    <Suspense fallback={<PortalLoadingShell variant="list" />}>
      <OwnerSupportListContent />
    </Suspense>
  );
}
