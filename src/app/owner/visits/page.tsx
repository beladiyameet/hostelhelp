import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PortalLoadingShell } from "@/components/layout/PortalLoadingShell";
import { PortalPageHeader } from "@/components/layout/PortalPageHeader";
import { OwnerPortalHeader } from "@/components/owner/OwnerPortalHeader";
import { Button } from "@/components/ui/button";
import { VisitsDashboardView } from "@/components/visits/VisitsDashboardView";
import { requireRole } from "@/lib/auth/session";
import { getMyPropertyVisits } from "@/lib/visits/data";

async function OwnerVisitsContent() {
  const user = await requireRole(["owner"], "/owner/visits");
  const visits = await getMyPropertyVisits();

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <OwnerPortalHeader user={user} activeTab="visits" />
      <main className="hh-portal-main">
        <PortalPageHeader
          eyebrow="Tour Management"
          title="Visits"
          description="Confirm requests, propose alternative slots, and manage upcoming property visits (times shown in IST)."
          actions={
            <Button asChild variant="outline">
              <Link href="/owner">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Back to Dashboard</span>
              </Link>
            </Button>
          }
        />
        <VisitsDashboardView
          role="owner"
          currentUserId={user.id}
          status={visits.status}
          initialItems={visits.items}
        />
      </main>
    </div>
  );
}

export default function OwnerVisitsPage() {
  return (
    <Suspense fallback={<PortalLoadingShell variant="list" />}>
      <OwnerVisitsContent />
    </Suspense>
  );
}
