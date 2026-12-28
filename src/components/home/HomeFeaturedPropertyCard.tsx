import Link from "next/link";
import { ArrowRight, CheckCircle2, MapPin } from "lucide-react";
import { PropertyPhotoGallery } from "@/components/discovery/PropertyPhotoGallery";
import { PROPERTY_TYPE_LABELS, GENDER_POLICY_LABELS, ROOM_TYPE_LABELS } from "@/lib/discovery/constants";
import type { PublicListingSummary } from "@/lib/discovery/data";
import { cn, formatInr } from "@/lib/utils";

interface HomeFeaturedPropertyCardProps {
  listing: PublicListingSummary;
  favouriteSlot?: React.ReactNode;
  ratingSlot?: React.ReactNode;
}

export function HomeFeaturedPropertyCard({
  listing,
  favouriteSlot,
  ratingSlot,
}: HomeFeaturedPropertyCardProps) {
  const galleryImages = listing.galleryImages ?? [];
  const visibleAmenities = listing.amenities.slice(0, 3);
  const remainingDesktopAmenityCount = Math.max(
    0,
    listing.amenities.length - 3
  );
  const remainingMobileAmenityCount = Math.max(
    0,
    listing.amenities.length - 2
  );

  return (
    <article data-hh-reveal="card" className="group flex self-stretch w-full min-w-0 max-w-[390px] flex-[1_1_310px] flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-sm motion-safe:transition-[border-color,box-shadow] motion-safe:duration-200 motion-reduce:transition-none hover:border-primary/30 hover:shadow-md focus-within:border-primary/30">
      <div className="sm:h-[180px] sm:aspect-auto">
        <PropertyPhotoGallery
          images={galleryImages}
          propertyTitle={listing.title}
          locality={listing.locality}
          cityName={listing.cityName}
          frameClassName="aspect-video sm:aspect-auto sm:h-full"
        />
      </div>

      <div className="flex flex-1 flex-col p-3.5">
        <div className="min-w-0">
          <Link
            href={`/properties/${listing.id}`}
            className="block break-words text-[17px] font-bold leading-snug text-foreground motion-safe:transition-colors motion-safe:duration-150 group-hover:text-primary focus-visible:hh-keyboard-focus sm:text-[18px]"
          >
            {listing.title}
          </Link>
          <p className="mt-0.5 flex min-w-0 items-start gap-1.5 break-words text-[13px] leading-snug text-muted-foreground">
            <MapPin
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary"
              aria-hidden="true"
            />
            <span>
              {listing.locality}, {listing.cityName}
            </span>
          </p>
          {(listing.collegeShortName || listing.collegeName) && (
            <p className="break-words text-xs font-medium leading-snug text-primary">
              Near {listing.collegeShortName ?? listing.collegeName}
            </p>
          )}
        </div>

        {ratingSlot}
        <div className="flex min-w-0 items-end justify-between gap-2">
          <div className="min-w-0">
            <p className="font-sans text-[22px] font-bold leading-tight tabular-nums text-foreground">
              {formatInr(listing.startingRentInr)}
              <span className="ml-1 text-xs font-medium tabular-nums text-muted-foreground">
                / month
              </span>
            </p>
            <p className="text-xs leading-snug text-muted-foreground">
              {listing.totalAvailableBeds} bed
              {listing.totalAvailableBeds === 1 ? "" : "s"} available
            </p>
          </div>
        </div>

        <p className="mt-0.5 break-words text-xs font-medium leading-snug text-muted-foreground">
          {PROPERTY_TYPE_LABELS[listing.propertyType]} ·{" "}
          {GENDER_POLICY_LABELS[listing.genderPolicy]}
          {listing.roomTypes.length > 0
            ? ` · ${ROOM_TYPE_LABELS[listing.roomTypes[0]]}`
            : ""}
        </p>

        <div className={cn("mt-0.5", visibleAmenities.length === 0 && "hidden")}>
          <ul className="flex flex-wrap gap-1.5">
            {visibleAmenities.map((amenity, index) => (
              <li
                key={amenity.id}
                className={cn(
                  "max-w-full break-words rounded-md border border-border bg-muted/40 px-2 py-0.5 text-[11px] font-medium leading-snug text-foreground",
                  index === 1 && "inline-flex flex-wrap items-center gap-x-1.5",
                  index === 2 && "hidden sm:inline-flex sm:flex-wrap sm:items-center sm:gap-x-1.5"
                )}
              >
                <span className="min-w-0 break-words">{amenity.name}</span>
                {index === 1 && remainingMobileAmenityCount > 0 && (
                  <span className="shrink-0 text-muted-foreground sm:hidden">
                    +{remainingMobileAmenityCount} more
                  </span>
                )}
                {index === 2 && remainingDesktopAmenityCount > 0 && (
                  <span className="shrink-0 text-muted-foreground">
                    +{remainingDesktopAmenityCount} more
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-auto flex min-w-0 items-center justify-between gap-2 pt-0.5">
          <span className="min-w-0 text-[11px] font-medium text-muted-foreground">
            {listing.isVerifiedOwner ? (
              <span className="inline-flex items-center gap-1 text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Verified Owner</span>
              </span>
            ) : listing.isVerified ? (
              "Verified listing"
            ) : null}
          </span>
          <div className="flex shrink-0 items-center gap-2">
            {favouriteSlot}
            <Link
              href={`/properties/${listing.id}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground motion-safe:transition-colors motion-safe:duration-150 hover:bg-primary-hover focus-visible:hh-keyboard-focus"
            >
              View details
              <ArrowRight className="h-3.5 w-3.5 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5 motion-safe:group-focus-within:translate-x-0.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
