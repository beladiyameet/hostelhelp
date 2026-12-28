import {readPin} from "@/lib/maps/data";
import {LocationReview} from "@/components/maps/LocationEditor";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  BedDouble,
  Building2,
  ExternalLink,
  History,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import {
  AdminAccountActiveBadge,
  AdminChecklistStateBadge,
  AdminPropertyStatusBadge,
  AdminVerificationDecisionBadge,
  getChecklistKeyMeta,
} from "@/components/admin/AdminStatusBadge";
import { VerificationMediaGallery } from "@/components/admin/VerificationMediaGallery";
import { VerificationReviewWorkspace } from "@/components/admin/VerificationReviewWorkspace";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { VERIFICATION_CHECKLIST_KEYS } from "@/lib/admin/constants";
import {
  getAdminOverviewStats,
  getAdminVerificationDetail,
} from "@/lib/admin/data";
import {
  getAdminSidebarBadges,
  sanitizeAdminReturnPath,
} from "@/lib/admin/format";
import { requireRole } from "@/lib/auth/session";

interface VerificationDetailPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ returnTo?: string; verificationId?: string }>;
}

function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

function formatCurrencyInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

async function AdminVerificationDetailContent({
  params,
  searchParams,
}: VerificationDetailPageProps) {
  const { id } = await params;
  const user = await requireRole(["admin"], `/admin/verifications/${id}`);
  const rawSearchParams = await searchParams;
  const verificationId = rawSearchParams.verificationId;
  const [detail, stats] = await Promise.all([
    getAdminVerificationDetail(id, verificationId),
    getAdminOverviewStats({ lite: true }),
  ]);

  if (!detail) {
    notFound();
  }

  const backHref = sanitizeAdminReturnPath(
    rawSearchParams.returnTo,
    "/admin/properties?tab=queue"
  );
  const { property, owner, rooms, images, amenities, verificationRecords } =
    detail;
  const selectedRecord =
    verificationRecords.find(
      (record) => record.id === detail.selectedVerificationId
    ) ??
    verificationRecords[0] ??
    null;
  const isHistoricalRecord =
    Boolean(selectedRecord) &&
    selectedRecord?.id !== verificationRecords[0]?.id;

  return (
    <AdminShell
      user={user}
      activeNav="queue"
      title={property.title}
      description={`${property.locality}, ${property.cityName}, ${property.cityState}`}
      badges={getAdminSidebarBadges(stats)}
      actions={
        <>
          <Button asChild variant="outline" size="sm">
            <Link href={backHref}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Verification Queue</span>
            </Link>
          </Button>
          {property.status === "approved" && property.isAvailable ? (
            <Button asChild variant="secondary" size="sm">
              <Link
                href={`/properties/${property.id}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <span>Public Listing</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Button>
          ) : null}
        </>
      }
    >
      {/* Property Lifecycle & Submission Status Strip */}
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-2.5">
            <AdminPropertyStatusBadge
              status={property.status}
              isVerified={property.isVerified}
              archivedAt={property.archivedAt}
            />
            {selectedRecord ? (
              <AdminVerificationDecisionBadge decision={selectedRecord.decision} />
            ) : null}
            <span className="rounded-full border border-border bg-muted/50 px-2.5 py-0.5 text-xs font-medium text-foreground">
              {property.isAvailable ? "Accepting Inquiries" : "Paused / Unavailable"}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted-foreground">
            <span>Created: {formatDateTime(property.createdAt)}</span>
            <span>Updated: {formatDateTime(property.updatedAt)}</span>
            {property.publishedAt ? (
              <span>Published: {formatDateTime(property.publishedAt)}</span>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {/* Main Two-Column Review Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left Column: Property Info, Owner Info, Media, Rooms, History */}
        <div className="min-w-0 space-y-6 lg:col-span-7">
          {/* Property Details Card */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-primary" aria-hidden="true" />
                <h2 className="text-base font-bold text-foreground">
                  Property Specifications
                </h2>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <dl className="grid grid-cols-1 gap-3 rounded-xl border border-border/80 bg-muted/30 p-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Property Type
                  </dt>
                  <dd className="mt-0.5 font-medium capitalize text-foreground">
                    {property.propertyType}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Gender Policy
                  </dt>
                  <dd className="mt-0.5 font-medium capitalize text-foreground">
                    {property.genderPolicy}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    City &amp; Locality
                  </dt>
                  <dd className="mt-0.5 flex min-w-0 items-start gap-1 font-medium text-foreground">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                    <span className="min-w-0 wrap-anywhere">
                      {property.locality}, {property.cityName}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Nearby College
                  </dt>
                  <dd className="mt-0.5 wrap-anywhere font-medium text-foreground">
                    {property.collegeName ?? "Not linked"}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Street Address
                  </dt>
                  <dd className="mt-0.5 wrap-anywhere font-medium text-foreground">
                    {property.addressLine}
                    {property.postalCode ? ` — ${property.postalCode}` : ""}
                  </dd>
                  {property.nearbyLandmark ? (
                    <p className="mt-1 text-xs text-muted-foreground">
                      Landmark: {property.nearbyLandmark}
                    </p>
                  ) : null}
                </div>
              </dl>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Listing Description
                </h3>
                <p className="mt-1.5 wrap-anywhere whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                  {property.description}
                </p>
              </div>

              {amenities.length > 0 ? (
                <div>
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                    <span className="min-w-0 wrap-anywhere">Amenities ({amenities.length})</span>
                  </h3>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {amenities.map((amenity) => (
                      <span
                        key={amenity.id}
                        className="inline-flex max-w-full min-w-0 wrap-anywhere items-center rounded-full border border-border bg-secondary/60 px-2.5 py-1 text-xs font-medium text-secondary-foreground"
                      >
                        {amenity.name}
                        {amenity.notes ? ` (${amenity.notes})` : ""}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>

          {/* Property Photos & Private Verification Evidence Viewer */}
          <VerificationMediaGallery
            propertyTitle={property.title}
            images={images}
            verificationRecords={verificationRecords}
            selectedVerificationId={detail.selectedVerificationId}
          />

          {/* Rooms & Availability Card */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <BedDouble className="h-4 w-4 text-primary" aria-hidden="true" />
                <h2 className="text-base font-bold text-foreground">
                  Room Options &amp; Bed Availability ({rooms.length})
                </h2>
              </div>
            </CardHeader>
            <CardContent>
              {rooms.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-muted/30 p-5 text-sm text-muted-foreground">
                  No room options configured for this property.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {rooms.map((room) => (
                    <div
                      key={room.id}
                      className="flex flex-col justify-between gap-2 rounded-xl border border-border/80 bg-background/60 p-3.5 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0 wrap-anywhere space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-foreground">
                            {room.label}
                          </span>
                          <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium capitalize text-muted-foreground">
                            {room.roomType} ({room.sharingCapacity} bed
                            {room.sharingCapacity === 1 ? "" : "s"}/room)
                          </span>
                          {room.isAc ? (
                            <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-secondary-foreground">
                              AC
                            </span>
                          ) : null}
                          {room.hasAttachedBath ? (
                            <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-secondary-foreground">
                              Attached Bath
                            </span>
                          ) : null}
                          {room.archivedAt ? (
                            <span className="rounded-full border border-border bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                              Archived
                            </span>
                          ) : null}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Beds: {room.availableBeds} available / {room.totalBeds}{" "}
                          total &middot;{" "}
                          {room.isAvailable ? "Open for inquiry" : "Paused"}
                        </p>
                      </div>

                      <div className="text-left sm:text-right">
                        <p className="text-sm font-bold text-foreground">
                          {formatCurrencyInr(room.monthlyRentInr)}/mo
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          Deposit: {formatCurrencyInr(room.securityDepositInr)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Submission & Review History Timeline */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-primary" aria-hidden="true" />
                <h2 className="text-base font-bold text-foreground">
                  Verification History ({verificationRecords.length})
                </h2>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {verificationRecords.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No verification history yet.
                </p>
              ) : (
                verificationRecords.map((record) => (
                  <div
                    key={record.id}
                    className="space-y-2.5 rounded-xl border border-border/80 bg-background/60 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <AdminVerificationDecisionBadge decision={record.decision} />
                        {record.id === detail.selectedVerificationId ? (
                          <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-secondary-foreground">
                            {isHistoricalRecord ? "Selected submission · read only" : "Latest submission"}
                          </span>
                        ) : null}
                      </div>
                      <span className="text-xs text-muted-foreground">
                        Submitted {formatDateTime(record.createdAt)}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {VERIFICATION_CHECKLIST_KEYS.map((key) => (
                        <span
                          key={key}
                          className="inline-flex items-center gap-1 rounded-md border border-border/70 bg-muted/40 px-2 py-0.5 text-[11px]"
                        >
                          <span className="font-medium text-foreground">
                            {getChecklistKeyMeta(key).label}:
                          </span>
                          <AdminChecklistStateBadge
                            state={record.checklist?.[key] ?? "pending"}
                          />
                        </span>
                      ))}
                    </div>

                    {record.reviewNotes ? (
                      <p className="rounded-lg bg-muted/40 px-3 py-2 text-xs text-foreground">
                        <span className="font-semibold">Review Notes:</span>{" "}
                        {record.reviewNotes}
                      </p>
                    ) : null}

                    {record.reviewedAt ? (
                      <p className="text-[11px] text-muted-foreground">
                        Reviewed on {formatDateTime(record.reviewedAt)}
                      </p>
                    ) : null}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Owner Info + Interactive Checklist & Decision Form */}
        <div className="min-w-0 space-y-6 lg:col-span-5 lg:sticky lg:top-6">
          {/* Owner Identity Card */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <UserCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                  <h2 className="text-base font-bold text-foreground">
                    Submitting Owner
                  </h2>
                </div>
                <AdminAccountActiveBadge isActive={owner.isActive} />
              </div>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="space-y-1">
                <p className="font-bold text-foreground">{owner.fullName}</p>
                {owner.hostDisplayName ? (
                  <p className="text-xs text-muted-foreground">
                    Host Brand: {owner.hostDisplayName}
                  </p>
                ) : null}
                {owner.organizationName ? (
                  <p className="text-xs text-muted-foreground">
                    Organization: {owner.organizationName}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5 rounded-xl border border-border/80 bg-muted/30 p-3 text-xs">
                <p className="flex items-center gap-1.5 text-foreground">
                  <Mail className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span className="min-w-0 wrap-anywhere">{owner.email || "No email on record"}</span>
                </p>
                <p className="flex items-center gap-1.5 text-foreground">
                  <Phone className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span className="min-w-0 wrap-anywhere">{owner.phone ?? "No phone provided"}</span>
                </p>
              </div>

              <div className="flex items-center gap-2">
                {owner.isVerifiedOwner ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Verified Owner Badge Active
                  </span>
                ) : (
                  <span className="inline-flex max-w-full min-w-0 wrap-anywhere items-center rounded-full border border-border bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
                    Standard Owner Account
                  </span>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Checklist & Review Decision Form */}
          <LocationReview id={property.id} address={property.addressLine+", "+property.locality} {...await readPin(property.id)}/>
          <VerificationReviewWorkspace
            propertyId={property.id}
            propertyTitle={property.title}
            propertyUpdatedAt={property.updatedAt}
            latestRecord={selectedRecord}
            readOnly={isHistoricalRecord}
          />
        </div>
      </div>
    </AdminShell>
  );
}

export default function AdminVerificationDetailPage(
  props: VerificationDetailPageProps
) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background p-6 lg:pl-72">
          <div className="mx-auto max-w-7xl space-y-6">
            <div className="h-20 animate-pulse rounded-2xl border border-border bg-card" />
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="h-96 animate-pulse rounded-2xl border border-border bg-card lg:col-span-7" />
              <div className="h-96 animate-pulse rounded-2xl border border-border bg-card lg:col-span-5" />
            </div>
          </div>
        </div>
      }
    >
      <AdminVerificationDetailContent
        params={props.params}
        searchParams={props.searchParams}
      />
    </Suspense>
  );
}
