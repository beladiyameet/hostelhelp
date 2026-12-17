import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  ArrowLeft,
  Bath,
  BedDouble,
  Building2,
  Camera,
  CheckCircle2,
  GraduationCap,
  Landmark,
  MapPin,
  ShieldCheck,
  Snowflake,
  Users,
} from "lucide-react";
import { DiscoveryFooter } from "@/components/discovery/DiscoveryFooter";
import { DiscoveryNavbar } from "@/components/discovery/DiscoveryNavbar";
import { PropertyImageWithFallback } from "@/components/discovery/PropertyImageWithFallback";
import { FavouriteButtonSlot } from "@/components/favourites/FavouriteButtonSlot";
import { PropertyInquirySection } from "@/components/inquiries/PropertyInquirySection";
import { NavbarAuth } from "@/components/layout/NavbarAuth";
import { PropertyReportSection } from "@/components/reports/PropertyReportSection";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  AMENITY_CATEGORY_LABELS,
  GENDER_POLICY_LABELS,
  PROPERTY_TYPE_LABELS,
  ROOM_TYPE_LABELS,
} from "@/lib/discovery/constants";
import {
  getPublicPropertyDetail,
  type PublicPropertyAmenityItem,
} from "@/lib/discovery/data";
import { formatInr } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Property Details | HostelHelp",
  description:
    "View room sharing options, monthly rent, security deposit, amenities and college proximity for verified student accommodation on HostelHelp.",
};

interface PropertyDetailPageProps {
  params: Promise<{ id: string }>;
}

function groupAmenitiesByCategory(
  amenities: PublicPropertyAmenityItem[]
): Array<{ category: string; label: string; items: PublicPropertyAmenityItem[] }> {
  const map = new Map<string, PublicPropertyAmenityItem[]>();
  for (const item of amenities) {
    const existing = map.get(item.category) ?? [];
    existing.push(item);
    map.set(item.category, existing);
  }

  return Array.from(map.entries()).map(([category, items]) => ({
    category,
    label: AMENITY_CATEGORY_LABELS[category] ?? "Amenities",
    items,
  }));
}

function PropertyDetailSkeleton() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="h-6 w-48 animate-pulse rounded bg-muted" />
      <div className="mt-6 grid gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <div className="h-72 animate-pulse rounded-2xl border border-border bg-card" />
          <div className="h-64 animate-pulse rounded-2xl border border-border bg-card" />
        </div>
        <div className="h-96 animate-pulse rounded-2xl border border-border bg-card lg:col-span-4" />
      </div>
    </div>
  );
}

async function PropertyDetailContent({ params }: PropertyDetailPageProps) {
  const { id } = await params;
  const property = await getPublicPropertyDetail(id);

  if (!property) {
    notFound();
  }

  const groupedAmenities = groupAmenitiesByCategory(property.amenities);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Breadcrumb & Back Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-2 text-xs font-medium text-muted-foreground"
        >
          <Link href="/" className="hover:text-foreground">
            Home
          </Link>
          <span aria-hidden="true">/</span>
          <Link href="/search" className="hover:text-foreground">
            Explore Stays
          </Link>
          <span aria-hidden="true">/</span>
          <Link
            href={`/search?city=${encodeURIComponent(property.citySlug)}`}
            className="hover:text-foreground"
          >
            {property.cityName}
          </Link>
          <span aria-hidden="true">/</span>
          <span className="truncate font-semibold text-foreground">
            {property.title}
          </span>
        </nav>

        <Button asChild variant="outline" size="sm">
          <Link href={`/search?city=${encodeURIComponent(property.citySlug)}`}>
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to {property.cityName} Stays</span>
          </Link>
        </Button>
      </div>

      {/* Header Summary */}
      <div className="mt-6 rounded-2xl border border-border bg-card p-6 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="primary">
            {PROPERTY_TYPE_LABELS[property.propertyType]}
          </Badge>
          <Badge variant="outline" className="bg-secondary text-secondary-foreground">
            {GENDER_POLICY_LABELS[property.genderPolicy]}
          </Badge>
          {property.isVerified && (
            <Badge
              variant="outline"
              className="gap-1 border-emerald-200 bg-emerald-50 text-emerald-800"
            >
              <ShieldCheck className="h-3 w-3" aria-hidden="true" />
              <span>Admin Approved &amp; Verified</span>
            </Badge>
          )}
        </div>

        <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
          {property.title}
        </h1>

        <div className="mt-3 flex flex-col gap-2 text-sm text-muted-foreground sm:flex-row sm:flex-wrap sm:items-center sm:gap-5">
          <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
            <MapPin className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>
              {property.addressLine}, {property.locality}, {property.cityName}
              {property.postalCode ? ` - ${property.postalCode}` : ""},{" "}
              {property.cityState}
            </span>
          </span>

          {(property.collegeName || property.collegeShortName) && (
            <span className="inline-flex items-center gap-1.5 font-medium text-primary">
              <GraduationCap className="h-4 w-4" aria-hidden="true" />
              <span>
                Near {property.collegeName ?? property.collegeShortName}
              </span>
            </span>
          )}

          {property.nearbyLandmark && (
            <span className="inline-flex items-center gap-1.5">
              <Landmark
                className="h-4 w-4 text-primary"
                aria-hidden="true"
              />
              <span>Landmark: {property.nearbyLandmark}</span>
            </span>
          )}
        </div>
      </div>

      {/* Main Content + Sticky Summary Sidebar */}
      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-8">
          {/* Property Photographs Gallery (cover first, ordered by sort_order) */}
          <Card className="overflow-hidden">
            {property.images.length > 0 ? (
              <div className="space-y-4 bg-card p-4 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    <Camera
                      className="h-3.5 w-3.5 text-primary"
                      aria-hidden="true"
                    />
                    <span>
                      Property Gallery ({property.images.length} photo
                      {property.images.length === 1 ? "" : "s"})
                    </span>
                  </div>
                </div>

                {/* Primary Cover Photograph */}
                <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl border border-border bg-gradient-to-br from-secondary via-muted to-warm-accent/65">
                  <PropertyImageWithFallback
                    src={property.images[0].imageUrl}
                    alt={
                      property.images[0].altText ??
                      property.images[0].caption ??
                      `${property.title} cover photo`
                    }
                    sizes="(max-width: 1024px) 100vw, 66vw"
                    priority
                    retryable
                    className="object-cover"
                    fallback={
                      <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-6 text-center">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/90 text-primary shadow-xs">
                          <Building2 className="h-6 w-6" aria-hidden="true" />
                        </div>
                        <p className="text-xs font-medium text-muted-foreground">
                          Photo currently unavailable
                        </p>
                      </div>
                    }
                    errorFallback={
                      <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-6 text-center">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/90 text-primary shadow-xs">
                          <Building2 className="h-6 w-6" aria-hidden="true" />
                        </div>
                        <p className="text-xs font-medium text-muted-foreground">
                          Photo could not load
                        </p>
                      </div>
                    }
                  />
                  {property.images[0].isCover && (
                    <span className="absolute left-3 top-3 rounded-lg bg-foreground/80 px-2.5 py-1 text-xs font-semibold text-background">
                      Cover Photo
                    </span>
                  )}
                  {property.images[0].caption && (
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent px-4 py-3 text-xs font-medium text-white">
                      {property.images[0].caption}
                    </div>
                  )}
                </div>

                {/* Additional Ordered Photographs */}
                {property.images.length > 1 && (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {property.images.slice(1).map((image, idx) => (
                      <figure
                        key={image.id}
                        className="overflow-hidden rounded-xl border border-border bg-background"
                      >
                        <div className="relative aspect-[16/10] w-full overflow-hidden bg-gradient-to-br from-secondary via-muted to-warm-accent/65">
                          <PropertyImageWithFallback
                            src={image.imageUrl}
                            alt={
                              image.altText ??
                              image.caption ??
                              `${property.title} photo ${idx + 2}`
                            }
                            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 22vw"
                            className="object-cover"
                            retryable
                            fallback={
                              <div className="flex h-full w-full items-center justify-center text-primary/70">
                                <Building2
                                  className="h-6 w-6"
                                  aria-hidden="true"
                                />
                              </div>
                            }
                            errorFallback={
                              <div className="flex h-full w-full items-center justify-center text-primary/70">
                                <Building2
                                  className="h-6 w-6"
                                  aria-hidden="true"
                                />
                              </div>
                            }
                          />
                        </div>
                        {image.caption && (
                          <figcaption className="truncate px-3 py-2 text-xs text-muted-foreground">
                            {image.caption}
                          </figcaption>
                        )}
                      </figure>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col justify-between gap-4 bg-gradient-to-br from-secondary via-muted to-warm-accent/65 p-6 sm:p-8">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-white/90 px-3 py-1 text-xs font-semibold text-foreground shadow-2xs">
                      <Camera
                        className="h-3.5 w-3.5 text-primary"
                        aria-hidden="true"
                      />
                      <span>Property Gallery</span>
                    </span>
                    <h2 className="mt-3 text-lg font-bold text-foreground">
                      Property Media Overview
                    </h2>
                  </div>
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/90 text-primary shadow-xs">
                    <Building2 className="h-6 w-6" aria-hidden="true" />
                  </div>
                </div>
                <p className="text-sm text-muted-foreground">
                  The property owner has not uploaded photographs yet.
                </p>
              </div>
            )}
          </Card>

          {/* Description */}
          <Card>
            <CardHeader>
              <h2 className="text-lg font-bold tracking-tight text-foreground">
                About this Property
              </h2>
            </CardHeader>
            <CardContent>
              <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                {property.description}
              </p>
            </CardContent>
          </Card>

          {/* Available Room Options */}
          <Card>
            <CardHeader>
              <h2 className="text-lg font-bold tracking-tight text-foreground">
                Available Room Options ({property.roomOptions.length})
              </h2>
            </CardHeader>
            <CardContent className="space-y-4">
              {property.roomOptions.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No open beds are currently listed.
                </p>
              ) : (
                property.roomOptions.map((room) => (
                  <div
                    key={room.id}
                    className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-background p-4 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-foreground">
                          {room.label}
                        </h3>
                        <Badge variant="primary">
                          {ROOM_TYPE_LABELS[room.roomType]}
                        </Badge>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Users
                            className="h-3.5 w-3.5 text-primary"
                            aria-hidden="true"
                          />
                          <span>{room.sharingCapacity} sharing</span>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Snowflake
                            className="h-3.5 w-3.5 text-primary"
                            aria-hidden="true"
                          />
                          <span>{room.isAc ? "AC Room" : "Non-AC"}</span>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Bath
                            className="h-3.5 w-3.5 text-primary"
                            aria-hidden="true"
                          />
                          <span>
                            {room.hasAttachedBath
                              ? "Attached Bath"
                              : "Shared Bath"}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                          <BedDouble
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          <span>
                            {room.availableBeds} bed
                            {room.availableBeds === 1 ? "" : "s"} available
                          </span>
                        </span>
                      </div>
                    </div>

                    <div className="shrink-0 rounded-xl bg-secondary/70 px-4 py-2.5 text-left sm:text-right">
                      <div>
                        <span className="font-mono text-lg font-bold text-foreground">
                          {formatInr(room.monthlyRentInr)}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {" "}
                          / month
                        </span>
                      </div>
                      <p className="text-[11px] font-medium text-muted-foreground">
                        Security Deposit:{" "}
                        {formatInr(room.securityDepositInr)}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Amenities & Facilities */}
          <Card>
            <CardHeader>
              <h2 className="text-lg font-bold tracking-tight text-foreground">
                Amenities &amp; Facilities
              </h2>
            </CardHeader>
            <CardContent>
              {groupedAmenities.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No facility highlights have been added to this listing yet.
                </p>
              ) : (
                <div className="grid gap-6 sm:grid-cols-2">
                  {groupedAmenities.map((group) => (
                    <div key={group.category} className="space-y-2.5">
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {group.label}
                      </h3>
                      <ul className="space-y-2">
                        {group.items.map((amenity) => (
                          <li
                            key={amenity.id}
                            className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
                          >
                            <span className="flex items-center gap-2 font-medium text-foreground">
                              <CheckCircle2
                                className="h-4 w-4 shrink-0 text-primary"
                                aria-hidden="true"
                              />
                              <span>{amenity.name}</span>
                            </span>
                            {amenity.notes && (
                              <p className="mt-1 pl-6 text-xs text-muted-foreground">
                                {amenity.notes}
                              </p>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Sticky Sidebar */}
        <aside className="space-y-6 lg:col-span-4">
          <Card className="sticky top-22">
            <CardContent className="space-y-5 p-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Starting Monthly Rent
                </p>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="font-mono text-3xl font-extrabold text-foreground">
                    {formatInr(property.startingRentInr)}
                  </span>
                  <span className="text-sm text-muted-foreground">/ month</span>
                </div>
                <p className="mt-1 text-xs font-medium text-emerald-700">
                  {property.totalAvailableBeds} open bed
                  {property.totalAvailableBeds === 1 ? "" : "s"} across{" "}
                  {property.availableRoomCount} room option
                  {property.availableRoomCount === 1 ? "" : "s"}
                </p>
              </div>

              {/* Safe Host Summary */}
              <div className="rounded-xl border border-border bg-background p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Listed By
                </p>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-sm font-bold text-primary">
                      {property.hostDisplayName.slice(0, 1).toUpperCase()}
                    </div>
                    <span className="text-sm font-bold text-foreground">
                      {property.hostDisplayName}
                    </span>
                  </div>
                  {property.isVerifiedOwner && (
                    <Badge
                      variant="outline"
                      className="border-emerald-200 bg-emerald-50 text-emerald-800"
                    >
                      Verified Owner
                    </Badge>
                  )}
                </div>
              </div>

              {/* Save / Favourite Action */}
              <Suspense fallback={null}>
                <FavouriteButtonSlot
                  propertyId={property.id}
                  loginRedirectPath={`/properties/${property.id}`}
                  variant="full"
                />
              </Suspense>

              {/* Inquiry Section */}
              <Suspense
                fallback={
                  <div className="h-44 animate-pulse rounded-xl border border-border bg-muted/40" />
                }
              >
                <PropertyInquirySection
                  propertyId={property.id}
                  citySlug={property.citySlug}
                  cityName={property.cityName}
                  roomOptions={property.roomOptions}
                />
              </Suspense>

              {/* Seeker Report Listing Section */}
              <Suspense fallback={null}>
                <PropertyReportSection propertyId={property.id} />
              </Suspense>

              <div className="border-t border-border/80 pt-3 text-center">
                <Link
                  href="/contact"
                  className="text-xs font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
                >
                  Need help? Contact HostelHelp Support
                </Link>
              </div>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}

export default function PropertyDetailPage({ params }: PropertyDetailPageProps) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <DiscoveryNavbar
        activeRoute="detail"
        desktopAuthSlot={
          <Suspense
            fallback={
              <div className="h-9 w-36 animate-pulse rounded-xl bg-muted" />
            }
          >
            <NavbarAuth layout="desktop" />
          </Suspense>
        }
        mobileAuthSlot={
          <Suspense
            fallback={
              <div className="h-9 w-full animate-pulse rounded-xl bg-muted" />
            }
          >
            <NavbarAuth layout="mobile" />
          </Suspense>
        }
      />

      <main className="flex-1">
        <Suspense fallback={<PropertyDetailSkeleton />}>
          <PropertyDetailContent params={params} />
        </Suspense>
      </main>

      <DiscoveryFooter />
    </div>
  );
}
