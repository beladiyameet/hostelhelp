import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { VerificationQueueView } from "@/components/admin/VerificationQueueView";
import { Button } from "@/components/ui/button";
import {
  ALL_VERIFICATION_DECISIONS,
  type VerificationDecision,
} from "@/lib/admin/constants";
import {
  getAdminCityOptions,
  getAdminOverviewStats,
  getAdminVerificationQueue,
} from "@/lib/admin/data";
import { getAdminSidebarBadges } from "@/lib/admin/format";
import { isValidUuid, sanitizeAdminSearchTerm } from "@/lib/admin/validation";
import { requireRole } from "@/lib/auth/session";

interface VerificationQueuePageProps {
  searchParams: Promise<{
    page?: string;
    search?: string;
    cityId?: string;
    decision?: string;
  }>;
}

function parseDecisionParam(
  raw?: string
): VerificationDecision | "all" {
  if (raw === "all") return "all";
  if (
    raw &&
    (ALL_VERIFICATION_DECISIONS as readonly string[]).includes(raw)
  ) {
    return raw as VerificationDecision;
  }
  return "pending";
}

async function AdminVerificationsContent({
  searchParams,
}: VerificationQueuePageProps) {
  const user = await requireRole(["admin"], "/admin/verifications");
  const params = await searchParams;

  const page = Number.parseInt(params.page ?? "1", 10);
  const search = sanitizeAdminSearchTerm(params.search);
  const cityId =
    params.cityId && isValidUuid(params.cityId) ? params.cityId.trim() : "";
  const decision = parseDecisionParam(params.decision);

  const [queueResult, catalogs, stats] = await Promise.all([
    getAdminVerificationQueue({
      page: Number.isFinite(page) && page >= 1 ? page : 1,
      decision,
      search,
      cityId: cityId || null,
    }),
    getAdminCityOptions(),
    getAdminOverviewStats({ lite: true }),
  ]);

  return (
    <AdminShell
      user={user}
      activeNav="queue"
      title="Verification Queue"
      description="Inspect submitted listings, filter by city or property, and open submissions for checklist review."
      badges={getAdminSidebarBadges(stats)}
      actions={
        <Button asChild variant="outline" size="sm">
          <Link href="/admin/properties">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Properties Workspace</span>
          </Link>
        </Button>
      }
    >
      <VerificationQueueView
        result={queueResult}
        cities={catalogs.cities.map((c) => ({
          id: c.id,
          name: c.name,
          isActive: c.isActive,
        }))}
        filters={{ search, cityId, decision }}
        basePath="/admin/verifications"
      />
    </AdminShell>
  );
}

export default function AdminVerificationsPage(
  props: VerificationQueuePageProps
) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background p-6 lg:pl-72">
          <div className="mx-auto max-w-7xl space-y-6">
            <div className="h-20 animate-pulse rounded-2xl border border-border bg-card" />
            <div className="h-24 animate-pulse rounded-2xl border border-border bg-card" />
            <div className="h-72 animate-pulse rounded-2xl border border-border bg-card" />
          </div>
        </div>
      }
    >
      <AdminVerificationsContent searchParams={props.searchParams} />
    </Suspense>
  );
}
