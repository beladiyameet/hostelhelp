import Link from "next/link";
import {
  ArrowRight,
  BedDouble,
  Building2,
  Camera,
  CheckCircle2,
  GraduationCap,
  Landmark,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { PropertyImageWithFallback } from "@/components/discovery/PropertyImageWithFallback";
import {
  GENDER_POLICY_LABELS,
  PROPERTY_TYPE_LABELS,
  ROOM_TYPE_LABELS,
} from "@/lib/discovery/constants";
import type { PublicListingSummary } from "@/lib/discovery/data";
import { formatInr } from "@/lib/utils";

interface PropertyListingCardProps {
  listing: PublicListingSummary;
  favouriteSlot?: React.ReactNode;
}

/**
 * Public discovery listing card rendering strictly RLS-permitted fields.
 * Private Storage images are represented safely without unauthorized fetches or service-role bypasses.
 */
export function PropertyListingCard({
  listing,
  favouriteSlot,
}: PropertyListingCardProps) {
  const visibleAmenities = listing.amenities.slice(0, 4);
  const remainingAmenityCount = Math.max(
    0,
    listing.amenities.length - visibleAmenities.length
  );

  return (
    <Card className="group flex h-full flex-col overflow-hidden transition-all hover:-translate-y-0.5 hover:shadow-md">
      {/* Property cover photograph with graceful architectural fallback */}
      <Link
        href={`/properties/${listing.id}`}
        className="relative block aspect-[16/10] w-full overflow-hidden border-b border-border bg-gradient-to-br from-[#e7f1ec] via-[#f4f7f5] to-[#ecebe4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <PropertyImageWithFallback
          src={listing.coverImageUrl}
          alt={
            listing.coverImageAlt ??
            `${listing.title} in ${listing.locality}, ${listing.cityName}`
          }
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          fallback={
            <div className="flex h-full w-full items-end justify-end p-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/85 text-primary shadow-xs">
                <Building2 className="h-5 w-5" aria-hidden="true" />
              </div>
            </div>
          }
        />

        <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              <Badge variant="primary">
                {PROPERTY_TYPE_LABELS[listing.propertyType]}
              </Badge>
              {listing.isVerified && (
                <Badge
                  variant="outline"
                  className="gap-1 border-emerald-200 bg-emerald-50 text-emerald-800"
                >
                  <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                  <span>Verified</span>
                </Badge>
              )}
            </div>
            <span className="rounded-lg bg-foreground/85 px-2.5 py-1 text-xs font-semibold text-background">
              {GENDER_POLICY_LABELS[listing.genderPolicy]}
            </span>
          </div>

          <div className="flex items-end justify-between gap-3">
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-white/90 px-2.5 py-1 text-[11px] font-medium text-muted-foreground shadow-2xs backdrop-blur-xs">
              <Camera className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>
                {listing.imageCount > 0
                  ? `${listing.imageCount} photo${
                      listing.imageCount === 1 ? "" : "s"
                    }`
                  : "Property preview"}
              </span>
            </div>
          </div>
        </div>
      </Link>

      <CardContent className="flex flex-1 flex-col p-5">
        <div>
          <Link
            href={`/properties/${listing.id}`}
            className="text-lg font-bold leading-snug text-foreground transition-colors group-hover:text-primary"
          >
            {listing.title}
          </Link>

          <p className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
            <MapPin
              className="h-3.5 w-3.5 shrink-0 text-primary"
              aria-hidden="true"
            />
            <span>
              {listing.locality}, {listing.cityName}
            </span>
          </p>

          {(listing.collegeShortName || listing.collegeName) && (
            <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-primary">
              <GraduationCap
                className="h-3.5 w-3.5 shrink-0"
                aria-hidden="true"
              />
              <span className="truncate">
                Near {listing.collegeShortName ?? listing.collegeName}
              </span>
            </p>
          )}

          {listing.nearbyLandmark && (
            <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
              <Landmark
                className="h-3.5 w-3.5 shrink-0 text-amber-600"
                aria-hidden="true"
              />
              <span className="truncate">{listing.nearbyLandmark}</span>
            </p>
          )}
        </div>

        {/* Starting Rent & Bed Availability */}
        <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-secondary/65 px-3.5 py-2.5">
          <div>
            <div>
              <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                From{" "}
              </span>
              <span className="font-mono text-xl font-bold text-foreground">
                {formatInr(listing.startingRentInr)}
              </span>
              <span className="text-xs text-muted-foreground"> / mo</span>
            </div>
            <p className="text-[11px] font-medium text-muted-foreground">
              {listing.availableRoomCount} room option
              {listing.availableRoomCount === 1 ? "" : "s"} ·{" "}
              {listing.totalAvailableBeds} bed
              {listing.totalAvailableBeds === 1 ? "" : "s"} open
            </p>
          </div>
          {listing.roomTypes.length > 0 && (
            <div className="inline-flex items-center gap-1.5 rounded-lg bg-card px-2.5 py-1.5 text-xs font-semibold text-secondary-foreground shadow-2xs">
              <BedDouble
                className="h-3.5 w-3.5 text-primary"
                aria-hidden="true"
              />
              <span>{ROOM_TYPE_LABELS[listing.roomTypes[0]]}</span>
            </div>
          )}
        </div>

        {/* Amenity Highlights */}
        <div className="mt-4 flex-1">
          {visibleAmenities.length > 0 ? (
            <ul className="flex flex-wrap gap-1.5">
              {visibleAmenities.map((amenity) => (
                <li
                  key={amenity.id}
                  className="rounded-md border border-border bg-muted/50 px-2 py-0.5 text-xs font-medium text-foreground"
                >
                  {amenity.name}
                </li>
              ))}
              {remainingAmenityCount > 0 && (
                <li className="rounded-md border border-border bg-card px-2 py-0.5 text-xs font-medium text-muted-foreground">
                  +{remainingAmenityCount} more
                </li>
              )}
            </ul>
          ) : (
            <p className="text-xs text-muted-foreground">
              Contact host or view full listing for room details.
            </p>
          )}
        </div>

        {/* Safe Host Attribution */}
        <div className="mt-4 flex items-center justify-between border-t border-border/70 pt-3 text-xs text-muted-foreground">
          <span className="truncate font-medium text-foreground">
            Host: {listing.hostDisplayName}
          </span>
          {listing.isVerifiedOwner && (
            <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Verified Owner</span>
            </span>
          )}
        </div>
      </CardContent>

      <CardFooter className="border-t border-border/70 bg-muted/20 p-4">
        <div className="flex w-full items-center gap-2">
          <Link
            href={`/properties/${listing.id}`}
            className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-[#0c4a3e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span>View Rooms &amp; Details</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          {favouriteSlot}
        </div>
      </CardFooter>
    </Card>
  );
}
