import { formatAdminWaitingTime } from "@/lib/admin/format";
import Link from "next/link";
import { ArrowRight, LifeBuoy, Mail, Search } from "lucide-react";
import { AdminPagination } from "@/components/admin/AdminPagination";
import { FormattedTimestamp } from "@/components/inquiries/FormattedTimestamp";
import {
  SupportCategoryBadge,
  SupportSenderRoleBadge,
  SupportStatusBadge,
} from "@/components/support/SupportStatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { AdminSupportDirectoryResult } from "@/lib/support/data";
import {
  SUPPORT_STATUS_META,
  SUPPORT_TICKET_STATUSES,
  type SupportSenderRole,
  type SupportTicketStatus,
} from "@/lib/support/constants";
import { cn } from "@/lib/utils";

interface AdminSupportDirectoryViewProps {
  result: AdminSupportDirectoryResult;
  filters: {
    search: string;
    status: SupportTicketStatus | "all";
    senderRole: SupportSenderRole | "all";
    fromDate: string;
    toDate: string;
    sort: "recent" | "oldest";
  };
}

function buildSupportQueryString(
  filters: AdminSupportDirectoryViewProps["filters"],
  page: number
): string {
  const qs = new URLSearchParams();
  if (filters.search) qs.set("search", filters.search);
  if (filters.status && filters.status !== "all") {
    qs.set("status", filters.status);
  }

  if (filters.senderRole && filters.senderRole !== "all") {
    qs.set("senderRole", filters.senderRole);
  }

  if (filters.fromDate) qs.set("fromDate", filters.fromDate);
  if (filters.toDate) qs.set("toDate", filters.toDate);
  if (filters.sort !== "recent") qs.set("sort", filters.sort);
  if (page > 1) qs.set("page", String(page));
  return qs.toString();
}


export function AdminSupportDirectoryView({
  result,
  filters,
}: AdminSupportDirectoryViewProps) {
  const basePath = "/admin/support";

  const buildHref = (targetPage: number) => {
    const query = buildSupportQueryString(filters, targetPage);
    return query ? `${basePath}?${query}` : basePath;
  };

  const buildStatusHref = (statusValue: SupportTicketStatus | "all") => {
    const query = buildSupportQueryString(
      {
        search: filters.search,
        status: statusValue,
        senderRole: filters.senderRole,
        fromDate: filters.fromDate,
        toDate: filters.toDate,
        sort: filters.sort,
      },
      1
    );
    return query ? `${basePath}?${query}` : basePath;
  };

  const buildRoleHref = (roleValue: SupportSenderRole | "all") => {
    const query = buildSupportQueryString(
      {
        search: filters.search,
        status: filters.status,
        senderRole: roleValue,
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
      filters.senderRole !== "all"
      || filters.fromDate
      || filters.toDate
      || filters.sort !== "recent"
  );

  const statusTabs: {
    value: SupportTicketStatus | "all";
    label: string;
    count?: number;
  }[] = [
    {
      value: "all",
      label: "All",
      count:
        result.counts.openCount +
        result.counts.inProgressCount +
        result.counts.resolvedCount,
    },
    ...SUPPORT_TICKET_STATUSES.map((status) => ({
      value: status,
      label: SUPPORT_STATUS_META[status].label,
      count:
        status === "open"
          ? result.counts.openCount
          : status === "in_progress"
            ? result.counts.inProgressCount
            : result.counts.resolvedCount,
    })),
  ];

  const roleFilters: { value: SupportSenderRole | "all"; label: string }[] = [
    { value: "all", label: "All Senders" },
    { value: "seeker", label: "Stay Seeker" },
    { value: "owner", label: "Property Owner" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <nav
          aria-label="Filter support tickets by status"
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
                  "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isSelected
                    ? "bg-secondary font-semibold text-secondary-foreground"
                    : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                )}
              >
                <span>{tab.label}</span>
                {!result.hasError && typeof tab.count === "number" ? (
                  <span className="rounded-full bg-background/80 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums">
                    {tab.count}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <nav
          aria-label="Filter support tickets by sender role"
          className="flex flex-wrap gap-1.5 rounded-xl border border-border bg-card p-1.5"
        >
          {roleFilters.map((tab) => {
            const isSelected = filters.senderRole === tab.value;
            return (
              <Link
                key={tab.value}
                aria-current={isSelected ? "page" : undefined}
                href={buildRoleHref(tab.value)}
                className={cn(
                  "rounded-lg px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm",
                  isSelected
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                )}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <Card>
        <CardContent className="p-4 sm:p-5">
          <form
            method="GET"
            action={basePath}
            className="grid gap-3 md:grid-cols-12 md:items-end"
          >
            {filters.status !== "all" ? (
              <input type="hidden" name="status" value={filters.status} />
            ) : null}
            {filters.senderRole !== "all" ? (
              <input
                type="hidden"
                name="senderRole"
                value={filters.senderRole}
              />
            ) : null}

            <div className="space-y-1.5 md:col-span-8">
              <label
                htmlFor="support-dir-search"
                className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                Search Subject or Sender
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <input
                  key={`search:${filters.search}`}
                  id="support-dir-search"
                  name="search"
                  type="search"
                  defaultValue={filters.search}
                  placeholder="Search by ticket subject, sender name, or email..."
                  className="h-10 w-full rounded-xl border border-input bg-background pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>

              <div className="space-y-1.5 md:col-span-2">
                <label
                  htmlFor="support-dir-from"
                  className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                >
                  Submitted From
                </label>
                <input
                  id="support-dir-from"
                  name="fromDate"
                  type="date"
                  defaultValue={filters.fromDate}
                  className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                />
              </div>

              <div className="space-y-1.5 md:col-span-2">
                <label
                  htmlFor="support-dir-to"
                  className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                >
                  Submitted To
                </label>
                <input
                  id="support-dir-to"
                  name="toDate"
                  type="date"
                  defaultValue={filters.toDate}
                  className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                />
              </div>

              <div className="space-y-1.5 md:col-span-2">
                <label
                  htmlFor="support-dir-sort"
                  className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                >
                  Sort
                </label>
                <select
                  id="support-dir-sort"
                  name="sort"
                  defaultValue={filters.sort}
                  className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                >
                  <option value="recent">Recent activity</option>
                  <option value="oldest">Oldest first</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 md:col-span-4 md:justify-end">
              <Button type="submit" size="sm" className="h-10">
                Apply Search
              </Button>
              {hasActiveFilters ? (
                <Button asChild variant="outline" size="sm" className="h-10">
                  <Link href={basePath}>Reset</Link>
                </Button>
              ) : null}
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>
          {result.hasError ? "Ticket counts unavailable" : result.totalCount === 0
            ? "0 matching support tickets"
            : `Showing ${startIdx}–${endIdx} of ${result.totalCount} support tickets`}
        </span>
      </div>

      {result.hasError ? (
        <Card>
          <CardContent role="alert" className="p-6 text-sm text-red-800">
            Support tickets could not be loaded. Refresh to retry; no successful
            zero workload was inferred.
          </CardContent>
        </Card>
      ) : result.items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary text-primary">
              <LifeBuoy className="h-6 w-6" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-lg font-bold text-foreground">
              No support tickets match these filters
            </h2>
            <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
              {hasActiveFilters
                ? "Try clearing your search or switching status and sender role filters."
                : "New queries submitted through Contact Us will appear here."}
            </p>
            {hasActiveFilters ? (
              <Button asChild variant="outline" size="sm" className="mt-4">
                <Link href={basePath}>View All Tickets</Link>
              </Button>
            ) : null}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {result.items.map((ticket) => (
            <Card
              key={ticket.id}
              className="transition-colors hover:border-primary/40"
            >
              <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <SupportStatusBadge status={ticket.status} />
                    <SupportSenderRoleBadge role={ticket.senderRole} />
                    <SupportCategoryBadge category={ticket.category} />
                  </div>

                  <h2 className="truncate text-base font-bold text-foreground">
                    <Link
                      href={`/admin/support/${ticket.id}?returnTo=${encodeURIComponent(
                        currentReturnTo
                      )}`}
                      className="hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
                    >
                      {ticket.subject}
                    </Link>
                  </h2>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">
                      {ticket.senderName}
                    </span>
                    {ticket.senderEmail ? (
                      <span className="inline-flex items-center gap-1">
                        <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{ticket.senderEmail}</span>
                      </span>
                    ) : null}
                    <span>
                      Last activity:{" "}
                      <FormattedTimestamp value={ticket.lastMessageAt} />
                    </span>
                    <span>
                      Submitted: <FormattedTimestamp value={ticket.createdAt} />
                    </span>
                    <span>{ticket.status !== "resolved" && formatAdminWaitingTime(ticket.createdAt)}</span>
                  </div>
                </div>

                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="shrink-0 self-start sm:self-center"
                >
                  <Link
                    href={`/admin/support/${ticket.id}?returnTo=${encodeURIComponent(
                      currentReturnTo
                    )}`}
                  >
                    <span>Inspect &amp; Reply</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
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
