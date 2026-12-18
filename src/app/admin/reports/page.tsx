import { Suspense } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { ReportsDirectoryView } from "@/components/admin/ReportsDirectoryView";
import { REPORT_STATUSES, type ReportStatus } from "@/lib/admin/constants";
import { getAdminOverviewStats, getAdminReports } from "@/lib/admin/data";
import { getAdminSidebarBadges } from "@/lib/admin/format";
import { sanitizeAdminSearchTerm } from "@/lib/admin/validation";
import { requireRole } from "@/lib/auth/session";

interface AdminReportsPageProps {
  searchParams: Promise<{
    page?: string;
    search?: string;
    status?: string;
    fromDate?: string;
    toDate?: string;
    sort?: string;
  }>;
}

function parseReportStatusParam(raw?: string): ReportStatus | "all" {
  if (raw && (REPORT_STATUSES as readonly string[]).includes(raw)) {
    return raw as ReportStatus;
  }
  return "all";
}

async function AdminReportsContent({ searchParams }: AdminReportsPageProps) {
  const user = await requireRole(["admin"], "/admin/reports");
  const params = await searchParams;

  const page = Number.parseInt(params.page ?? "1", 10);
  const search = sanitizeAdminSearchTerm(params.search);
  const status = parseReportStatusParam(params.status);
  const sort =
    params.sort === "updated" ? "updated" : "oldest";

  const [reportsResult, stats] = await Promise.all([
    getAdminReports({
      page: Number.isFinite(page) && page >= 1 ? page : 1,
      status,
      search,
      fromDate: params.fromDate,
      toDate: params.toDate,
      sort,
    }),
    getAdminOverviewStats({ lite: true }),
  ]);

  return (
    <AdminShell
      user={user}
      activeNav="reports"
      title="Listing Reports"
      description="Inspect reported properties, track investigations, and record moderation resolutions."
      badges={getAdminSidebarBadges(stats)}
    >
      <ReportsDirectoryView
        result={reportsResult}
        filters={{
          search,
          status,
          fromDate: params.fromDate ?? "",
          toDate: params.toDate ?? "",
          sort,
        }}
      />
    </AdminShell>
  );
}

export default function AdminReportsPage(props: AdminReportsPageProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background p-6 lg:pl-72">
          <div className="mx-auto max-w-7xl space-y-6">
            <div className="h-20 animate-pulse rounded-2xl border border-border bg-card" />
            <div className="h-14 animate-pulse rounded-2xl border border-border bg-card" />
            <div className="h-64 animate-pulse rounded-2xl border border-border bg-card" />
          </div>
        </div>
      }
    >
      <AdminReportsContent searchParams={props.searchParams} />
    </Suspense>
  );
}
