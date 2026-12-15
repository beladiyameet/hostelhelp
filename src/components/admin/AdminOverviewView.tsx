import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  Flag,
  LifeBuoy,
  ShieldAlert,
  UserCheck,
  Users,
} from "lucide-react";
import {
  AdminPropertyStatusBadge,
  AdminReportStatusBadge,
  getReportReasonLabel,
} from "@/components/admin/AdminStatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import type {
  AdminOverviewStats,
  AdminReportItem,
  AdminVerificationQueueItem,
} from "@/lib/admin/data";
import type { PropertyLifecycleStatus } from "@/lib/admin/constants";

interface AdminOverviewViewProps {
  stats: AdminOverviewStats;
  pendingVerifications: AdminVerificationQueueItem[];
  openReports: AdminReportItem[];
}

function formatAdminDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Unknown date";
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

/**
 * Primary Admin Overview view displaying live platform KPIs and Needs Attention queues.
 */
export function AdminOverviewView({
  stats,
  pendingVerifications,
  openReports,
}: AdminOverviewViewProps) {
  const totalUsers =
    stats.users.ownersTotal +
    stats.users.seekersTotal +
    stats.users.adminsTotal;

  const propertyBreakdown: {
    status: PropertyLifecycleStatus;
    label: string;
    count: number;
  }[] = [
    { status: "pending", label: "Pending Review", count: stats.properties.pending },
    { status: "approved", label: "Approved", count: stats.properties.approved },
    { status: "draft", label: "Drafts", count: stats.properties.draft },
    { status: "rejected", label: "Rejected", count: stats.properties.rejected },
    { status: "suspended", label: "Suspended", count: stats.properties.suspended },
  ];

  return (
    <div className="space-y-6">
      {/* Top-Level Platform KPI Cards */}
      <section aria-label="Platform summary metrics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Total Properties
                </p>
                <p className="mt-2 text-3xl font-bold tracking-tight text-foreground">
                  {stats.properties.total}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {stats.properties.approved} approved &middot;{" "}
                  {stats.properties.draft} drafts
                </p>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-primary">
                <Building2 className="h-5 w-5" aria-hidden="true" />
              </span>
            </div>
            <Link
              href="/admin/properties"
              className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              <span>Manage properties</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Pending Verifications
                </p>
                <p className="mt-2 text-3xl font-bold tracking-tight text-foreground">
                  {stats.pendingVerificationCount}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Awaiting admin document review
                </p>
              </div>
              <span
                className={
                  stats.pendingVerificationCount > 0
                    ? "flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700"
                    : "flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-primary"
                }
              >
                <Clock className="h-5 w-5" aria-hidden="true" />
              </span>
            </div>
            <Link
              href="/admin/properties?tab=queue"
              className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              <span>Open verification queue</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Total Users
                </p>
                <p className="mt-2 text-3xl font-bold tracking-tight text-foreground">
                  {totalUsers}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {stats.users.activeAccounts} active &middot;{" "}
                  {stats.users.suspendedAccounts} suspended
                </p>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-primary">
                <Users className="h-5 w-5" aria-hidden="true" />
              </span>
            </div>
            <Link
              href="/admin/users"
              className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              <span>View user directory</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Open &amp; Active Reports
                </p>
                <p className="mt-2 text-3xl font-bold tracking-tight text-foreground">
                  {stats.reports.openCount + stats.reports.underReviewCount}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {stats.reports.openCount} open &middot;{" "}
                  {stats.reports.underReviewCount} under review
                </p>
              </div>
              <span
                className={
                  stats.reports.openCount > 0
                    ? "flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700"
                    : "flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-primary"
                }
              >
                <Flag className="h-5 w-5" aria-hidden="true" />
              </span>
            </div>
            <Link
              href="/admin/reports"
              className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              <span>Review listing reports</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>
      </section>

      {/* Detailed Property & User Breakdown */}
      <section aria-label="Status and account breakdowns" className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-foreground">
                Property Status Breakdown
              </h2>
              <Link
                href="/admin/properties"
                className="text-xs font-semibold text-primary hover:underline"
              >
                All properties
              </Link>
            </div>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {propertyBreakdown.map((item) => (
              <Link
                key={item.status}
                href={`/admin/properties?status=${item.status}`}
                className="rounded-xl border border-border/80 bg-muted/35 p-3 transition-colors hover:border-primary/40 hover:bg-muted/60"
              >
                <AdminPropertyStatusBadge status={item.status} />
                <p className="mt-2.5 text-2xl font-bold text-foreground">
                  {item.count}
                </p>
                <p className="text-[11px] text-muted-foreground">{item.label}</p>
              </Link>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-foreground">
                Users &amp; Account Health
              </h2>
              <Link
                href="/admin/users"
                className="text-xs font-semibold text-primary hover:underline"
              >
                User directory
              </Link>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-border/80 bg-muted/35 p-3">
                <p className="text-xs font-medium text-muted-foreground">
                  Seekers
                </p>
                <p className="mt-1 text-2xl font-bold text-foreground">
                  {stats.users.seekersTotal}
                </p>
              </div>
              <div className="rounded-xl border border-border/80 bg-muted/35 p-3">
                <p className="text-xs font-medium text-muted-foreground">
                  Owners
                </p>
                <p className="mt-1 text-2xl font-bold text-foreground">
                  {stats.users.ownersTotal}
                </p>
              </div>
              <div className="rounded-xl border border-border/80 bg-muted/35 p-3">
                <p className="text-xs font-medium text-muted-foreground">
                  Admins
                </p>
                <p className="mt-1 text-2xl font-bold text-foreground">
                  {stats.users.adminsTotal}
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex items-center justify-between rounded-xl border border-emerald-200/80 bg-emerald-50/50 px-4 py-3">
                <span className="inline-flex items-center gap-2 text-sm font-medium text-emerald-900">
                  <UserCheck className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  Active Accounts
                </span>
                <span className="text-lg font-bold text-emerald-900">
                  {stats.users.activeAccounts}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-red-200/80 bg-red-50/50 px-4 py-3">
                <span className="inline-flex items-center gap-2 text-sm font-medium text-red-900">
                  <ShieldAlert className="h-4 w-4 text-red-700" aria-hidden="true" />
                  Suspended Accounts
                </span>
                <span className="text-lg font-bold text-red-900">
                  {stats.users.suspendedAccounts}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Needs Attention Section (Latest 5 Pending Verifications & Latest 5 Open Reports) */}
      <section aria-labelledby="needs-attention-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2
              id="needs-attention-heading"
              className="text-lg font-bold tracking-tight text-foreground"
            >
              Needs Attention
            </h2>
            <p className="text-sm text-muted-foreground">
              Latest pending verification submissions and open property reports
              awaiting admin review.
            </p>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Latest Pending Verifications */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-amber-700" aria-hidden="true" />
                  <h3 className="text-base font-bold text-foreground">
                    Pending Verifications
                  </h3>
                </div>
                <Button asChild variant="ghost" size="sm">
                  <Link href="/admin/properties?tab=queue">View queue</Link>
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {pendingVerifications.length === 0 ? (
                <div className="flex items-center gap-3 rounded-xl border border-dashed border-border bg-muted/30 p-4 text-sm text-muted-foreground">
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span>No pending property verifications right now.</span>
                </div>
              ) : (
                pendingVerifications.map((item) => (
                  <div
                    key={item.verificationId}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-border/80 bg-background/60 p-3.5 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {item.property?.title ?? "Untitled Property"}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {item.property
                          ? `${item.property.locality}, ${item.property.cityName}`
                          : "Location unavailable"}{" "}
                        &middot; Owner:{" "}
                        {item.owner?.hostDisplayName ??
                          item.owner?.fullName ??
                          "Unknown"}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Submitted {formatAdminDate(item.createdAt)} &middot;{" "}
                        {item.evidenceCount} evidence file
                        {item.evidenceCount === 1 ? "" : "s"}
                      </p>
                    </div>
                    <Button
                      asChild
                      variant="outline"
                      size="sm"
                      className="shrink-0"
                    >
                      <Link href={`/admin/verifications/${item.propertyId}`}>
                        Review
                      </Link>
                    </Button>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Latest Open Reports */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertCircle
                    className="h-4 w-4 text-amber-700"
                    aria-hidden="true"
                  />
                  <h3 className="text-base font-bold text-foreground">
                    Open Reports
                  </h3>
                </div>
                <Button asChild variant="ghost" size="sm">
                  <Link href="/admin/reports">View all reports</Link>
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {openReports.length === 0 ? (
                <div className="flex items-center gap-3 rounded-xl border border-dashed border-border bg-muted/30 p-4 text-sm text-muted-foreground">
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span>No open listing reports right now.</span>
                </div>
              ) : (
                openReports.map((report) => (
                  <div
                    key={report.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-border/80 bg-background/60 p-3.5 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {report.propertyTitle ?? "Reported Property"}
                        </p>
                        <AdminReportStatusBadge status={report.status} />
                      </div>
                      <p className="truncate text-xs text-muted-foreground">
                        {getReportReasonLabel(report.reason)}
                        {report.propertyLocality
                          ? ` · ${report.propertyLocality}`
                          : ""}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Reported {formatAdminDate(report.createdAt)}
                        {report.reporterDisplayName
                          ? ` by ${report.reporterDisplayName}`
                          : ""}
                      </p>
                    </div>
                    <Button
                      asChild
                      variant="outline"
                      size="sm"
                      className="shrink-0"
                    >
                      <Link
                        href={`/admin/reports/${report.id}?returnTo=%2Fadmin`}
                      >
                        Inspect
                      </Link>
                    </Button>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        {/* Support Queries Summary */}
        <Card>
          <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
                <LifeBuoy className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-foreground">
                  Contact Us &amp; Support Inbox
                </h3>
                <p className="text-sm text-muted-foreground">
                  {stats.support?.openCount ?? 0} open ·{" "}
                  {stats.support?.inProgressCount ?? 0} in progress support{" "}
                  {(stats.support?.openCount ?? 0) +
                    (stats.support?.inProgressCount ?? 0) ===
                  1
                    ? "query"
                    : "queries"}{" "}
                  from Stay Seekers and Property Owners.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <Button asChild variant="outline" size="sm">
                <Link href="/admin/support?status=open">Open Queries</Link>
              </Button>
              <Button asChild size="sm">
                <Link href="/admin/support">
                  <span>Manage Support</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
