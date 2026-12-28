import { Suspense } from "react";
import Link from "next/link";
import AdminReportNotFound from "./not-found";
import {
  ArrowLeft,
  Building2,
  ClipboardList,
  ExternalLink,
  Flag,
  MapPin,
  User,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import {
  AdminAccountActiveBadge,
  AdminPropertyStatusBadge,
  AdminReportStatusBadge,
  AdminUserRoleBadge,
  getReportReasonLabel,
} from "@/components/admin/AdminStatusBadge";
import { ReportModerationActions } from "@/components/admin/ReportModerationActions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { getAdminOverviewStats, getAdminReportDetail } from "@/lib/admin/data";
import {
  formatAdminDateTime,
  getAdminSidebarBadges,
  humanizeEnumLabel,
  sanitizeAdminReturnPath,
} from "@/lib/admin/format";
import { requireRole } from "@/lib/auth/session";

interface AdminReportDetailPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ returnTo?: string }>;
}

async function AdminReportDetailContent({
  params,
  searchParams,
}: AdminReportDetailPageProps) {
  const { id } = await params;
  const { returnTo } = await searchParams;
  const user = await requireRole(["admin"], `/admin/reports/${id}`);

  const [detail, stats] = await Promise.all([
    getAdminReportDetail(id),
    getAdminOverviewStats({ lite: true }),
  ]);

  if (!detail) {
    return <AdminReportNotFound />;
  }

  const backHref = sanitizeAdminReturnPath(returnTo, "/admin/reports");

  return (
    <AdminShell
      user={user}
      activeNav="reports"
      title={getReportReasonLabel(detail.reason)}
      description={`Report submitted on ${formatAdminDateTime(detail.createdAt)} • ${detail.propertyTitle ?? "Listing"}`}
      badges={getAdminSidebarBadges(stats)}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href={backHref}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Reports</span>
            </Link>
          </Button>
          {detail.property ? (
            <Button asChild variant="secondary" size="sm">
              <Link
                href={`/admin/properties/${detail.property.id}?returnTo=${encodeURIComponent(
                  `/admin/reports/${detail.id}`
                )}`}
              >
                <Building2 className="h-4 w-4" aria-hidden="true" />
                <span>Inspect Property</span>
              </Link>
            </Button>
          ) : null}
        </div>
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        <AdminReportStatusBadge status={detail.status} />
        <Badge variant="outline">{getReportReasonLabel(detail.reason)}</Badge>
        <Badge variant="outline">
          {detail.propertyReportCount}{" "}
          {detail.propertyReportCount === 1
            ? "total report on listing"
            : "total reports on listing"}
        </Badge>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Flag className="h-4 w-4 text-primary" aria-hidden="true" />
                <h2 className="font-display text-lg font-semibold text-foreground">
                  Report Details
                </h2>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 text-sm sm:grid-cols-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Report Category
                  </p>
                  <p className="mt-1 font-medium text-foreground">
                    {getReportReasonLabel(detail.reason)}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Current Status
                  </p>
                  <div className="mt-1">
                    <AdminReportStatusBadge status={detail.status} />
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Submitted (IST)
                  </p>
                  <p className="mt-1 text-foreground">
                    {formatAdminDateTime(detail.createdAt)}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Last Updated (IST)
                  </p>
                  <p className="mt-1 text-foreground">
                    {formatAdminDateTime(detail.updatedAt)}
                  </p>
                </div>
              </div>

              <div className="border-t border-border pt-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Reporter Description
                </p>
                {detail.details ? (
                  <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-foreground">
                    {detail.details}
                  </p>
                ) : (
                  <p className="mt-1.5 text-sm italic text-muted-foreground">
                    No additional written description was submitted with this
                    report.
                  </p>
                )}
              </div>

              <p className="border-t border-border pt-3 font-mono text-[11px] text-muted-foreground">
                Report ID: {detail.id}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-primary" aria-hidden="true" />
                <h2 className="font-display text-lg font-semibold text-foreground">
                  Reported Listing
                </h2>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {detail.property ? (
                <>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1">
                      <Link
                        href={`/admin/properties/${detail.property.id}?returnTo=${encodeURIComponent(
                          `/admin/reports/${detail.id}`
                        )}`}
                        className="font-display text-lg font-semibold text-foreground hover:text-primary hover:underline"
                      >
                        {detail.property.title}
                      </Link>
                      <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                        <MapPin
                          className="h-4 w-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>
                          {detail.property.locality}, {detail.property.cityName} •{" "}
                          {humanizeEnumLabel(detail.property.propertyType)} •{" "}
                          {humanizeEnumLabel(detail.property.genderPolicy)}
                        </span>
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <AdminPropertyStatusBadge
                        status={detail.property.status}
                        isVerified={detail.property.isVerified}
                        archivedAt={detail.property.archivedAt}
                      />
                      {!detail.property.archivedAt ? (
                        <Badge
                          variant={
                            detail.property.isAvailable ? "primary" : "outline"
                          }
                        >
                          {detail.property.isAvailable
                            ? "Live Available"
                            : "Availability Paused"}
                        </Badge>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3 text-xs text-muted-foreground">
                    <span>
                      Host:{" "}
                      <span className="font-medium text-foreground">
                        {detail.property.ownerDisplayName ?? "Property Owner"}
                      </span>
                    </span>
                    <div className="flex flex-wrap gap-2">
                      <Button asChild size="sm" variant="outline">
                        <Link
                          href={`/admin/properties/${detail.property.id}?returnTo=${encodeURIComponent(
                            `/admin/reports/${detail.id}`
                          )}`}
                        >
                          Open in Property Management
                        </Link>
                      </Button>
                      {detail.property.status === "approved" &&
                      !detail.property.archivedAt ? (
                        <Button asChild size="sm" variant="outline">
                          <Link
                            href={`/properties/${detail.property.id}`}
                            target="_blank"
                          >
                            <span>Public Page</span>
                            <ExternalLink
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          </Link>
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Reported property details could not be retrieved. Property ID:{" "}
                  <span className="font-mono">{detail.propertyId}</span>
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <ClipboardList
                  className="h-4 w-4 text-primary"
                  aria-hidden="true"
                />
                <h2 className="font-display text-lg font-semibold text-foreground">
                  Existing Moderation Audit
                </h2>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-muted-foreground">Assigned Reviewer</span>
                <span className="font-medium text-foreground">
                  {detail.reviewerDisplayName ?? "Not yet reviewed"}
                </span>
              </div>

              <div className="border-t border-border pt-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Moderation Notes
                </p>
                {detail.resolutionNotes ? (
                  <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-foreground">
                    {detail.resolutionNotes}
                  </p>
                ) : (
                  <p className="mt-1.5 text-sm italic text-muted-foreground">
                    No moderation notes recorded yet.
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <ReportModerationActions
            reportId={detail.id}
            currentStatus={detail.status}
            existingNotes={detail.resolutionNotes}
            reviewerDisplayName={detail.reviewerDisplayName}
          />

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <User className="h-4 w-4 text-primary" aria-hidden="true" />
                <h2 className="font-display text-lg font-semibold text-foreground">
                  Reporter Summary
                </h2>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {detail.reporterId ? (
                <>
                  <div>
                    <p className="font-display text-base font-semibold text-foreground">
                      {detail.reporterDisplayName ?? "Registered User"}
                    </p>
                    <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                      User ID: {detail.reporterId}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {detail.reporterRole ? (
                      <AdminUserRoleBadge role={detail.reporterRole} />
                    ) : null}
                    {typeof detail.reporterIsActive === "boolean" ? (
                      <AdminAccountActiveBadge
                        isActive={detail.reporterIsActive}
                      />
                    ) : null}
                  </div>

                  <Button asChild size="sm" variant="outline" className="w-full">
                    <Link
                      href={`/admin/users/${detail.reporterId}?returnTo=${encodeURIComponent(
                        `/admin/reports/${detail.id}`
                      )}`}
                    >
                      Inspect Reporter Account
                    </Link>
                  </Button>
                </>
              ) : (
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Submitted by a retired or deleted account. No personal account
                  record remains linked.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AdminShell>
  );
}

export default function AdminReportDetailPage(
  props: AdminReportDetailPageProps
) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background p-6 lg:pl-72">
          <div className="mx-auto max-w-7xl space-y-6">
            <div className="h-24 animate-pulse rounded-2xl border border-border bg-card" />
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div className="h-96 animate-pulse rounded-2xl border border-border bg-card lg:col-span-2" />
              <div className="h-80 animate-pulse rounded-2xl border border-border bg-card" />
            </div>
          </div>
        </div>
      }
    >
      <AdminReportDetailContent
        params={props.params}
        searchParams={props.searchParams}
      />
    </Suspense>
  );
}
