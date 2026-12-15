import type { Metadata } from "next";
import { Suspense } from "react";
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
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-6 lg:px-8">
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
    <Suspense
      fallback={
        <div className="min-h-screen bg-background">
          <div className="h-16 border-b border-border bg-card" />
          <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
            <div className="h-10 w-64 animate-pulse rounded-xl bg-muted" />
            <div className="h-32 animate-pulse rounded-2xl border border-border bg-card" />
            <div className="h-32 animate-pulse rounded-2xl border border-border bg-card" />
          </div>
        </div>
      }
    >
      <OwnerSupportListContent />
    </Suspense>
  );
}
