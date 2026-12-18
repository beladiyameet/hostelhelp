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
  getAdminCityOptions,
  getAdminOverviewStats,
  getAdminPropertyDirectory,
  getAdminVerificationQueue,
} from "@/lib/admin/data";
import { getAdminSidebarBadges } from "@/lib/admin/format";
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
    owner?: string;
    archived?: string;
    visibility?: string;
    fromDate?: string;
    toDate?: string;
    sort?: string;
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
      getAdminCityOptions(),
      getAdminOverviewStats({ lite: true }),
    ]);

    return (
      <AdminShell
        user={user}
        activeNav="queue"
        title="Properties & Verification Queue"
        description="Review pending property verification submissions or manage platform listings."
        badges={getAdminSidebarBadges(stats)}
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href="/admin/properties">View All Properties</Link>
          </Button>
        }
      >
        <nav
          aria-label="Properties Views"
          className="inline-flex rounded-xl border border-border bg-card p-1"
        >
          <Link
            href="/admin/properties"
            className={cn(
              "rounded-lg px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            )}
          >
            All Properties
          </Link>
          <Link
            aria-current="page"
            href="/admin/properties?tab=queue"
            className="rounded-lg bg-secondary px-4 py-2 text-sm font-semibold text-secondary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Verification Queue ({stats.pendingVerificationCount})
          </Link>
        </nav>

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
  const ownerSearch = sanitizeAdminSearchTerm(params.owner);
  const archived =
    params.archived === "active" || params.archived === "archived"
      ? params.archived
      : "all";
  const visibility =
    params.visibility === "public" || params.visibility === "private"
      ? params.visibility
      : "all";
  const sort =
    params.sort === "created" || params.sort === "title"
      ? params.sort
      : "updated";

  const [directoryResult, catalogs, stats] = await Promise.all([
    getAdminPropertyDirectory({
      page: Number.isFinite(page) && page >= 1 ? page : 1,
      status,
      cityId: cityId || null,
      search,
      ownerSearch,
      isArchived:
        archived === "archived"
          ? true
          : archived === "active"
            ? false
            : null,
      visibility,
      fromDate: params.fromDate,
      toDate: params.toDate,
      sort,
    }),
    getAdminCityOptions(),
    getAdminOverviewStats({ lite: true }),
  ]);

  return (
    <AdminShell
      user={user}
      activeNav="properties"
      title="Properties & Verification Queue"
      description="All Properties directory and pending Verification Queue workspace."
      badges={getAdminSidebarBadges(stats)}
      actions={
        <Button asChild size="sm">
          <Link href="/admin/properties?tab=queue">
            Open Verification Queue ({stats.pendingVerificationCount})
          </Link>
        </Button>
      }
    >
      <nav
        aria-label="Properties Views"
        className="inline-flex rounded-xl border border-border bg-card p-1"
      >
        <Link
          aria-current="page"
          href="/admin/properties"
          className="rounded-lg bg-secondary px-4 py-2 text-sm font-semibold text-secondary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          All Properties
        </Link>
        <Link
          href="/admin/properties?tab=queue"
          className="rounded-lg px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Verification Queue ({stats.pendingVerificationCount})
        </Link>
      </nav>

      <PropertyDirectoryView
        result={directoryResult}
        cities={catalogs.cities.map((c) => ({
          id: c.id,
          name: c.name,
          isActive: c.isActive,
        }))}
        filters={{
          search,
          cityId,
          status,
          ownerSearch,
          archived,
          visibility,
          fromDate: params.fromDate ?? "",
          toDate: params.toDate ?? "",
          sort,
        }}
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
