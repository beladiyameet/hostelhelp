import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  BedDouble,
  Building2,
  ExternalLink,
  ImageIcon,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  Star,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { CopyRecordIdButton } from "@/components/admin/CopyRecordIdButton";
import {
  AdminAccountActiveBadge,
  AdminPropertyStatusBadge,
  AdminVerificationDecisionBadge,
} from "@/components/admin/AdminStatusBadge";
import { PropertyModerationActions } from "@/components/admin/PropertyModerationActions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { getAdminOverviewStats, getAdminPropertyDetail } from "@/lib/admin/data";
import {
  formatAdminDateTime,
  formatInr,
  getAdminSidebarBadges,
  humanizeEnumLabel,
  sanitizeAdminReturnPath,
} from "@/lib/admin/format";
import { requireRole } from "@/lib/auth/session";

interface AdminPropertyDetailPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ returnTo?: string }>;
}

async function AdminPropertyDetailContent({
  params,
  searchParams,
}: AdminPropertyDetailPageProps) {
  const { id } = await params;
  const { returnTo } = await searchParams;
  const user = await requireRole(["admin"], `/admin/properties/${id}`);

  const [detail, stats] = await Promise.all([
    getAdminPropertyDetail(id),
    getAdminOverviewStats({ lite: true }),
  ]);

  if (!detail) {
    notFound();
  }

  const backHref = sanitizeAdminReturnPath(returnTo, "/admin/properties");
  const verificationHref = `/admin/verifications/${detail.property.id}?returnTo=${encodeURIComponent(
    `/admin/properties/${detail.property.id}`
  )}`;

  const totalBeds = detail.rooms
    .filter((r) => !r.archivedAt)
    .reduce((acc, r) => acc + r.totalBeds, 0);
  const availableBeds = detail.rooms
    .filter((r) => !r.archivedAt && r.isAvailable)
    .reduce((acc, r) => acc + r.availableBeds, 0);
  const publicEligible =
    detail.property.status === "approved" &&
    detail.property.isAvailable &&
    !detail.property.archivedAt &&
    detail.rooms.some(
      (room) =>
        !room.archivedAt && room.isAvailable && room.availableBeds > 0
    );

  return (
    <AdminShell
      user={user}
      activeNav="properties"
      title={detail.property.title}
      description={`${detail.property.locality}, ${detail.property.cityName} • ${humanizeEnumLabel(detail.property.propertyType)} • ${humanizeEnumLabel(detail.property.genderPolicy)}`}
      badges={getAdminSidebarBadges(stats)}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href={backHref}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Directory</span>
            </Link>
          </Button>
          <Button asChild variant="secondary" size="sm">
            <Link href={verificationHref}>
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>Verification Workspace</span>
            </Link>
          </Button>
          {publicEligible ? (
            <Button asChild variant="outline" size="sm">
              <Link href={`/properties/${detail.property.id}`} target="_blank">
                <span>Public Listing</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Button>
          ) : null}
          <CopyRecordIdButton recordId={detail.property.id} />
          {!publicEligible && <span className="max-w-60 text-xs text-muted-foreground">{detail.property.archivedAt ? "Archived listing" : detail.property.status !== "approved" ? "Approval required for public display" : !detail.property.isAvailable ? "Listing availability paused" : "No active room with available beds"}</span>}
        </div>
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        <AdminPropertyStatusBadge status={detail.property.status} />
        {detail.property.isVerified ? (
          <Badge variant="primary" className="gap-1">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Verified Listing</span>
          </Badge>
        ) : null}
        {detail.property.archivedAt ? (
          <Badge variant="outline">Archived</Badge>
        ) : (
          <Badge
            variant={detail.property.isAvailable ? "primary" : "outline"}
          >
            {detail.property.isAvailable
              ? "Live Available"
              : "Availability Paused"}
          </Badge>
        )}
        <Badge variant="outline">
          {availableBeds} / {totalBeds} Beds Available
        </Badge>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-primary" aria-hidden="true" />
                <h2 className="font-display text-lg font-semibold text-foreground">
                  Property Profile & Location
                </h2>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 text-sm sm:grid-cols-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Full Address
                  </p>
                  <p className="mt-1 flex items-start gap-1.5 text-foreground">
                    <MapPin
                      className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <span>
                      {detail.property.addressLine}, {detail.property.locality},{" "}
                      {detail.property.cityName}, {detail.property.cityState}
                      {detail.property.postalCode
                        ? ` - ${detail.property.postalCode}`
                        : ""}
                    </span>
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Campus & Landmark
                  </p>
                  <p className="mt-1 text-foreground">
                    {detail.property.collegeName
                      ? `Near ${detail.property.collegeName}`
                      : "No campus linked"}
                  </p>
                  {detail.property.nearbyLandmark ? (
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Landmark: {detail.property.nearbyLandmark}
                    </p>
                  ) : null}
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Listing Metadata
                  </p>
                  <p className="mt-1 text-foreground">
                    Slug:{" "}
                    <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">
                      {detail.property.slug}
                    </code>
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    ID: <span className="font-mono">{detail.property.id}</span>
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Lifecycle Timestamps (IST)
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Created: {formatAdminDateTime(detail.property.createdAt)}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Updated: {formatAdminDateTime(detail.property.updatedAt)}
                  </p>
                  {detail.property.publishedAt ? (
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Published: {formatAdminDateTime(detail.property.publishedAt)}
                    </p>
                  ) : null}
                  {detail.property.archivedAt ? (
                    <p className="mt-0.5 text-xs text-amber-700">
                      Archived: {formatAdminDateTime(detail.property.archivedAt)}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="border-t border-border pt-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Listing Description
                </p>
                <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-foreground">
                  {detail.property.description}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BedDouble
                    className="h-4 w-4 text-primary"
                    aria-hidden="true"
                  />
                  <h2 className="font-display text-lg font-semibold text-foreground">
                    Room Options ({detail.rooms.length})
                  </h2>
                </div>
                <span className="text-xs text-muted-foreground">
                  {availableBeds} of {totalBeds} active beds open
                </span>
              </div>
            </CardHeader>
            <CardContent>
              {detail.rooms.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-muted/30 p-6 text-center text-sm text-muted-foreground">
                  No room options configured for this listing.
                </div>
              ) : (
                <div className="space-y-3">
                  {detail.rooms.map((room) => (
                    <div
                      key={room.id}
                      className="flex flex-col gap-3 rounded-xl border border-border bg-background/50 p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-semibold text-foreground">
                            {room.label}
                          </h3>
                          {room.archivedAt ? (
                            <Badge variant="outline">Archived</Badge>
                          ) : (
                            <Badge
                              variant={room.isAvailable ? "primary" : "outline"}
                            >
                              {room.isAvailable ? "Available" : "Full / Paused"}
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {humanizeEnumLabel(room.roomType)} •{" "}
                          {room.sharingCapacity} sharing •{" "}
                          {room.isAc ? "AC" : "Non-AC"} •{" "}
                          {room.hasAttachedBath
                            ? "Attached Bath"
                            : "Shared Bath"}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-4 text-sm sm:text-right">
                        <div>
                          <p className="font-semibold text-foreground">
                            {formatInr(room.monthlyRentInr)} / mo
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Deposit: {formatInr(room.securityDepositInr)}
                          </p>
                        </div>
                        <div className="rounded-lg border border-border bg-card px-3 py-1.5 text-xs">
                          <span className="font-semibold text-foreground">
                            {room.availableBeds}
                          </span>{" "}
                          / {room.totalBeds} beds
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <ImageIcon className="h-4 w-4 text-primary" aria-hidden="true" />
                <h2 className="font-display text-lg font-semibold text-foreground">
                  Listing Photographs ({detail.images.length})
                </h2>
              </div>
              <p className="text-xs text-muted-foreground">
                Signed views from private bucket{" "}
                <code className="font-mono">property-images</code>. Private
                verification documents remain restricted to the Verification
                Workspace.
              </p>
            </CardHeader>
            <CardContent>
              {detail.images.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-muted/30 p-6 text-center text-sm text-muted-foreground">
                  No photographs attached to this listing.
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {detail.images.map((img) => (
                    <div
                      key={img.id}
                      className="overflow-hidden rounded-xl border border-border bg-background/50"
                    >
                      <div className="relative aspect-[16/10] w-full bg-muted">
                        {img.signedUrl ? (
                          <Image
                            src={img.signedUrl}
                            alt={
                              img.altText ||
                              img.caption ||
                              `${detail.property.title} photo ${img.sortOrder + 1}`
                            }
                            fill
                            unoptimized
                            className="object-cover"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                            Preview unavailable
                          </div>
                        )}
                        {img.isCover ? (
                          <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-brand-strong px-2.5 py-0.5 text-[11px] font-semibold text-white">
                            <Star className="h-3 w-3" aria-hidden="true" />
                            Cover
                          </span>
                        ) : null}
                      </div>
                      {img.caption ? (
                        <p className="border-t border-border px-3 py-2 text-xs text-muted-foreground">
                          {img.caption}
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
                <h2 className="font-display text-lg font-semibold text-foreground">
                  Amenities ({detail.amenities.length})
                </h2>
              </div>
            </CardHeader>
            <CardContent>
              {detail.amenities.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No amenities attached to this listing.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {detail.amenities.map((amenity) => (
                    <Badge key={amenity.id} variant="outline">
                      {amenity.name}
                    </Badge>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <PropertyModerationActions
            propertyId={detail.property.id}
            propertyTitle={detail.property.title}
            status={detail.property.status}
            isAvailable={detail.property.isAvailable}
            archivedAt={detail.property.archivedAt}
          />

          <Card>
            <CardHeader className="pb-3">
              <h2 className="font-display text-lg font-semibold text-foreground">
                Verification & Reports Summary
              </h2>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Latest Decision</span>
                {detail.latestVerification ? (
                  <AdminVerificationDecisionBadge
                    decision={detail.latestVerification.decision}
                  />
                ) : (
                  <Badge variant="outline">Not Submitted</Badge>
                )}
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">
                  Verification Submissions
                </span>
                <span className="font-semibold text-foreground">
                  {detail.verificationCount}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">User Reports</span>
                <span className="font-semibold text-foreground">
                  {detail.reportCount}
                </span>
              </div>

              {detail.latestVerification?.reviewNotes ? (
                <div className="rounded-xl border border-border bg-muted/30 p-3 text-xs">
                  <p className="font-semibold text-foreground">
                    Latest Review Notes
                  </p>
                  <p className="mt-1 whitespace-pre-line text-muted-foreground">
                    {detail.latestVerification.reviewNotes}
                  </p>
                </div>
              ) : null}

              <Button asChild variant="secondary" className="w-full">
                <Link href={verificationHref}>
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <span>Open Verification Workspace</span>
                </Link>
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <h2 className="font-display text-lg font-semibold text-foreground">
                Property Owner
              </h2>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div>
                <Link
                  href={`/admin/users/${detail.owner.id}`}
                  className="font-display text-base font-semibold text-foreground hover:text-primary hover:underline"
                >
                  {detail.owner.hostDisplayName || detail.owner.displayName}
                </Link>
                {detail.owner.organizationName ? (
                  <p className="text-xs text-muted-foreground">
                    {detail.owner.organizationName}
                  </p>
                ) : null}
              </div>

              <div className="flex flex-wrap gap-1.5">
                <AdminAccountActiveBadge isActive={detail.owner.isActive} />
                {detail.owner.isVerifiedOwner ? (
                  <Badge variant="primary" className="gap-1">
                    <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                    Verified Owner
                  </Badge>
                ) : (
                  <Badge variant="outline">Standard Owner</Badge>
                )}
              </div>

              <div className="space-y-1.5 border-t border-border pt-3 text-xs text-muted-foreground">
                <p className="flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{detail.owner.email}</span>
                </p>
                {detail.owner.phone ? (
                  <p className="flex items-center gap-1.5">
                    <Phone
                      className="h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{detail.owner.phone}</span>
                  </p>
                ) : null}
              </div>

              <Button asChild variant="outline" size="sm" className="w-full">
                <Link href={`/admin/users/${detail.owner.id}`}>
                  Manage Owner Account
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </AdminShell>
  );
}

export default function AdminPropertyDetailPage(
  props: AdminPropertyDetailPageProps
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
      <AdminPropertyDetailContent
        params={props.params}
        searchParams={props.searchParams}
      />
    </Suspense>
  );
}
