import type { Metadata } from "next";
import { Suspense } from "react";
import { SeekerPortalHeader } from "@/components/dashboard/SeekerPortalHeader";
import { PortalLoadingShell } from "@/components/layout/PortalLoadingShell";
import { SupportTicketList } from "@/components/support/SupportTicketList";
import { requireRole } from "@/lib/auth/session";
import { getMySupportTickets } from "@/lib/support/data";

export const metadata: Metadata = {
  title: "My Support | HostelHelp",
  description:
    "View and continue your Stay Seeker support requests with HostelHelp Support.",
};

async function SeekerSupportListContent() {
  const user = await requireRole(["seeker"], "/dashboard/support");
  const { items, hasError } = await getMySupportTickets();

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SeekerPortalHeader user={user} activeTab="support" />
      <main className="hh-portal-main">
        <SupportTicketList
          items={items}
          hasError={hasError}
          basePath="/dashboard/support"
          roleLabel="Stay Seeker"
        />
      </main>
    </div>
  );
}

export default function SeekerSupportPage() {
  return (
    <Suspense fallback={<PortalLoadingShell variant="list" />}>
      <SeekerSupportListContent />
    </Suspense>
  );
}
