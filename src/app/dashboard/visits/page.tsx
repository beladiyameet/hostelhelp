import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { SeekerPortalHeader } from "@/components/dashboard/SeekerPortalHeader";
import { PortalLoadingShell } from "@/components/layout/PortalLoadingShell";
import { PortalPageHeader } from "@/components/layout/PortalPageHeader";
import { Button } from "@/components/ui/button";
import { VisitsDashboardView } from "@/components/visits/VisitsDashboardView";
import { requireRole } from "@/lib/auth/session";
import { getMyPropertyVisits } from "@/lib/visits/data";

async function SeekerVisitsContent() {
  const user = await requireRole(["seeker"], "/dashboard/visits");
  const visits = await getMyPropertyVisits();

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SeekerPortalHeader user={user} activeTab="visits" />
      <main className="hh-portal-main">
        <PortalPageHeader
          eyebrow="Scheduled Tours"
          title="My Visits"
          description="Track requested, confirmed, and proposed 30-minute property visits (times shown in IST)."
          actions={
            <Button asChild variant="outline">
              <Link href="/dashboard">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Back to Dashboard</span>
              </Link>
            </Button>
          }
        />
        <Button asChild variant="outline" size="sm">
          <Link href="/dashboard/reviews">Review a past visit</Link>
        </Button>
        <VisitsDashboardView
          role="seeker"
          currentUserId={user.id}
          status={visits.status}
          initialItems={visits.items}
        />
      </main>
    </div>
  );
}

export default function SeekerVisitsPage() {
  return (
    <Suspense fallback={<PortalLoadingShell variant="list" />}>
      <SeekerVisitsContent />
    </Suspense>
  );
}
