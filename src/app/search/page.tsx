import { DiscoveryMap } from "@/components/maps/DiscoveryMap";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SearchX } from "lucide-react";
import { DiscoveryFooter } from "@/components/discovery/DiscoveryFooter";
import { DiscoveryNavbar } from "@/components/discovery/DiscoveryNavbar";
import { PaginationControls } from "@/components/discovery/PaginationControls";
import { PropertyListingCard } from "@/components/discovery/PropertyListingCard";
import { ListingRating } from "@/components/reviews/PropertyReviews";
import { getListingRatings } from "@/lib/reviews/data";
import { SearchFiltersPanel } from "@/components/discovery/SearchFiltersPanel";
import { SearchPageSkeleton } from "@/components/discovery/SearchPageSkeleton";
import { FavouriteButtonSlot } from "@/components/favourites/FavouriteButtonSlot";
import { NavbarAuth } from "@/components/layout/NavbarAuth";
import { Button } from "@/components/ui/button";
import {
  getDiscoveryCatalogs,
  searchPublicListings,
} from "@/lib/discovery/data";
import {
  buildDiscoverySearchUrl,
  isSearchPageOutOfRange,
  parseDiscoverySearchParams,
  type RawSearchParams,
} from "@/lib/discovery/search-params";

export const metadata: Metadata = {
  title: "Explore Stays",
  description:
    "Browse admin-approved hostels, PGs, private rooms and shared rooms near Gujarat colleges. Filter by city, college, rent budget, room type and amenities.",
};

interface SearchPageProps {
  searchParams: Promise<RawSearchParams>;
}

async function SearchResultsContent({ searchParams }: SearchPageProps) {
  const rawParams = await searchParams;
  const filters = parseDiscoverySearchParams(rawParams);
  const catalogs = await getDiscoveryCatalogs();
  const results = await searchPublicListings(filters, catalogs, {
    includeGalleryImages: true,
  });
  const ratings = await getListingRatings(results.listings.map(({ id }) => id));
  const isOutOfRangePage = isSearchPageOutOfRange(
    filters.page,
    results.totalPages,
    results.totalCount
  );

  const filterSyncKey = JSON.stringify(filters);
  const queryBuilder = new URLSearchParams();
  for (const [key, val] of Object.entries(rawParams)) {
    if (typeof val === "string" && val.length > 0) {
      queryBuilder.set(key, val);
    } else if (Array.isArray(val)) {
      for (const item of val) {
        if (item.length > 0) queryBuilder.append(key, item);
      }
    }
  }
  const searchReturnPath = queryBuilder.toString()
    ? `/search?${queryBuilder.toString()}`
    : "/search";

  const resultContent = results.hasError ? null : results.listings.length === 0 ? (
    <div className="rounded-2xl border border-dashed border-border bg-card p-6 text-center sm:p-9">
      <SearchX
        className="mx-auto h-10 w-10 text-muted-foreground"
        aria-hidden="true"
      />
      <h3 className="mt-3 text-lg font-bold text-foreground">
        {isOutOfRangePage
          ? "This results page is no longer available."
          : "No matching stays found"}
      </h3>
      <p className="mx-auto mt-2 max-w-lg text-sm text-muted-foreground">
        {isOutOfRangePage
          ? `There are ${results.totalPages} page(s) of results for these filters. Return to the first page to see matching stays.`
          : "Try a nearby city, a wider budget or fewer selected amenities."}
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {isOutOfRangePage ? (
          <Button asChild>
            <Link
              href={`${buildDiscoverySearchUrl({ ...filters, page: 1 })}#search-results-heading`}
            >
              View first page
            </Link>
          </Button>
        ) : (
          <Button asChild>
            <Link href="/search#search-toolbar">Clear filters</Link>
          </Button>
        )}
        <Button asChild variant="outline">
          <Link href="#search-toolbar">Adjust search</Link>
        </Button>
      </div>
    </div>
  ) : (
    <>
      <div
        className={
          filters.view === "split"
            ? "grid grid-cols-1 gap-4 min-[1440px]:grid-cols-2"
            : "hh-results-in grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4"
        }
      >
        {results.listings.map((listing) => (
          <div key={listing.id} data-map-property={listing.id} className="grid min-w-0">
          <PropertyListingCard
            listing={listing}
            variant="explore"
            ratingSlot={<ListingRating summary={ratings ? ratings.get(listing.id) ?? null : undefined} />}
            returnPath={searchReturnPath}
            favouriteSlot={
              <Suspense fallback={null}>
                <FavouriteButtonSlot
                  propertyId={listing.id}
                  loginRedirectPath={searchReturnPath}
                />
              </Suspense>
            }
          />
          </div>
        ))}
      </div>

      <PaginationControls
        filters={filters}
        currentPage={results.page}
        totalPages={results.totalPages}
        totalCount={results.totalCount}
        pageSize={results.pageSize}
      />
    </>
  );

  return (
    <>
    <DeviceTools search={results.hasError ? undefined : searchReturnPath} />
    <SearchFiltersPanel
      key={filterSyncKey}
      filters={filters}
      catalogs={catalogs}
      totalCount={results.totalCount}
      hasError={results.hasError}
    >
      <nav className="mb-4 flex flex-wrap items-center gap-2" aria-label="Search view">
        {(["grid","map","split"] as const).map(view=><Link key={view} aria-current={(filters.view??"grid")===view?"page":undefined}
          href={buildDiscoverySearchUrl({...filters,view})} className={"rounded-lg border px-3 py-2 text-sm capitalize "+((filters.view??"grid")===view?"bg-primary text-primary-foreground":"")}>{view}</Link>)}
        {filters.college&&<span className="text-sm">College radius {([null,1,3,5] as const).map(km=><Link key={km??0}
          className="ml-2 underline" aria-current={(filters.radiusKm??null)===km?"page":undefined}
          href={buildDiscoverySearchUrl({...filters,radiusKm:km,page:1})}>{km?km+" km":"Any"}</Link>)}</span>}
      </nav>
      {filters.radiusKm&&results.hasError&&<p role="status">College proximity is unavailable. Clear the radius to search by the regular filters.</p>}
      {filters.view==="map"||filters.view==="split"?<DiscoveryMap key={searchReturnPath} search={queryBuilder.toString()} split={filters.view==="split"}>{resultContent}</DiscoveryMap>:resultContent}
    </SearchFiltersPanel>
    </>
  );
}

export default function SearchPage({ searchParams }: SearchPageProps) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <DiscoveryNavbar
        activeRoute="search"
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
        {/* Page Header Banner */}
        <section className="border-b border-border/70 bg-background py-4 sm:py-5">
          <div className="mx-auto max-w-[1720px] px-4 sm:px-6 lg:px-8 2xl:px-10">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-primary">
              Explore stays
            </p>
            <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Find your next stay in Gujarat
            </h1>
            <p className="mt-2 max-w-[60ch] text-sm leading-relaxed text-muted-foreground">
              Compare listed rent, room types and amenities near your college or workplace. Listings marked Demo are fictional.
            </p>
          </div>
        </section>

        <section className="mx-auto max-w-[1720px] px-4 py-2 sm:px-6 sm:py-3 lg:px-8 2xl:px-10">
          <Suspense fallback={<SearchPageSkeleton />}>
            <SearchResultsContent searchParams={searchParams} />
          </Suspense>
        </section>
      </main>

      <DiscoveryFooter />
    </div>
  );
}

import { DeviceTools } from "@/components/discovery/DiscoveryTools";
