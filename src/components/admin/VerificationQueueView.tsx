import { formatAdminWaitingTime } from "@/lib/admin/format";
import Link from "next/link";
import {
  Building2,
  CheckCircle2,
  FileText,
  ImageIcon,
  MapPin,
  Search,
  ShieldCheck,
  UserCheck,
  X,
} from "lucide-react";
import { AdminPagination } from "@/components/admin/AdminPagination";
import {
  AdminAccountActiveBadge,
  AdminPropertyStatusBadge,
  AdminVerificationDecisionBadge,
  getVerificationDecisionLabel,
} from "@/components/admin/AdminStatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  ALL_VERIFICATION_DECISIONS,
  VERIFICATION_CHECKLIST_KEYS,
  type VerificationDecision,
} from "@/lib/admin/constants";
import type {
  AdminVerificationQueueItem,
  PaginatedAdminResult,
} from "@/lib/admin/data";

export interface VerificationQueueCityOption {
  id: string;
  name: string;
  isActive: boolean;
}

interface VerificationQueueViewProps {
  result: PaginatedAdminResult<AdminVerificationQueueItem>;
  cities: VerificationQueueCityOption[];
  filters: {
    search: string;
    cityId: string;
    decision: VerificationDecision | "all";
  };
  basePath: "/admin/verifications" | "/admin/properties";
  extraParams?: Record<string, string>;
}

function formatSubmissionDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Unknown date";
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

function buildQueueUrl(
  basePath: string,
  params: {
    search?: string;
    cityId?: string;
    decision?: string;
    page?: number;
  },
  extraParams?: Record<string, string>
): string {
  const sp = new URLSearchParams();
  if (extraParams) {
    for (const [k, v] of Object.entries(extraParams)) {
      if (v) sp.set(k, v);
    }
  }
  if (params.decision && params.decision !== "pending") {
    sp.set("decision", params.decision);
  }
  if (params.cityId) {
    sp.set("cityId", params.cityId);
  }
  if (params.search) {
    sp.set("search", params.search);
  }
  if (params.page && params.page > 1) {
    sp.set("page", String(params.page));
  }
  const qs = sp.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

function summarizeChecklist(checklist: Record<string, string>) {
  let passed = 0;
  let failed = 0;
  for (const key of VERIFICATION_CHECKLIST_KEYS) {
    if (checklist[key] === "passed") passed += 1;
    else if (checklist[key] === "failed") failed += 1;
  }
  return {
    passed,
    failed,
    total: VERIFICATION_CHECKLIST_KEYS.length,
  };
}

/**
 * Shared URL-driven Verification Queue view hosted under /admin/verifications and /admin/properties?tab=queue.
 */
export function VerificationQueueView({
  result,
  cities,
  filters,
  basePath,
  extraParams,
}: VerificationQueueViewProps) {
  const hasActiveFilters = Boolean(
    filters.search || filters.cityId || filters.decision !== "pending"
  );

  const resetHref = buildQueueUrl(basePath, {}, extraParams);

  const returnHref = buildQueueUrl(
    basePath,
    {
      search: filters.search,
      cityId: filters.cityId,
      decision: filters.decision,
      page: result.page,
    },
    extraParams
  );

  return (
    <div className="space-y-5">
      {/* URL-driven Filter Controls */}
      <Card>
        <CardContent className="p-4 sm:p-5">
          <form
            method="GET"
            action={basePath}
            className="grid gap-3 md:grid-cols-12 md:items-end"
          >
            {extraParams
              ? Object.entries(extraParams).map(([key, value]) => (
                  <input key={key} type="hidden" name={key} value={value} />
                ))
              : null}

            <div className="md:col-span-5">
              <label
                htmlFor="verification-queue-search"
                className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                Search Listing or Location
              </label>
              <div className="relative mt-1.5">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <input
                  key={`search:${filters.search}`}
                  id="verification-queue-search"
                  name="search"
                  type="search"
                  defaultValue={filters.search}
                  placeholder="Property name, locality, address..."
                  className="h-10 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>
            </div>

            <div className="md:col-span-3">
              <label
                htmlFor="verification-queue-city"
                className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                City
              </label>
              <select
                key={`cityId:${filters.cityId}`}
                id="verification-queue-city"
                name="cityId"
                defaultValue={filters.cityId}
                className="mt-1.5 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">All Cities</option>
                {cities.map((city) => (
                  <option key={city.id} value={city.id}>
                    {city.name}
                    {city.isActive ? "" : " (Inactive)"}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label
                htmlFor="verification-queue-decision"
                className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                Queue Status
              </label>
              <select
                key={`decision:${filters.decision}`}
                id="verification-queue-decision"
                name="decision"
                defaultValue={filters.decision}
                className="mt-1.5 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {ALL_VERIFICATION_DECISIONS.map((decision) => (
                  <option key={decision} value={decision}>
                    {getVerificationDecisionLabel(decision)}
                  </option>
                ))}
                <option value="all">All Decisions</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2 md:col-span-2 md:justify-end">
              <Button type="submit" size="sm" className="h-10 flex-1 md:flex-none">
                Apply
              </Button>
              {hasActiveFilters ? (
                <Button
                  asChild
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-10"
                >
                  <Link href={resetHref} aria-label="Reset filters">
                    <X className="h-4 w-4" aria-hidden="true" />
                    <span className="md:sr-only">Reset</span>
                  </Link>
                </Button>
              ) : null}
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Queue Summary Count */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <p>
          Showing{" "}
          <span className="font-semibold text-foreground">
            {result.items.length}
          </span>{" "}
          of{" "}
          <span className="font-semibold text-foreground">
            {result.totalCount}
          </span>{" "}
          verification submission{result.totalCount === 1 ? "" : "s"}
          {filters.decision !== "all"
            ? ` (${getVerificationDecisionLabel(filters.decision)})`
            : ""}
        </p>
        {filters.decision === "pending" ? (
          <span>Ordered oldest-first (FIFO review queue)</span>
        ) : (
          <span>Ordered newest-first</span>
        )}
      </div>

      {/* Submission Cards */}
      {result.hasError ? (
        <Card>
          <CardContent
            role="alert"
            className="p-6 text-sm text-red-800"
          >
            Verification submissions could not be loaded. Refresh or retry the
            queue; no successful zero count was inferred.
          </CardContent>
        </Card>
      ) : result.items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-3 p-10 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary text-primary">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <h2 className="text-base font-bold text-foreground">
                No matching verification submissions
              </h2>
              <p className="max-w-md text-sm text-muted-foreground">
                {hasActiveFilters
                  ? "No verification records matched your search or filter criteria."
                  : "All submitted properties have been reviewed."}
              </p>
            </div>
            {hasActiveFilters ? (
              <Button asChild variant="outline" size="sm">
                <Link href={resetHref}>Clear filters</Link>
              </Button>
            ) : null}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {result.items.map((item) => {
            const checklistSummary = summarizeChecklist(item.checklist);
            const detailUrl = `/admin/verifications/${item.propertyId}?verificationId=${item.verificationId}&returnTo=${encodeURIComponent(returnHref)}`;

            return (
              <Card key={item.verificationId} className="transition-colors hover:border-primary/40">
                <CardContent className="flex flex-col justify-between gap-4 p-4 sm:p-5 lg:flex-row lg:items-center">
                  <div className="min-w-0 flex-1 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={detailUrl}
                        className="truncate text-base font-bold text-foreground hover:text-primary hover:underline"
                      >
                        {item.property?.title ?? "Untitled Property"}
                      </Link>
                      <AdminVerificationDecisionBadge decision={item.decision} />
                      {item.property ? (
                        <AdminPropertyStatusBadge
                          status={item.property.status}
                          isVerified={item.property.isVerified}
                          archivedAt={item.property.archivedAt}
                        />
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                        <span>
                          {item.property
                            ? `${item.property.locality}, ${item.property.cityName}`
                            : "Location unavailable"}
                        </span>
                      </span>
                      {item.property ? (
                        <span className="inline-flex items-center gap-1 capitalize">
                          <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {item.property.propertyType} ·{" "}
                            {item.property.genderPolicy}
                          </span>
                        </span>
                      ) : null}
                      <span>
                        Submitted {formatSubmissionDate(item.createdAt)}
                        {item.decision === "pending" && Number.isFinite(Date.parse(item.createdAt)) && (
                          <span className="font-medium text-amber-900"> · {formatAdminWaitingTime(item.createdAt)}</span>
                        )}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                        <UserCheck className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                        <span>
                          {item.owner?.hostDisplayName ??
                            item.owner?.fullName ??
                            "Unknown Owner"}
                        </span>
                      </span>
                      {item.owner?.isVerifiedOwner ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                          <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                          Verified Owner
                        </span>
                      ) : null}
                      {item.owner ? (
                        <AdminAccountActiveBadge isActive={item.owner.isActive} />
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pt-0.5 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {item.property?.imageCount ?? 0} photo
                          {(item.property?.imageCount ?? 0) === 1 ? "" : "s"}
                        </span>
                      </span>
                      <span>
                        {item.property?.activeRoomCount ?? 0} active room
                        {(item.property?.activeRoomCount ?? 0) === 1
                          ? ""
                          : "s"}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {item.evidenceCount} evidence file
                          {item.evidenceCount === 1 ? "" : "s"}
                        </span>
                      </span>
                      <span className="rounded-md bg-muted px-2 py-0.5 font-medium text-foreground">
                        Checklist: {checklistSummary.passed}/
                        {checklistSummary.total} passed
                        {checklistSummary.failed > 0
                          ? ` (${checklistSummary.failed} failed)`
                          : ""}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <Button asChild size="sm">
                      <Link href={detailUrl}>Review Submission</Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <AdminPagination
        page={result.page}
        pageSize={result.pageSize}
        totalCount={result.totalCount}
        totalPages={result.totalPages}
        buildHref={(targetPage) =>
          buildQueueUrl(
            basePath,
            {
              search: filters.search,
              cityId: filters.cityId,
              decision: filters.decision,
              page: targetPage,
            },
            extraParams
          )
        }
      />
    </div>
  );
}
