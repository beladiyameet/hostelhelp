import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  GraduationCap,
  Lock,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  ShieldAlert,
  ShieldCheck,
  User,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { CopyRecordIdButton } from "@/components/admin/CopyRecordIdButton";
import {
  AdminAccountActiveBadge,
  AdminPropertyStatusBadge,
  AdminUserRoleBadge,
} from "@/components/admin/AdminStatusBadge";
import { UserAccountControls } from "@/components/admin/UserAccountControls";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { getAdminOverviewStats, getAdminUserDetail } from "@/lib/admin/data";
import {
  formatAdminDate,
  formatAdminDateTime,
  getAdminSidebarBadges,
  humanizeEnumLabel,
  sanitizeAdminReturnPath,
} from "@/lib/admin/format";
import { requireRole } from "@/lib/auth/session";

interface AdminUserDetailPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ returnTo?: string }>;
}

async function AdminUserDetailContent({
  params,
  searchParams,
}: AdminUserDetailPageProps) {
  const { id } = await params;
  const { returnTo } = await searchParams;
  const admin = await requireRole(["admin"], `/admin/users/${id}`);

  const [detail, stats] = await Promise.all([
    getAdminUserDetail(id),
    getAdminOverviewStats({ lite: true }),
  ]);

  if (!detail) {
    notFound();
  }

  const backHref = sanitizeAdminReturnPath(returnTo, "/admin/users");
  const target = detail.user;
  const isSelf = target.id === admin.id;

  return (
    <AdminShell
      user={admin}
      activeNav="users"
      title={target.fullName}
      description={`${target.email} • Joined ${formatAdminDate(target.createdAt)}`}
      badges={getAdminSidebarBadges(stats)}
      actions={
        <>
          <Button asChild variant="outline" size="sm">
            <Link href={backHref}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to User Directory</span>
            </Link>
          </Button>
          <CopyRecordIdButton recordId={target.id} />
        </>
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        <AdminUserRoleBadge role={target.role} />
        <AdminAccountActiveBadge isActive={target.isActive} />
        {target.role === "owner" && target.isVerifiedOwner ? (
          <Badge variant="primary" className="gap-1">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Verified Owner</span>
          </Badge>
        ) : null}
        {target.userType ? (
          <Badge variant="outline">{humanizeEnumLabel(target.userType)}</Badge>
        ) : null}
        {isSelf ? (
          <Badge variant="outline" className="gap-1">
            <Lock className="h-3 w-3" aria-hidden="true" />
            <span>Your Admin Account</span>
          </Badge>
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <User className="h-4 w-4 text-primary" aria-hidden="true" />
                <h2 className="font-display text-lg font-semibold text-foreground">
                  Account Profile Details
                </h2>
              </div>
            </CardHeader>
            <CardContent className="grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Email & Phone
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-foreground">
                  <Mail
                    className="h-4 w-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <span>{target.email}</span>
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{target.phone ?? "No phone number recorded"}</span>
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Display Identity & Organization
                </p>
                <p className="mt-1 font-medium text-foreground">
                  {target.hostDisplayName || target.displayName}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Organization: {target.organizationName ?? "None"}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Location & Campus Context
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-foreground">
                  <MapPin
                    className="h-4 w-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <span>{detail.cityName ?? "No preferred city set"}</span>
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                  <GraduationCap
                    className="h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{detail.collegeName ?? "No linked campus"}</span>
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Account Timestamps (IST)
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Joined: {formatAdminDateTime(target.createdAt)}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Updated: {formatAdminDateTime(target.updatedAt)}
                </p>
                {target.deletedAt ? (
                  <p className="mt-0.5 text-xs text-amber-700">
                    Deleted at: {formatAdminDateTime(target.deletedAt)}
                  </p>
                ) : null}
                <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                  ID: {target.id}
                </p>
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                  <span>Listings Owned</span>
                  <Building2 className="h-4 w-4 text-primary" aria-hidden="true" />
                </div>
                <p className="mt-2 font-display text-2xl font-bold text-foreground">
                  {detail.stats.propertyCount}
                </p>
                <p className="text-xs text-muted-foreground">
                  {detail.stats.approvedPropertyCount} live approved
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                  <span>Inquiries Sent</span>
                  <MessageSquare
                    className="h-4 w-4 text-primary"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-2 font-display text-2xl font-bold text-foreground">
                  {detail.stats.inquiriesSentCount}
                </p>
                <p className="text-xs text-muted-foreground">As seeker</p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                  <span>Inquiries Received</span>
                  <MessageSquare
                    className="h-4 w-4 text-primary"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-2 font-display text-2xl font-bold text-foreground">
                  {detail.stats.inquiriesReceivedCount}
                </p>
                <p className="text-xs text-muted-foreground">As owner</p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                  <span>Active Reports</span>
                  <ShieldAlert
                    className="h-4 w-4 text-primary"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-2 font-display text-2xl font-bold text-foreground">
                  {detail.stats.openReportsAgainstOwnedCount}
                </p>
                <p className="text-xs text-muted-foreground">On owned listings</p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Building2
                    className="h-4 w-4 text-primary"
                    aria-hidden="true"
                  />
                  <h2 className="font-display text-lg font-semibold text-foreground">
                    Owned Properties ({detail.ownedProperties.length})
                  </h2>
                </div>
                {detail.ownedProperties.length > 0 ? (
                  <span className="text-xs text-muted-foreground">
                    Up to 20 most recently updated
                  </span>
                ) : null}
              </div>
            </CardHeader>
            <CardContent>
              {detail.ownedProperties.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-muted/30 p-6 text-center text-sm text-muted-foreground">
                  This account does not own any registered hostel or PG listings.
                </div>
              ) : (
                <div className="space-y-3">
                  {detail.ownedProperties.map((prop) => (
                    <div
                      key={prop.id}
                      className="flex flex-col gap-3 rounded-xl border border-border bg-background/50 p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/admin/properties/${prop.id}?returnTo=${encodeURIComponent(
                              `/admin/users/${target.id}`
                            )}`}
                            className="font-display text-base font-semibold text-foreground hover:text-primary hover:underline"
                          >
                            {prop.title}
                          </Link>
                          <AdminPropertyStatusBadge status={prop.status} />
                          {prop.archivedAt ? (
                            <Badge variant="outline">Archived</Badge>
                          ) : (
                            <Badge
                              variant={prop.isAvailable ? "primary" : "outline"}
                            >
                              {prop.isAvailable ? "Available" : "Paused"}
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {prop.locality}, {prop.cityName} •{" "}
                          {humanizeEnumLabel(prop.propertyType)} • Updated{" "}
                          {formatAdminDate(prop.updatedAt)}
                        </p>
                      </div>

                      <Button asChild size="sm" variant="outline">
                        <Link
                          href={`/admin/properties/${prop.id}?returnTo=${encodeURIComponent(
                            `/admin/users/${target.id}`
                          )}`}
                        >
                          Manage Listing
                        </Link>
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <UserAccountControls
            userId={target.id}
            displayName={target.fullName}
            role={target.role}
            isActive={target.isActive}
            isVerifiedOwner={target.isVerifiedOwner}
            currentAdminId={admin.id}
            variant="panel"
          />

          <Card>
            <CardHeader className="pb-2">
              <h2 className="font-display text-base font-semibold text-foreground">
                Security & Audit Boundaries
              </h2>
            </CardHeader>
            <CardContent className="space-y-2 text-xs leading-relaxed text-muted-foreground">
              <p>
                Account moderation updates PostgreSQL profile state via
                protected database RPCs first and synchronizes Supabase Auth
                login bans server-side.
              </p>
              <p>
                If Auth synchronization reports a partial failure, retry the
                operation after verifying network/Auth service availability.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </AdminShell>
  );
}

export default function AdminUserDetailPage(props: AdminUserDetailPageProps) {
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
      <AdminUserDetailContent
        params={props.params}
        searchParams={props.searchParams}
      />
    </Suspense>
  );
}
