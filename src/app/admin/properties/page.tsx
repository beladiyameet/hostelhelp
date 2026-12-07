import { Suspense } from "react";
import Link from "next/link";
import { AdminShell } from "@/components/admin/AdminShell";
import { PropertyDirectoryView } from "@/components/admin/PropertyDirectoryView";
import { VerificationQueueView } from "@/components/admin/VerificationQueueView";
import { Button } from "@/components/ui/button";
import {
  ALL_VERIFICATION_DECISIONS,
  PROPERTY_LIFECYCLE_STATUSES,
  type PropertyLifecycleStatus,
  type VerificationDecision,
} from "@/lib/admin/constants";
import {
  getAdminCatalogs,
  getAdminOverviewStats,
  getAdminPropertyDirectory,
  getAdminVerificationQueue,
} from "@/lib/admin/data";
import { isValidUuid, sanitizeAdminSearchTerm } from "@/lib/admin/validation";
import { requireRole } from "@/lib/auth/session";
import { cn } from "@/lib/utils";

interface AdminPropertiesPageProps {
  searchParams: Promise<{
    tab?: string;
    page?: string;
    search?: string;
    cityId?: string;
    decision?: string;
    status?: string;
  }>;
}

function parseStatusParam(raw?: string): PropertyLifecycleStatus | "all" {
  if (
    raw &&
    (PROPERTY_LIFECYCLE_STATUSES as readonly string[]).includes(raw)
  ) {
    return raw as PropertyLifecycleStatus;
  }
  return "all";
}

function parseDecisionParam(raw?: string): VerificationDecision | "all" {
  if (raw === "all") return "all";
  if (
    raw &&
    (ALL_VERIFICATION_DECISIONS as readonly string[]).includes(raw)
  ) {
    return raw as VerificationDecision;
  }
  return "pending";
}

async function AdminPropertiesContent({
  searchParams,
}: AdminPropertiesPageProps) {
  const user = await requireRole(["admin"], "/admin/properties");
  const params = await searchParams;
  const activeTab = params.tab === "queue" ? "queue" : "all";

  if (activeTab === "queue") {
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
      getAdminCatalogs(),
      getAdminOverviewStats(),
    ]);

    return (
      <AdminShell
        user={user}
        activeNav="properties"
        title="Properties & Verification Queue"
        description="Review pending property verification submissions or manage platform listings."
        badges={{
          pendingVerifications: stats.pendingVerificationCount,
          openReports: stats.reports.openCount + stats.reports.underReviewCount,
        }}
      >
        <div
          role="tablist"
          aria-label="Properties Views"
          className="inline-flex rounded-xl border border-border bg-card p-1"
        >
          <Link
            role="tab"
            aria-selected={false}
            href="/admin/properties"
            className={cn(
              "rounded-lg px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            )}
          >
            All Properties
          </Link>
          <Link
            role="tab"
            aria-selected={true}
            href="/admin/properties?tab=queue"
            className="rounded-lg bg-secondary px-4 py-2 text-sm font-semibold text-secondary-foreground"
          >
            Verification Queue
          </Link>
        </div>

        <VerificationQueueView
          result={queueResult}
          cities={catalogs.cities.map((c) => ({
            id: c.id,
            name: c.name,
            isActive: c.isActive,
          }))}
          filters={{ search, cityId, decision }}
          basePath="/admin/properties"
          extraParams={{ tab: "queue" }}
        />
      </AdminShell>
    );
  }

  const page = Number.parseInt(params.page ?? "1", 10);
  const search = sanitizeAdminSearchTerm(params.search);
  const cityId =
    params.cityId && isValidUuid(params.cityId) ? params.cityId.trim() : "";
  const status = parseStatusParam(params.status);

  const [directoryResult, catalogs, stats] = await Promise.all([
    getAdminPropertyDirectory({
      page: Number.isFinite(page) && page >= 1 ? page : 1,
      status,
      cityId: cityId || null,
      search,
    }),
    getAdminCatalogs(),
    getAdminOverviewStats(),
  ]);

  return (
    <AdminShell
      user={user}
      activeNav="properties"
      title="Properties & Verification Queue"
      description="All Properties directory and pending Verification Queue workspace."
      badges={{
        pendingVerifications: stats.pendingVerificationCount,
        openReports: stats.reports.openCount + stats.reports.underReviewCount,
      }}
      actions={
        <Button asChild size="sm">
          <Link href="/admin/properties?tab=queue">
            Open Verification Queue ({stats.pendingVerificationCount})
          </Link>
        </Button>
      }
    >
      <div
        role="tablist"
        aria-label="Properties Views"
        className="inline-flex rounded-xl border border-border bg-card p-1"
      >
        <Link
          role="tab"
          aria-selected={true}
          href="/admin/properties"
          className="rounded-lg bg-secondary px-4 py-2 text-sm font-semibold text-secondary-foreground"
        >
          All Properties
        </Link>
        <Link
          role="tab"
          aria-selected={false}
          href="/admin/properties?tab=queue"
          className="rounded-lg px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          Verification Queue ({stats.pendingVerificationCount})
        </Link>
      </div>

      <PropertyDirectoryView
        result={directoryResult}
        cities={catalogs.cities.map((c) => ({
          id: c.id,
          name: c.name,
          isActive: c.isActive,
        }))}
        filters={{ search, cityId, status }}
      />
    </AdminShell>
  );
}

export default function AdminPropertiesPage(props: AdminPropertiesPageProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background p-6 lg:pl-72">
          <div className="mx-auto max-w-7xl space-y-6">
            <div className="h-20 animate-pulse rounded-2xl border border-border bg-card" />
            <div className="h-64 animate-pulse rounded-2xl border border-border bg-card" />
          </div>
        </div>
      }
    >
      <AdminPropertiesContent searchParams={props.searchParams} />
    </Suspense>
  );
}
