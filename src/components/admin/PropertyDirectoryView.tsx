import Link from "next/link";
import {
  ArrowRight,
  BedDouble,
  Building2,
  MapPin,
  Search,
  ShieldCheck,
} from "lucide-react";
import { AdminPagination } from "@/components/admin/AdminPagination";
import {
  AdminPropertyStatusBadge,
  AdminVerificationDecisionBadge,
} from "@/components/admin/AdminStatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  PROPERTY_LIFECYCLE_STATUSES,
  type PropertyLifecycleStatus,
} from "@/lib/admin/constants";
import type {
  AdminPropertyDirectoryItem,
  PaginatedAdminResult,
} from "@/lib/admin/data";
import { formatAdminDate, humanizeEnumLabel } from "@/lib/admin/format";

interface PropertyDirectoryViewProps {
  result: PaginatedAdminResult<AdminPropertyDirectoryItem>;
  cities: { id: string; name: string; isActive: boolean }[];
  filters: {
    search: string;
    cityId: string;
    status: PropertyLifecycleStatus | "all";
    ownerSearch: string;
    archived: "all" | "active" | "archived";
    visibility: "all" | "public" | "private";
    fromDate: string;
    toDate: string;
    sort: "updated" | "created" | "title";
  };
  basePath?: string;
}

function buildDirectoryQueryString(
  filters: PropertyDirectoryViewProps["filters"],
  page: number
): string {
  const qs = new URLSearchParams();
  if (filters.search) qs.set("search", filters.search);
  if (filters.cityId) qs.set("cityId", filters.cityId);
  if (filters.status && filters.status !== "all") {
    qs.set("status", filters.status);
  }
  if (filters.ownerSearch) qs.set("owner", filters.ownerSearch);
  if (filters.archived !== "all") qs.set("archived", filters.archived);
  if (filters.visibility !== "all")
    qs.set("visibility", filters.visibility);
  if (filters.fromDate) qs.set("fromDate", filters.fromDate);
  if (filters.toDate) qs.set("toDate", filters.toDate);
  if (filters.sort !== "updated") qs.set("sort", filters.sort);
  if (page > 1) qs.set("page", String(page));
  return qs.toString();
}

export function PropertyDirectoryView({
  result,
  cities,
  filters,
  basePath = "/admin/properties",
}: PropertyDirectoryViewProps) {
  const buildHref = (targetPage: number) => {
    const query = buildDirectoryQueryString(filters, targetPage);
    return query ? `${basePath}?${query}` : basePath;
  };

  const currentReturnTo = buildHref(result.page);
  const startIdx =
    result.totalCount === 0 ? 0 : (result.page - 1) * result.pageSize + 1;
  const endIdx = Math.min(result.totalCount, result.page * result.pageSize);
  const hasActiveFilters = Boolean(
    filters.search ||
      filters.cityId ||
      filters.status !== "all" ||
      filters.ownerSearch ||
      filters.archived !== "all" ||
      filters.visibility !== "all" ||
      filters.fromDate ||
      filters.toDate ||
      filters.sort !== "updated"
  );

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="p-4 sm:p-5">
          <form
            method="GET"
            action={basePath}
            className="grid gap-3 md:grid-cols-12 md:items-end"
          >
            <div className="space-y-1.5 md:col-span-4">
              <label
                htmlFor="property-dir-search"
                className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                Search Listing or Locality
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <input
                  key={`search:${filters.search}`}
                  id="property-dir-search"
                  name="search"
                  type="search"
                  defaultValue={filters.search}
                  placeholder="Title, locality, address, or slug..."
                  className="h-10 w-full rounded-lg border border-input bg-card pl-9 pr-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>
            </div>

            <div className="space-y-1.5 md:col-span-3">
              <label
                htmlFor="property-dir-status"
                className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                Lifecycle Status
              </label>
              <select
                key={`status:${filters.status}`}
                id="property-dir-status"
                name="status"
                defaultValue={filters.status}
                className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="all">All statuses</option>
                {PROPERTY_LIFECYCLE_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {humanizeEnumLabel(status)}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5 md:col-span-3">
              <label
                htmlFor="property-dir-owner"
                className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                Owner Name / Email
              </label>
              <input
                id="property-dir-owner"
                name="owner"
                type="search"
                defaultValue={filters.ownerSearch}
                placeholder="Host brand, name or email"
                className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm"
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <label
                htmlFor="property-dir-archived"
                className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                Archive
              </label>
              <select
                id="property-dir-archived"
                name="archived"
                defaultValue={filters.archived}
                className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm"
              >
                <option value="all">All</option>
                <option value="active">Not archived</option>
                <option value="archived">Archived</option>
              </select>
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <label
                htmlFor="property-dir-visibility"
                className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                Visibility
              </label>
              <select
                id="property-dir-visibility"
                name="visibility"
                defaultValue={filters.visibility}
                className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm"
              >
                <option value="all">All visibility</option>
                <option value="public">Approved and enabled</option>
                <option value="private">Offline or unapproved</option>
              </select>
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <label
                htmlFor="property-dir-from"
                className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                Updated From
              </label>
              <input
                id="property-dir-from"
                name="fromDate"
                type="date"
                defaultValue={filters.fromDate}
                className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm"
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <label
                htmlFor="property-dir-to"
                className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                Updated To
              </label>
              <input
                id="property-dir-to"
                name="toDate"
                type="date"
                defaultValue={filters.toDate}
                className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm"
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <label
                htmlFor="property-dir-sort"
                className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                Sort
              </label>
              <select
                id="property-dir-sort"
                name="sort"
                defaultValue={filters.sort}
                className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm"
              >
                <option value="updated">Recently updated</option>
                <option value="created">Newest created</option>
                <option value="title">Title A–Z</option>
              </select>
            </div>

            <div className="space-y-1.5 md:col-span-3">
              <label
                htmlFor="property-dir-city"
                className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                City
              </label>
              <select
                key={`cityId:${filters.cityId}`}
                id="property-dir-city"
                name="cityId"
                defaultValue={filters.cityId}
                className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">All cities</option>
                {cities.map((city) => (
                  <option key={city.id} value={city.id}>
                    {city.name}
                    {city.isActive ? "" : " (inactive)"}
                  </option>
                ))}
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
          {result.totalCount === 1 ? "property" : "properties"}
        </p>
        <p className="text-xs">
          Verification approvals remain isolated in{" "}
          <Link
            href="/admin/properties?tab=queue"
            className="font-semibold text-primary hover:underline"
          >
            Verification Queue
          </Link>
          .
        </p>
      </div>

      {result.hasError ? (
        <Card>
          <CardContent role="alert" className="p-6 text-sm text-red-800">
            Property records could not be loaded. Refresh to retry; no zero
            result was inferred.
          </CardContent>
        </Card>
      ) : result.items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-3 p-10 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
              <Building2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h2 className="font-display text-lg font-semibold text-foreground">
                No matching properties found
              </h2>
              <p className="max-w-md text-sm text-muted-foreground">
                No listings matched the selected search or lifecycle filters.
                Reset your filters to view all registered hostels and PGs.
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
          <div role="region" aria-label="Property directory table" tabIndex={0} className="hidden min-w-0 overflow-x-auto rounded-2xl border border-border bg-card shadow-card focus-visible:hh-keyboard-focus lg:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <th className="px-4 py-3">Property & Location</th>
                  <th className="px-4 py-3">Owner</th>
                  <th className="px-4 py-3">Lifecycle & Visibility</th>
                  <th className="px-4 py-3">Inventory</th>
                  <th className="px-4 py-3">Updated</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {result.items.map((item) => {
                  const detailHref = `/admin/properties/${item.id}?returnTo=${encodeURIComponent(
                    currentReturnTo
                  )}`;
                  const verificationHref = `/admin/verifications/${item.id}?verificationId=${item.latestVerificationId ?? ""}&returnTo=${encodeURIComponent(
                    currentReturnTo
                  )}`;

                  return (
                    <tr
                      key={item.id}
                      className="transition-colors hover:bg-muted/20"
                    >
                      <td className="px-4 py-3.5 align-top">
                        <div className="space-y-1">
                          <Link
                            href={detailHref}
                            className="font-display text-base font-semibold text-foreground hover:text-primary hover:underline"
                          >
                            {item.title}
                          </Link>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                              {item.locality}, {item.cityName}
                            </span>
                            <span>•</span>
                            <span className="capitalize">{item.propertyType}</span>
                            <span>•</span>
                            <span>{humanizeEnumLabel(item.genderPolicy)}</span>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        {item.owner ? (
                          <div className="space-y-1">
                            <Link
                              href={`/admin/users/${item.owner.id}`}
                              className="font-medium text-foreground hover:text-primary hover:underline"
                            >
                              {item.owner.hostDisplayName ||
                                item.owner.displayName}
                            </Link>
                            {item.owner.isVerifiedOwner ? (
                              <div>
                                <Badge variant="primary" className="gap-1">
                                  <ShieldCheck
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
                                  Verified Owner
                                </Badge>
                              </div>
                            ) : (
                              <p className="text-xs text-muted-foreground">
                                Standard Owner
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            Unknown owner
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <div className="flex flex-wrap gap-1.5">
                          <AdminPropertyStatusBadge status={item.status} />
                          {item.archivedAt ? (
                            <Badge variant="outline">Archived</Badge>
                          ) : (
                            <Badge
                              variant={item.isAvailable ? "primary" : "outline"}
                            >
                              {item.isAvailable ? "Live Available" : "Paused"}
                            </Badge>
                          )}
                          {item.latestVerificationDecision ? (
                            <AdminVerificationDecisionBadge
                              decision={item.latestVerificationDecision}
                            />
                          ) : null}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <div className="space-y-0.5 text-xs text-muted-foreground">
                          <p className="font-medium text-foreground">
                            {item.roomCount}{" "}
                            {item.roomCount === 1 ? "room option" : "room options"}
                          </p>
                          <p>
                            {item.availableBeds} / {item.totalBeds} beds open •{" "}
                            {item.imageCount} photos
                          </p>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top text-xs text-muted-foreground">
                        {formatAdminDate(item.updatedAt)}
                      </td>

                      <td className="px-4 py-3.5 text-right align-top">
                        <div className="flex flex-col items-end gap-1.5">
                          <Button asChild size="sm" variant="default">
                            <Link href={detailHref}>
                              <span>Manage</span>
                              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </Link>
                          </Button>
                          {item.latestVerificationId ? (
                            <Link
                              href={verificationHref}
                              className="text-xs font-medium text-primary hover:underline"
                            >
                              Verification workspace
                            </Link>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:hidden">
            {result.items.map((item) => {
              const detailHref = `/admin/properties/${item.id}?returnTo=${encodeURIComponent(
                currentReturnTo
              )}`;
              const verificationHref = `/admin/verifications/${item.id}?verificationId=${item.latestVerificationId ?? ""}&returnTo=${encodeURIComponent(
                currentReturnTo
              )}`;

              return (
                <Card key={item.id}>
                  <CardContent className="space-y-3 p-4">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <AdminPropertyStatusBadge status={item.status} />
                      {item.archivedAt ? (
                        <Badge variant="outline">Archived</Badge>
                      ) : (
                        <Badge
                          variant={item.isAvailable ? "primary" : "outline"}
                        >
                          {item.isAvailable ? "Live Available" : "Paused"}
                        </Badge>
                      )}
                      {item.latestVerificationDecision ? (
                        <AdminVerificationDecisionBadge
                          decision={item.latestVerificationDecision}
                        />
                      ) : null}
                    </div>

                    <div>
                      <Link
                        href={detailHref}
                        className="font-display text-base font-semibold text-foreground hover:text-primary hover:underline"
                      >
                        {item.title}
                      </Link>
                      <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                        <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          {item.locality}, {item.cityName} •{" "}
                          {humanizeEnumLabel(item.propertyType)}
                        </span>
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-muted/30 p-3 text-xs">
                      <div>
                        <p className="text-muted-foreground">Owner</p>
                        <p className="mt-0.5 font-medium text-foreground">
                          {item.owner
                            ? item.owner.hostDisplayName || item.owner.displayName
                            : "Unknown"}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Availability</p>
                        <p className="mt-0.5 inline-flex items-center gap-1 font-medium text-foreground">
                          <BedDouble className="h-3.5 w-3.5" aria-hidden="true" />
                          {item.availableBeds}/{item.totalBeds} beds ({item.roomCount}{" "}
                          rooms)
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span className="text-xs text-muted-foreground">
                        Updated {formatAdminDate(item.updatedAt)}
                      </span>
                      <div className="flex items-center gap-2">
                        {item.latestVerificationId ? (
                          <Button asChild size="sm" variant="outline">
                            <Link href={verificationHref}>Verification</Link>
                          </Button>
                        ) : null}
                        <Button asChild size="sm">
                          <Link href={detailHref}>Manage</Link>
                        </Button>
                      </div>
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
