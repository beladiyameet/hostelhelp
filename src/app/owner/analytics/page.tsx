import type { Metadata } from "next";
import { Suspense } from "react";
import { PortalLoadingShell } from "@/components/layout/PortalLoadingShell";
import { OwnerAnalyticsView } from "@/components/owner/OwnerAnalyticsView";
import { OwnerPortalHeader } from "@/components/owner/OwnerPortalHeader";
import { getOwnerAnalytics } from "@/lib/analytics/data";
import { parseAnalyticsDays } from "@/lib/analytics/validation";
import { requireRole } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Property Performance | HostelHelp Owner Portal",
  description:
    "View deduplicated listing views, inquiry trends, confirmed visits, bed capacity, and completeness recommendations for your properties.",
};

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface OwnerAnalyticsPageProps {
  searchParams: Promise<{ days?: string | string[]; property?: string | string[] }>;
}

async function OwnerAnalyticsContent({ searchParams }: OwnerAnalyticsPageProps) {
  const user = await requireRole(["owner"], "/owner/analytics");
  const raw = await searchParams;
  const rawDays = Array.isArray(raw.days) ? raw.days[0] : raw.days;
  const rawProperty = Array.isArray(raw.property) ? raw.property[0] : raw.property;

  const selectedDays = parseAnalyticsDays(rawDays);
  const selectedPropertyId =
    typeof rawProperty === "string" && UUID_REGEX.test(rawProperty.trim())
      ? rawProperty.trim().toLowerCase()
      : null;

  const result = await getOwnerAnalytics(selectedDays, selectedPropertyId);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <OwnerPortalHeader user={user} activeTab="overview" />
      <main className="hh-portal-main">
        <OwnerAnalyticsView
          status={result.status}
          data={result.data}
          selectedDays={selectedDays}
          selectedPropertyId={selectedPropertyId}
        />
      </main>
    </div>
  );
}

export default function OwnerAnalyticsPage(props: OwnerAnalyticsPageProps) {
  return (
    <Suspense fallback={<PortalLoadingShell variant="overview" />}>
      <OwnerAnalyticsContent {...props} />
    </Suspense>
  );
}
