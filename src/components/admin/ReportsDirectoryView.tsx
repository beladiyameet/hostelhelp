import { formatAdminWaitingTime } from "@/lib/admin/format";
import Link from "next/link";
import {
  ArrowRight,
  Flag,
  MapPin,
  Search,
  UserCheck,
} from "lucide-react";
import { AdminPagination } from "@/components/admin/AdminPagination";
import {
  AdminPropertyStatusBadge,
  AdminReportStatusBadge,
  getReportReasonLabel,
} from "@/components/admin/AdminStatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  REPORT_STATUSES,
  type ReportStatus,
} from "@/lib/admin/constants";
import type { AdminReportItem, PaginatedAdminResult } from "@/lib/admin/data";
import { formatAdminDate, humanizeEnumLabel } from "@/lib/admin/format";
import { cn } from "@/lib/utils";

interface ReportsDirectoryViewProps {
  result: PaginatedAdminResult<AdminReportItem>;
  filters: {
    search: string;
    status: ReportStatus | "all";
    fromDate: string;
    toDate: string;
    sort: "oldest" | "updated";
  };
  basePath?: string;
}

function buildReportsQueryString(
  filters: ReportsDirectoryViewProps["filters"],
  page: number
): string {
  const qs = new URLSearchParams();
  if (filters.search) qs.set("search", filters.search);
  if (filters.status && filters.status !== "all") {
    qs.set("status", filters.status);
  }

  if (filters.fromDate) qs.set("fromDate", filters.fromDate);
  if (filters.toDate) qs.set("toDate", filters.toDate);
  if (filters.sort !== "oldest") qs.set("sort", filters.sort);
  if (page > 1) qs.set("page", String(page));
  return qs.toString();
}


export function ReportsDirectoryView({
  result,
  filters,
  basePath = "/admin/reports",
}: ReportsDirectoryViewProps) {
  const buildHref = (targetPage: number) => {
    const query = buildReportsQueryString(filters, targetPage);
    return query ? `${basePath}?${query}` : basePath;
  };

  const buildStatusHref = (statusValue: ReportStatus | "all") => {
    const query = buildReportsQueryString(
      {
        search: filters.search,
        status: statusValue,
        fromDate: filters.fromDate,
        toDate: filters.toDate,
        sort: filters.sort,
      },
      1
    );
    return query ? `${basePath}?${query}` : basePath;
  };

  const currentReturnTo = buildHref(result.page);
  const startIdx =
    result.totalCount === 0 ? 0 : (result.page - 1) * result.pageSize + 1;
  const endIdx = Math.min(result.totalCount, result.page * result.pageSize);
  const hasActiveFilters = Boolean(
    filters.search ||
      filters.status !== "all" ||
      filters.fromDate ||
      filters.toDate ||
      filters.sort !== "oldest"
  );

  const statusTabs: { value: ReportStatus | "all"; label: string }[] = [
    { value: "all", label: "All" },
    ...REPORT_STATUSES.map((s) => ({
      value: s,
      label: humanizeEnumLabel(s),
    })),
  ];

  return (
    <div className="space-y-6">
      <nav
        aria-label="Filter reports by status"
        className="flex flex-wrap gap-1.5 rounded-xl border border-border bg-card p-1.5"
      >
        {statusTabs.map((tab) => {
          const isSelected = filters.status === tab.value;
          return (
            <Link
              key={tab.value}
              aria-current={isSelected ? "page" : undefined}
              href={buildStatusHref(tab.value)}
              className={cn(
                "rounded-lg px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                isSelected
                  ? "bg-secondary font-semibold text-secondary-foreground"
                  : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
              )}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>

      <Card>
        <CardContent className="p-4 sm:p-5">
          <form
            method="GET"
            action={basePath}
            className="grid gap-3 md:grid-cols-12 md:items-end"
          >
            <div className="space-y-1.5 md:col-span-7">
              <label
                htmlFor="reports-dir-search"
                className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                Search Reports
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <input
                  key={`search:${filters.search}`}
                  id="reports-dir-search"
                  name="search"
                  type="search"
                  defaultValue={filters.search}
                  placeholder="Property title, locality, reason, or description..."
                  className="h-10 w-full rounded-lg border border-input bg-card pl-9 pr-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>
            </div>

            <div className="space-y-1.5 md:col-span-3">
              <label
                htmlFor="reports-dir-status"
                className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                Report Status
              </label>
              <select
                key={`status:${filters.status}`}
                id="reports-dir-status"
                name="status"
                defaultValue={filters.status}
                className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="all">All statuses</option>
                {REPORT_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {humanizeEnumLabel(status)}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <label
                htmlFor="reports-dir-from"
                className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                Submitted From
              </label>
              <input
                id="reports-dir-from"
                name="fromDate"
                type="date"
                defaultValue={filters.fromDate}
                className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm"
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <label
                htmlFor="reports-dir-to"
                className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                Submitted To
              </label>
              <input
                id="reports-dir-to"
                name="toDate"
                type="date"
                defaultValue={filters.toDate}
                className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm"
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <label
                htmlFor="reports-dir-sort"
                className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                Sort
              </label>
              <select
                id="reports-dir-sort"
                name="sort"
                defaultValue={filters.sort}
                className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm"
              >
                <option value="oldest">Oldest pending first</option>
                <option value="updated">Recently updated</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2 md:col-span-2 md:justify-end">
              <Button type="submit" size="sm" className="flex-1 md:flex-initial">
                Apply
              </Button>
              {hasActiveFilters ? (
                <Button asChild type="button" variant="outline" size="sm">
                  <Link href={basePath}>Reset</Link>
                </Button>
              ) : null}
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <p>
          Showing{" "}
          <span className="font-semibold text-foreground">
            {startIdx}–{endIdx}
          </span>{" "}
          of{" "}
          <span className="font-semibold text-foreground">
            {result.totalCount}
          </span>{" "}
          {result.totalCount === 1 ? "report" : "reports"}
        </p>
        <p className="text-xs">
          Inspect a report to record investigation or resolution outcomes.
        </p>
      </div>

      {result.items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-3 p-10 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
              <Flag className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h2 className="font-display text-lg font-semibold text-foreground">
                {hasActiveFilters
                  ? "No matching reports found"
                  : "No listing reports submitted"}
              </h2>
              <p className="max-w-md text-sm text-muted-foreground">
                {hasActiveFilters
                  ? "No reports matched the selected search query or status filter. Reset your filters to inspect all moderation records."
                  : "There are currently no seeker or owner property reports awaiting review."}
              </p>
            </div>
            {hasActiveFilters ? (
              <Button asChild variant="outline" size="sm">
                <Link href={basePath}>Clear all filters</Link>
              </Button>
            ) : null}
          </CardContent>
        </Card>
      ) : (
        <>
          <div role="region" aria-label="Reports directory table" tabIndex={0} className="hidden min-w-0 overflow-x-auto rounded-2xl border border-border bg-card shadow-card focus-visible:hh-keyboard-focus lg:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <th className="px-4 py-3">Report Category & Details</th>
                  <th className="px-4 py-3">Reported Property</th>
                  <th className="px-4 py-3">Reporter</th>
                  <th className="px-4 py-3">Submitted</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {result.items.map((item) => {
                  const detailHref = `/admin/reports/${item.id}?returnTo=${encodeURIComponent(
                    currentReturnTo
                  )}`;

                  return (
                    <tr
                      key={item.id}
                      className="transition-colors hover:bg-muted/20"
                    >
                      <td className="max-w-xs px-4 py-3.5 align-top">
                        <div className="space-y-1">
                          <Link
                            href={detailHref}
                            className="font-display text-base font-semibold text-foreground hover:text-primary hover:underline"
                          >
                            {getReportReasonLabel(item.reason)}
                          </Link>
                          <p className="line-clamp-2 text-xs text-muted-foreground">
                            {item.details
                              ? item.details
                              : "No additional description provided."}
                          </p>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <div className="space-y-1">
                          <Link
                            href={`/admin/properties/${item.propertyId}`}
                            className="font-medium text-foreground hover:text-primary hover:underline"
                          >
                            {item.propertyTitle ?? "Unavailable Listing"}
                          </Link>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                            {item.propertyLocality ? (
                              <span className="inline-flex items-center gap-1">
                                <MapPin
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                {item.propertyLocality}
                              </span>
                            ) : null}
                            {item.propertyStatus ? (
                              <AdminPropertyStatusBadge
                                status={item.propertyStatus}
                              />
                            ) : null}
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        {item.reporterId ? (
                          <Link
                            href={`/admin/users/${item.reporterId}`}
                            className="font-medium text-foreground hover:text-primary hover:underline"
                          >
                            {item.reporterDisplayName ?? "Registered User"}
                          </Link>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            Deleted Account
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 align-top text-xs text-muted-foreground">
                        {formatAdminDate(item.createdAt)}
                        <span className="block">{item.status !== "resolved" && item.status !== "dismissed" && formatAdminWaitingTime(item.createdAt)}</span>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <div className="space-y-1">
                          <AdminReportStatusBadge status={item.status} />
                          {item.reviewerDisplayName ? (
                            <p className="flex items-center gap-1 text-xs text-muted-foreground">
                              <UserCheck
                                className="h-3 w-3 shrink-0"
                                aria-hidden="true"
                              />
                              <span>{item.reviewerDisplayName}</span>
                            </p>
                          ) : null}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-right align-top">
                        <Button asChild size="sm">
                          <Link href={detailHref}>
                            <span>Inspect</span>
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:hidden">
            {result.items.map((item) => {
              const detailHref = `/admin/reports/${item.id}?returnTo=${encodeURIComponent(
                currentReturnTo
              )}`;

              return (
                <Card key={item.id}>
                  <CardContent className="space-y-3 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <AdminReportStatusBadge status={item.status} />
                      <span className="text-xs text-muted-foreground">
                        {formatAdminDate(item.createdAt)}
                        <span className="block">{item.status !== "resolved" && item.status !== "dismissed" && formatAdminWaitingTime(item.createdAt)}</span>
                      </span>
                    </div>

                    <div className="space-y-1">
                      <Link
                        href={detailHref}
                        className="font-display text-base font-semibold text-foreground hover:text-primary hover:underline"
                      >
                        {getReportReasonLabel(item.reason)}
                      </Link>
                      <p className="line-clamp-2 text-xs text-muted-foreground">
                        {item.details
                          ? item.details
                          : "No additional description provided."}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 gap-2 rounded-xl border border-border bg-muted/30 p-3 text-xs sm:grid-cols-2">
                      <div>
                        <p className="text-muted-foreground">Property</p>
                        <p className="mt-0.5 font-medium text-foreground">
                          {item.propertyTitle ?? "Unavailable Listing"}
                        </p>
                        {item.propertyLocality ? (
                          <p className="text-muted-foreground">
                            {item.propertyLocality}
                          </p>
                        ) : null}
                      </div>
                      <div>
                        <p className="text-muted-foreground">Reporter</p>
                        <p className="mt-0.5 font-medium text-foreground">
                          {item.reporterDisplayName ?? "Deleted Account"}
                        </p>
                      </div>
                    </div>

                    <div className="flex justify-end pt-1">
                      <Button asChild size="sm">
                        <Link href={detailHref}>
                          <span>Inspect & Moderate</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </>
      )}

      <AdminPagination
        page={result.page}
        pageSize={result.pageSize}
        totalCount={result.totalCount}
        totalPages={result.totalPages}
        buildHref={buildHref}
      />
    </div>
  );
}
