import Link from "next/link";
import {
  ArrowRight,
  Building2,
  Mail,
  Phone,
  Search,
  ShieldCheck,
  Users,
} from "lucide-react";
import { AdminPagination } from "@/components/admin/AdminPagination";
import {
  AdminAccountActiveBadge,
  AdminUserRoleBadge,
} from "@/components/admin/AdminStatusBadge";
import { UserAccountControls } from "@/components/admin/UserAccountControls";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  USER_ACCOUNT_ROLES,
  type UserAccountRole,
} from "@/lib/admin/constants";
import type { AdminUserDirectoryItem, PaginatedAdminResult } from "@/lib/admin/data";
import { formatAdminDate, humanizeEnumLabel } from "@/lib/admin/format";

export type UserActiveFilter =
  | "all"
  | "active"
  | "suspended"
  | "deleted";

interface UserDirectoryViewProps {
  result: PaginatedAdminResult<AdminUserDirectoryItem>;
  filters: {
    search: string;
    role: UserAccountRole | "all";
    status: UserActiveFilter;
    ownerVerified: "all" | "verified" | "standard";
  };
  currentAdminId: string;
  basePath?: string;
}

function buildUserQueryString(
  filters: UserDirectoryViewProps["filters"],
  page: number
): string {
  const qs = new URLSearchParams();
  if (filters.search) qs.set("search", filters.search);
  if (filters.role && filters.role !== "all") qs.set("role", filters.role);
  if (filters.status && filters.status !== "all") {
    qs.set("status", filters.status);
  }
  if (filters.ownerVerified !== "all") {
    qs.set("ownerVerified", filters.ownerVerified);
  }
  if (page > 1) qs.set("page", String(page));
  return qs.toString();
}

export function UserDirectoryView({
  result,
  filters,
  currentAdminId,
  basePath = "/admin/users",
}: UserDirectoryViewProps) {
  const buildHref = (targetPage: number) => {
    const query = buildUserQueryString(filters, targetPage);
    return query ? `${basePath}?${query}` : basePath;
  };

  const currentReturnTo = buildHref(result.page);
  const startIdx =
    result.totalCount === 0 ? 0 : (result.page - 1) * result.pageSize + 1;
  const endIdx = Math.min(result.totalCount, result.page * result.pageSize);
  const hasActiveFilters = Boolean(
    filters.search ||
      filters.role !== "all" ||
      filters.status !== "all" ||
      filters.ownerVerified !== "all"
  );

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="p-4 sm:p-5">
          <form
            method="GET"
            action={basePath}
            className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(220px,2fr)_minmax(115px,1fr)_minmax(115px,1fr)_minmax(140px,1fr)_auto] xl:items-end"
          >
            <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
              <label
                htmlFor="user-dir-search"
                className="block whitespace-nowrap text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                Search Name, Email, or Organization
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <input
                  key={`search:${filters.search}`}
                  id="user-dir-search"
                  name="search"
                  type="search"
                  defaultValue={filters.search}
                  placeholder="Name, email address, or hostel group..."
                  className="h-10 w-full rounded-lg border border-input bg-card pl-9 pr-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="user-dir-role"
                className="block whitespace-nowrap text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                Role
              </label>
              <select
                key={`role:${filters.role}`}
                id="user-dir-role"
                name="role"
                defaultValue={filters.role}
                className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="all">All roles</option>
                {USER_ACCOUNT_ROLES.map((role) => (
                  <option key={role} value={role}>
                    {humanizeEnumLabel(role)}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="user-dir-status"
                className="block whitespace-nowrap text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                Status
              </label>
              <select
                key={`status:${filters.status}`}
                id="user-dir-status"
                name="status"
                defaultValue={filters.status}
                className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="all">All</option>
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
                <option value="deleted">Deleted</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="user-dir-owner-verification"
                className="block whitespace-nowrap text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                Verification
              </label>
              <select
                key={`ownerVerified:${filters.ownerVerified}`}
                id="user-dir-owner-verification"
                name="ownerVerified"
                defaultValue={filters.ownerVerified}
                className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="all">All owners</option>
                <option value="verified">Verified owners</option>
                <option value="standard">Standard owners</option>
              </select>
            </div>

            <div className="flex items-center gap-2 sm:col-span-2 lg:col-span-1 lg:justify-end">
              <Button type="submit" className="h-10 flex-1 whitespace-nowrap px-5 lg:flex-initial">
                Apply
              </Button>
              {hasActiveFilters ? (
                <Button asChild type="button" variant="outline" className="h-10 whitespace-nowrap">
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
          {result.totalCount === 1 ? "account" : "accounts"}
        </p>
        <p className="text-xs">
          Role changes and auth tokens remain locked server-side.
        </p>
      </div>

      {result.hasError ? (
        <Card>
          <CardContent role="alert" className="p-6 text-sm text-red-800">
            User accounts could not be loaded. Refresh to retry; no zero result
            was inferred.
          </CardContent>
        </Card>
      ) : result.items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-3 p-10 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
              <Users className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h2 className="font-display text-lg font-semibold text-foreground">
                No matching user accounts found
              </h2>
              <p className="max-w-md text-sm text-muted-foreground">
                Try adjusting your search query, role filter, or account status
                filter.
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
          <div role="region" aria-label="User directory table" tabIndex={0} className="hidden min-w-0 overflow-x-auto rounded-2xl border border-border bg-card shadow-card focus-visible:hh-keyboard-focus lg:block">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <th className="min-w-[250px] whitespace-nowrap px-4 py-3">Account &amp; Contact</th>
                  <th className="whitespace-nowrap px-4 py-3">Role &amp; Trust</th>
                  <th className="whitespace-nowrap px-4 py-3">Status</th>
                  <th className="whitespace-nowrap px-4 py-3">Joined</th>
                  <th className="whitespace-nowrap px-4 py-3 text-right">Moderation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {result.items.map((item) => {
                  const detailHref = `/admin/users/${item.id}?returnTo=${encodeURIComponent(
                    currentReturnTo
                  )}`;

                  return (
                    <tr
                      key={item.id}
                      className="transition-colors hover:bg-muted/20"
                    >
                      <td className="min-w-[250px] px-4 py-3.5 align-top">
                        <div className="space-y-1">
                          <Link
                            href={detailHref}
                            className="block font-display text-base font-semibold leading-snug text-foreground hover:text-primary hover:underline"
                          >
                            {item.fullName}
                          </Link>
                          <div className="flex flex-col gap-0.5 text-xs text-muted-foreground">
                            <span className="inline-flex items-center gap-1.5 break-all">
                              <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>{item.email}</span>
                            </span>
                            {item.phone ? (
                              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                                <Phone
                                  className="h-3.5 w-3.5 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>{item.phone}</span>
                              </span>
                            ) : null}
                          </div>
                          {item.organizationName ? (
                            <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                              <Building2
                                className="h-3.5 w-3.5 shrink-0"
                                aria-hidden="true"
                              />
                              <span>{item.organizationName}</span>
                            </p>
                          ) : null}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <div className="flex flex-wrap gap-1.5">
                          <AdminUserRoleBadge role={item.role} />
                          {item.role === "owner" && item.isVerifiedOwner ? (
                            <Badge variant="primary" className="gap-1 whitespace-nowrap">
                              <ShieldCheck
                                className="h-3 w-3 shrink-0"
                                aria-hidden="true"
                              />
                              Verified Owner
                            </Badge>
                          ) : null}
                          {item.userType ? (
                            <Badge variant="outline" className="whitespace-nowrap">
                              {humanizeEnumLabel(item.userType)}
                            </Badge>
                          ) : null}
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 align-top">
                        <div className="flex flex-wrap gap-1.5">
                          <AdminAccountActiveBadge isActive={item.isActive} />
                          {item.deletedAt ? (
                            <Badge variant="outline" className="whitespace-nowrap">Soft-Deleted</Badge>
                          ) : null}
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 align-top text-xs tabular-nums text-muted-foreground">
                        {formatAdminDate(item.createdAt)}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 text-right align-top">
                        <div className="flex flex-col items-end gap-2">
                          <UserAccountControls
                            userId={item.id}
                            displayName={item.fullName}
                            role={item.role}
                            isActive={item.isActive}
                            isVerifiedOwner={item.isVerifiedOwner}
                            currentAdminId={currentAdminId}
                            variant="compact"
                          />
                          <Link
                            href={detailHref}
                            className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-primary hover:underline"
                          >
                            <span>View Profile Details</span>
                            <ArrowRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                          </Link>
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
              const detailHref = `/admin/users/${item.id}?returnTo=${encodeURIComponent(
                currentReturnTo
              )}`;

              return (
                <Card key={item.id}>
                  <CardContent className="space-y-3 p-4">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <AdminUserRoleBadge role={item.role} />
                      <AdminAccountActiveBadge isActive={item.isActive} />
                      {item.role === "owner" && item.isVerifiedOwner ? (
                        <Badge variant="primary" className="gap-1">
                          <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                          Verified Owner
                        </Badge>
                      ) : null}
                    </div>

                    <div>
                      <Link
                        href={detailHref}
                        className="font-display text-base font-semibold text-foreground hover:text-primary hover:underline"
                      >
                        {item.fullName}
                      </Link>
                      <p className="mt-1 wrap-anywhere text-xs text-muted-foreground">
                        {item.email}
                      </p>
                      {item.organizationName ? (
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {item.organizationName}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                      <span className="text-xs text-muted-foreground">
                        Joined {formatAdminDate(item.createdAt)}
                      </span>
                      <Button asChild size="sm" variant="outline">
                        <Link href={detailHref}>View Details</Link>
                      </Button>
                    </div>

                    <UserAccountControls
                      userId={item.id}
                      displayName={item.fullName}
                      role={item.role}
                      isActive={item.isActive}
                      isVerifiedOwner={item.isVerifiedOwner}
                      currentAdminId={currentAdminId}
                      variant="compact"
                    />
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
