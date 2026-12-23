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
import { PropertyPhotoGallery } from "@/components/discovery/PropertyPhotoGallery";
import {
  GENDER_POLICY_LABELS,
  PROPERTY_TYPE_LABELS,
  ROOM_TYPE_LABELS,
} from "@/lib/discovery/constants";
import type { PublicListingSummary } from "@/lib/discovery/data";
import { cn, formatInr } from "@/lib/utils";

interface PropertyListingCardProps {
  listing: PublicListingSummary;
  favouriteSlot?: React.ReactNode;
  ratingSlot?: React.ReactNode;
  variant?: "discovery" | "home" | "search" | "explore";
  returnPath?: string;
}

function SearchPropertyCard({
  listing,
  ratingSlot,
  favouriteSlot,
  returnPath,
  variant,
}: PropertyListingCardProps) {
  const compact = variant === "explore";
  const galleryImages =
    listing.galleryImages?.length
      ? listing.galleryImages
      : listing.coverImageUrl
        ? [
            {
              id: listing.coverImageId ?? listing.id,
              caption: null,
              altText: listing.coverImageAlt,
              isCover: true,
              sortOrder: 0,
              imageUrl: listing.coverImageUrl,
            },
          ]
        : [];
  const visibleAmenities = listing.amenities.slice(0, 3);
  const remainingMobileAmenityCount = Math.max(
    0,
    listing.amenities.length - 2
  );
  const remainingWideAmenityCount = Math.max(
    0,
    listing.amenities.length - 3
  );
  const detailHref = returnPath
    ? `/properties/${listing.id}?from=${encodeURIComponent(returnPath)}`
    : `/properties/${listing.id}`;

  return (
    <article className={cn("group flex w-full min-w-0 self-stretch flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-sm motion-safe:transition-shadow motion-safe:duration-200 motion-reduce:transition-none hover:shadow-md", compact ? "@container [overflow-wrap:anywhere]" : "max-w-[390px]")}>
      <div className="relative min-w-0">
        <PropertyPhotoGallery
          images={galleryImages}
          propertyTitle={listing.title}
          locality={listing.locality}
          cityName={listing.cityName}
          frameClassName={compact ? "aspect-[2/1] max-h-[192px] w-full rounded-none" : "aspect-[16/10] max-h-[210px] w-full sm:aspect-[16/10] sm:h-auto"}
          previewSizes={compact ? "(min-width: 1480px) 400px, (min-width: 992px) 33vw, (min-width: 640px) 50vw, 100vw" : "(max-width: 639px) calc(100vw - 32px), 390px"}
        />
        {listing.imageCount === 1 && (
          <span className="pointer-events-none absolute bottom-3 left-3 z-20 rounded-full bg-foreground/80 px-2.5 py-1 text-[11px] font-semibold text-white">
            1 photo
          </span>
        )}
        {favouriteSlot && (
          <div className="absolute left-3 top-3 z-20 rounded-xl bg-white/95 shadow-sm">
            {favouriteSlot}
          </div>
        )}
      </div>

      <div className={cn("flex min-w-0 flex-1 flex-col", compact ? "p-3.5 [&>ul]:mt-2 [&>ul]:gap-1" : "p-4")}>
        <div className="min-w-0">
          <div className="flex items-start gap-2">
            <Link
              href={detailHref}
              className="min-w-0 flex-1 break-words text-[17px] font-bold leading-snug text-foreground motion-safe:transition-colors motion-safe:duration-150 group-hover:text-primary focus-visible:hh-keyboard-focus sm:text-[18px]"
            >
              {listing.title}
            </Link>
            {listing.isVerified && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-800">
                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                Verified
              </span>
            )}
          </div>

          <p className="mt-1 flex min-w-0 items-start gap-1.5 break-words text-[13px] leading-snug text-muted-foreground">
            <MapPin
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary"
              aria-hidden="true"
            />
            <span>
              {listing.locality}, {listing.cityName}
            </span>
          </p>

          {(listing.collegeShortName || listing.collegeName) && (
            <p className="mt-1 flex min-w-0 items-start gap-1.5 break-words text-xs font-medium leading-snug text-primary">
              <GraduationCap
                className="mt-0.5 h-3.5 w-3.5 shrink-0"
                aria-hidden="true"
              />
              <span>Near {listing.collegeShortName ?? listing.collegeName}</span>
            </p>
          )}
          {!listing.collegeShortName &&
            !listing.collegeName &&
            listing.nearbyLandmark && (
              <p className="mt-1 flex min-w-0 items-start gap-1.5 break-words text-xs leading-snug text-muted-foreground">
                <Landmark
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span>{listing.nearbyLandmark}</span>
              </p>
            )}
        </div>

        {ratingSlot}
        <div className={cn("flex min-w-0 flex-wrap justify-between gap-x-3 border-y border-border/70 py-2", compact ? "mt-2 items-center gap-y-1" : "mt-3 items-baseline gap-y-1")}>
          <p className="inline-flex min-w-0 items-baseline gap-1 whitespace-nowrap">
            <span className="text-xs font-medium text-muted-foreground">
              From
            </span>
            <span className="text-[22px] font-bold leading-tight tabular-nums text-foreground">
              {formatInr(listing.startingRentInr)}
            </span>
            <span className="text-xs font-medium text-muted-foreground">
              / month
            </span>
          </p>
          <div className={compact ? "flex flex-col items-end" : "contents"}>
          <p className="text-xs font-medium tabular-nums text-muted-foreground">
            {listing.totalAvailableBeds} bed
            {listing.totalAvailableBeds === 1 ? "" : "s"} available
          </p>
          <p className={cn("text-xs text-muted-foreground", !compact && "w-full")}>
            {listing.availableRoomCount} room option
            {listing.availableRoomCount === 1 ? "" : "s"}
          </p>
          </div>
        </div>

        <ul className="mt-3 flex flex-wrap gap-1.5">
          <li className="max-w-full break-words rounded-md bg-secondary/70 px-2.5 py-1 text-[11px] font-semibold text-secondary-foreground">
            {PROPERTY_TYPE_LABELS[listing.propertyType]}
          </li>
          <li className="max-w-full break-words rounded-md bg-secondary/70 px-2.5 py-1 text-[11px] font-semibold text-secondary-foreground">
            {GENDER_POLICY_LABELS[listing.genderPolicy]}
          </li>
          {listing.roomTypes.slice(0, 1).map((roomType) => (
            <li
              key={roomType}
              className="max-w-full break-words rounded-md bg-secondary/70 px-2.5 py-1 text-[11px] font-semibold text-secondary-foreground"
            >
              {ROOM_TYPE_LABELS[roomType]}
            </li>
          ))}
          {listing.roomTypes.length > 1 && (
            <li className="rounded-md bg-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
              +{listing.roomTypes.length - 1} room type
              {listing.roomTypes.length === 2 ? "" : "s"}
            </li>
          )}
        </ul>

        {visibleAmenities.length > 0 ? (
          <ul className="mt-3 flex flex-wrap gap-1.5">
            {visibleAmenities.map((amenity, index) => (
              <li
                key={amenity.id}
                className={`max-w-full break-words rounded-md border border-border bg-muted/40 px-2 py-1 text-[11px] font-medium text-foreground ${
                  index === 2 ? "hidden sm:inline-flex" : ""
                }`}
              >
                {amenity.name}
              </li>
            ))}
            {remainingMobileAmenityCount > 0 && (
              <li className="inline-flex max-w-full rounded-md border border-border bg-card px-2 py-1 text-[11px] font-medium text-muted-foreground sm:hidden">
                +{remainingMobileAmenityCount} more
              </li>
            )}
            {remainingWideAmenityCount > 0 && (
              <li className="hidden max-w-full rounded-md border border-border bg-card px-2 py-1 text-[11px] font-medium text-muted-foreground sm:inline-flex">
                +{remainingWideAmenityCount} more
              </li>
            )}
          </ul>
        ) : (
          <p className="mt-3 text-xs text-muted-foreground">
            View the listing for full room and facility details.
          </p>
        )}

        <div className={cn("mt-auto flex min-w-0 items-center justify-between gap-2", compact ? "flex-wrap pt-3 [&>span]:w-full @min-[370px]:[&>span]:w-auto" : "pt-4")}>
          {listing.isVerifiedOwner ? (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Verified Owner
            </span>
          ) : (
            <span className="text-xs text-muted-foreground">
              Host: {listing.hostDisplayName}
            </span>
          )}
          {compact && <CompareButton id={listing.id} title={listing.title} />}
          <Link
            href={detailHref}
            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary-hover focus-visible:hh-keyboard-focus"
          >
            View details
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
      {!compact && <div className="px-4 pb-3"><CompareButton id={listing.id} title={listing.title} /></div>}
    </article>
  );
}

/**
 * Public discovery listing card rendering strictly RLS-permitted fields.
 * Private Storage images are represented safely without unauthorized fetches or service-role bypasses.
 */
export function PropertyListingCard({
  listing,
  ratingSlot,
  favouriteSlot,
  variant = "discovery",
  returnPath,
}: PropertyListingCardProps) {
  if (variant === "search" || variant === "explore") {
    return (
      <SearchPropertyCard
        variant={variant}
        listing={listing}
        favouriteSlot={favouriteSlot}
        ratingSlot={ratingSlot}
        returnPath={returnPath}
      />
    );
  }

  const visibleAmenities = listing.amenities.slice(
    0,
    variant === "home" ? 3 : 4
  );
  const remainingAmenityCount = Math.max(
    0,
    listing.amenities.length - visibleAmenities.length
  );

  return (
    <Card
      className={cn(
        "group flex h-full flex-col overflow-hidden transition-all hover:-translate-y-0.5 hover:shadow-md",
        variant === "home" &&
          "rounded-xl sm:grid sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:flex lg:flex-col"
      )}
    >
      {/* Property cover photograph with graceful architectural fallback */}
      <Link
        href={`/properties/${listing.id}`}
        className={cn(
          "relative block w-full overflow-hidden border-b border-border bg-gradient-to-br from-secondary via-muted to-warm-accent/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          variant === "home"
            ? "h-32 sm:col-start-1 sm:row-start-1 sm:row-span-2 sm:h-full sm:min-h-64 sm:w-full lg:col-auto lg:row-auto lg:row-span-1 lg:h-40 lg:min-h-0"
            : "aspect-[16/10]"
        )}
      >
        <PropertyImageWithFallback
          src={listing.coverImageUrl}
          alt={
            listing.coverImageAlt ??
            `${listing.title} in ${listing.locality}, ${listing.cityName}`
          }
          sizes={
            variant === "home"
              ? "(max-width: 639px) calc(100vw - 32px), (max-width: 1023px) 40vw, 44vw"
              : "(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          }
          className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          fallback={
            <div className="flex h-full w-full items-end justify-end p-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/85 text-primary shadow-xs">
                <Building2 className="h-5 w-5" aria-hidden="true" />
              </div>
            </div>
          }
        />

        <div
          className={cn(
            "pointer-events-none absolute inset-0 flex flex-col justify-between",
            variant === "home" ? "p-2.5 sm:p-3" : "p-4"
          )}
        >
          <div
            className={cn(
              "flex flex-wrap items-start justify-between gap-2",
              variant === "home" && "min-w-0"
            )}
          >
            <div className="flex min-w-0 flex-wrap gap-1.5">
              <Badge
                variant="primary"
                className={variant === "home" ? "px-2 text-[10px]" : undefined}
              >
                {PROPERTY_TYPE_LABELS[listing.propertyType]}
              </Badge>
              {listing.isVerified && (
                <Badge
                  variant="outline"
                  className={cn(
                    "gap-1 border-emerald-200 bg-emerald-50 text-emerald-800",
                    variant === "home" && "px-2 text-[10px]"
                  )}
                >
                  <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                  <span>Verified</span>
                </Badge>
              )}
            </div>
            <span
              className={cn(
                "max-w-full shrink-0 rounded-lg bg-foreground/85 px-2.5 py-1 font-semibold text-background",
                variant === "home" ? "text-[10px]" : "text-xs"
              )}
            >
              {GENDER_POLICY_LABELS[listing.genderPolicy]}
            </span>
          </div>

          <div className="flex items-end justify-between gap-3">
            <div
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-white/90 px-2.5 py-1 font-medium text-muted-foreground shadow-2xs backdrop-blur-xs",
                variant === "home" ? "text-[10px]" : "text-[11px]"
              )}
            >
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

      <CardContent
        className={cn(
          "flex flex-1 flex-col",
          variant === "home"
            ? "min-w-0 p-3 sm:col-start-2 sm:row-start-1 sm:w-full lg:col-auto lg:row-auto"
            : "p-5"
        )}
      >
        <div>
          <Link
            href={`/properties/${listing.id}`}
            className={cn(
              "font-bold leading-snug text-foreground transition-colors group-hover:text-primary",
              variant === "home"
                ? "block break-words text-[17px] sm:text-[18px]"
                : "text-lg"
            )}
          >
            {listing.title}
          </Link>

          <p
            className={cn(
              "mt-1 flex items-center gap-1.5 font-medium text-muted-foreground",
              variant === "home" ? "min-w-0 text-[13px]" : "mt-1.5 text-sm"
            )}
          >
            <MapPin
              className="h-3.5 w-3.5 shrink-0 text-primary"
              aria-hidden="true"
            />
            <span className={variant === "home" ? "min-w-0 break-words" : undefined}>
              {listing.locality}, {listing.cityName}
            </span>
          </p>

          {(listing.collegeShortName || listing.collegeName) && (
            <p
              className={cn(
                "flex items-center gap-1.5 font-medium text-primary",
                variant === "home" ? "mt-0.5 min-w-0 text-xs" : "mt-1 text-xs"
              )}
            >
              <GraduationCap
                className="h-3.5 w-3.5 shrink-0"
                aria-hidden="true"
              />
              <span className={variant === "home" ? "min-w-0 break-words" : "truncate"}>
                Near {listing.collegeShortName ?? listing.collegeName}
              </span>
            </p>
          )}

          {listing.nearbyLandmark &&
            (variant !== "home" ||
              !(listing.collegeShortName || listing.collegeName)) && (
            <p
              className={cn(
                "flex items-center gap-1.5 text-muted-foreground",
                variant === "home" ? "mt-0.5 min-w-0 text-xs" : "mt-1 text-xs"
              )}
            >
              <Landmark
                className="h-3.5 w-3.5 shrink-0 text-primary"
                aria-hidden="true"
              />
              <span className={variant === "home" ? "min-w-0 break-words" : "truncate"}>
                {listing.nearbyLandmark}
              </span>
            </p>
          )}
        </div>

        {/* Starting Rent & Bed Availability */}
        <div
          className={cn(
            "flex items-center justify-between gap-2",
            variant === "home"
              ? "mt-2 min-w-0 border-y border-border/70 py-1.5"
              : "mt-4 rounded-xl bg-secondary/65 px-3.5 py-2.5"
          )}
        >
          <div className="min-w-0">
            <div>
              {variant !== "home" && (
                <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  From{" "}
                </span>
              )}
              <span
                className={cn(
                  "font-mono font-bold text-foreground",
                  variant === "home" ? "text-xl sm:text-[22px]" : "text-xl"
                )}
              >
                {formatInr(listing.startingRentInr)}
              </span>
              <span className="text-xs text-muted-foreground">
                {variant === "home" ? " / month" : " / mo"}
              </span>
            </div>
            <p
              className={cn(
                "font-medium text-muted-foreground",
                variant === "home" ? "text-[11px]" : "text-[11px]"
              )}
            >
              {listing.availableRoomCount} room option
              {listing.availableRoomCount === 1 ? "" : "s"} ·{" "}
              {listing.totalAvailableBeds} bed
              {listing.totalAvailableBeds === 1 ? "" : "s"} open
            </p>
          </div>
          {listing.roomTypes.length > 0 && (
            <div
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-card px-2.5 py-1.5 text-xs font-semibold text-secondary-foreground",
                variant !== "home" && "shadow-2xs"
              )}
            >
              <BedDouble
                className="h-3.5 w-3.5 text-primary"
                aria-hidden="true"
              />
              <span>{ROOM_TYPE_LABELS[listing.roomTypes[0]]}</span>
            </div>
          )}
        </div>

        {/* Amenity Highlights */}
        <div className={cn(variant === "home" ? "mt-2.5" : "mt-4 flex-1")}>
          {visibleAmenities.length > 0 ? (
            <ul className="flex flex-wrap gap-1.5">
              {visibleAmenities.map((amenity, index) => (
                <li
                  key={amenity.id}
                  className={cn(
                    "rounded-md border border-border bg-muted/50 px-2 py-0.5 font-medium text-foreground",
                    variant === "home"
                      ? "max-w-full break-words text-[11px]"
                      : "text-xs",
                    variant === "home" && index === 2 && "hidden sm:inline-flex"
                  )}
                >
                  {amenity.name}
                </li>
              ))}
              {variant === "home" && listing.amenities.length > 2 && (
                <li className="inline-flex max-w-full rounded-md border border-border bg-card px-2 py-0.5 text-[11px] font-medium text-muted-foreground sm:hidden">
                  +{listing.amenities.length - 2} more
                </li>
              )}
              {remainingAmenityCount > 0 && (
                <li
                  className={cn(
                  "rounded-md border border-border bg-card px-2 py-0.5 font-medium text-muted-foreground",
                  variant === "home"
                    ? "hidden text-[11px] sm:inline-flex"
                    : "inline-flex text-xs"
                )}
                >
                  +{remainingAmenityCount} more
                </li>
              )}
            </ul>
          ) : (
            <p className={cn("text-xs text-muted-foreground", variant === "home" && "mt-1")}>
              Contact host or view full listing for room details.
            </p>
          )}
        </div>

        {/* Safe Host Attribution */}
        <div
          className={cn(
            "flex border-t border-border/70 text-xs text-muted-foreground",
            variant === "home"
              ? "mt-2 min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1 pt-2"
              : "mt-4 items-center justify-between pt-3",
            variant === "home" && !listing.isVerifiedOwner && "hidden sm:flex"
          )}
        >
          <span
            className={cn(
              "font-medium text-foreground",
              variant === "home"
                ? "hidden min-w-0 flex-1 break-words sm:block"
                : "truncate"
            )}
          >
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

      <CardFooter
        className={cn(
          "border-t border-border/70 bg-muted/20",
          variant === "home"
            ? "mt-auto p-2.5 sm:col-start-2 sm:row-start-2 sm:mt-0 sm:w-full lg:col-auto lg:row-auto lg:mt-auto"
            : "p-4"
        )}
      >
        <div className="flex w-full min-w-0 items-center gap-2">
          <Link
            href={`/properties/${listing.id}`}
            className={cn(
              "inline-flex min-w-0 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-3 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary-hover active:bg-primary-pressed focus-visible:hh-keyboard-focus",
              variant === "home" ? "h-11" : "h-10 px-4"
            )}
          >
            <span>View Rooms &amp; Details</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          {favouriteSlot}
        </div>
      </CardFooter>
      {variant !== "home" && <div className="px-4 pb-3"><CompareButton id={listing.id} title={listing.title} /></div>}
    </Card>
  );
}

import { CompareButton } from "./DiscoveryTools";
