import { Suspense } from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, Building2, PlusCircle, ShieldCheck } from "lucide-react";
import { HomeFeaturedPropertyCard } from "@/components/home/HomeFeaturedPropertyCard";
import { ListingRating } from "@/components/reviews/PropertyReviews";
import { getListingRatings } from "@/lib/reviews/data";
import { FavouriteButtonSlot } from "@/components/favourites/FavouriteButtonSlot";
import { Button } from "@/components/ui/button";
import type { PublicListingSummary } from "@/lib/discovery/data";

interface FeaturedPropertiesSectionProps {
  listings: PublicListingSummary[];
  totalCount: number;
  hasError?: boolean;
}

/**
 * Displays live publicly eligible property listings fetched from
 * public_property_listings using existing discovery cards and /properties/[id] links.
 */
export async function FeaturedPropertiesSection({
  listings,
  totalCount,
  hasError = false,
}: FeaturedPropertiesSectionProps) {
  const ratings = hasError ? null : await getListingRatings(listings.map(({ id }) => id));
  return (
    <section
      id="featured-properties"
      aria-labelledby="featured-properties-heading"
      className="scroll-mt-20 border-y border-border/70 bg-white py-5 sm:py-6"
    >
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8 min-[1600px]:max-w-[1600px]">
        <div className="flex flex-col justify-between gap-2 lg:flex-row lg:items-end">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">
              Verified Properties
            </p>
            <h2
              id="featured-properties-heading"
              className="mt-1 text-[22px] leading-tight font-bold tracking-tight text-foreground sm:text-[28px]"
            >
              Explore verified stays across Gujarat
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-2 rounded-xl border border-border bg-success px-3.5 py-2 text-xs font-medium text-success-foreground">
              <ShieldCheck
                className="h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span>Admin-approved listings with live room availability</span>
            </div>

            <Button asChild variant="outline" size="sm">
              <Link href="/search">
                <span>
                  {totalCount > 0
                    ? `View all ${totalCount} ${totalCount === 1 ? "stay" : "stays"}`
                    : "Explore search"}
                </span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>

        {hasError ? (
          <div
            role="alert"
            className="mt-8 flex flex-col items-center justify-center rounded-2xl border border-red-200 bg-red-50/60 p-8 text-center"
          >
            <AlertCircle
              className="h-7 w-7 text-red-700"
              aria-hidden="true"
            />
            <h3 className="mt-3 text-base font-bold text-foreground">
              Unable to load featured listings right now
            </h3>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Please open the full search directory to view current verified
              accommodations.
            </p>
            <Button asChild variant="outline" size="sm" className="mt-4">
              <Link href="/search">Open Verified Search</Link>
            </Button>
          </div>
        ) : listings.length > 0 ? (
          <div className="mt-4 flex flex-wrap justify-center gap-4 lg:gap-5">
            {listings.map((listing) => (
              <HomeFeaturedPropertyCard
                key={listing.id}
                listing={listing}
                ratingSlot={<ListingRating summary={ratings ? ratings.get(listing.id) ?? null : undefined} />}
                favouriteSlot={
                  <Suspense fallback={<span aria-hidden="true" className="size-10" />}>
                    <FavouriteButtonSlot
                      propertyId={listing.id}
                      loginRedirectPath="/"
                    />
                  </Suspense>
                }
              />
            ))}
          </div>
        ) : (
          <div className="mt-8 rounded-2xl border border-dashed border-border bg-background p-10 text-center">
            <Building2
              className="mx-auto h-8 w-8 text-muted-foreground"
              aria-hidden="true"
            />
            <h3 className="mt-3 text-lg font-bold text-foreground">
              No verified stays are available right now
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
              Check back shortly as property owners complete verification, or
              list your hostel or PG property directly.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Button asChild variant="outline">
                <Link href="/search">Browse Search Directory</Link>
              </Button>
              <Button asChild>
                <Link href="/owner/properties/new">
                  <PlusCircle className="h-4 w-4" aria-hidden="true" />
                  <span>List Your Property</span>
                </Link>
              </Button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
