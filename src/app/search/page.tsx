import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AlertCircle, SearchX } from "lucide-react";
import { DiscoveryFooter } from "@/components/discovery/DiscoveryFooter";
import { DiscoveryNavbar } from "@/components/discovery/DiscoveryNavbar";
import { PaginationControls } from "@/components/discovery/PaginationControls";
import { PropertyListingCard } from "@/components/discovery/PropertyListingCard";
import { SearchFiltersPanel } from "@/components/discovery/SearchFiltersPanel";
import { FavouriteButtonSlot } from "@/components/favourites/FavouriteButtonSlot";
import { NavbarAuth } from "@/components/layout/NavbarAuth";
import { Button } from "@/components/ui/button";
import {
  getDiscoveryCatalogs,
  searchPublicListings,
} from "@/lib/discovery/data";
import {
  parseDiscoverySearchParams,
  type RawSearchParams,
} from "@/lib/discovery/search-params";

export const metadata: Metadata = {
  title: "Search Student Hostels & PGs across Gujarat | HostelHelp",
  description:
    "Browse admin-approved hostels, PGs, private rooms and shared rooms near Gujarat colleges. Filter by city, college, rent budget, room type and amenities.",
};

interface SearchPageProps {
  searchParams: Promise<RawSearchParams>;
}

function SearchResultsSkeleton() {
  return (
    <div className="grid gap-8 lg:grid-cols-12">
      <div className="hidden h-[520px] animate-pulse rounded-2xl border border-border bg-card lg:col-span-4 lg:block xl:col-span-3" />
      <div className="space-y-6 lg:col-span-8 xl:col-span-9">
        <div className="h-20 animate-pulse rounded-2xl border border-border bg-card" />
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={index}
              className="h-96 animate-pulse rounded-2xl border border-border bg-card"
            />
          ))}
        </div>
      </div>
    </div>
  );
}

async function SearchResultsContent({ searchParams }: SearchPageProps) {
  const rawParams = await searchParams;
  const filters = parseDiscoverySearchParams(rawParams);
  const catalogs = await getDiscoveryCatalogs();
  const results = await searchPublicListings(filters, catalogs);

  const selectedCity = filters.city
    ? catalogs.cities.find(
        (c) => c.slug === filters.city || c.id === filters.city
      )
    : null;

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

  return (
    <SearchFiltersPanel
      key={filterSyncKey}
      filters={filters}
      catalogs={catalogs}
      totalCount={results.totalCount}
    >
      {results.hasError ? (
        <div className="rounded-2xl border border-red-200 bg-red-50/70 p-8 text-center">
          <AlertCircle
            className="mx-auto h-8 w-8 text-red-600"
            aria-hidden="true"
          />
          <h2 className="mt-3 text-lg font-bold text-foreground">
            Unable to load listings right now
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            We encountered an error querying verified stays. Please try again in
            a moment or reset your filters.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Button asChild variant="outline">
              <Link href="/search">Reset Search</Link>
            </Button>
          </div>
        </div>
      ) : results.listings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center">
          <SearchX
            className="mx-auto h-10 w-10 text-muted-foreground"
            aria-hidden="true"
          />
          <h2 className="mt-3 text-xl font-bold text-foreground">
            {filters.page > 1 && results.totalCount > 0
              ? "No stays on this page"
              : "No matching approved stays found"}
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-sm text-muted-foreground">
            {filters.page > 1 && results.totalCount > 0
              ? `Only ${results.totalPages} page(s) of results match your current criteria.`
              : selectedCity
              ? `No approved, available stays in ${selectedCity.name} currently match all selected filters.`
              : "Try broadening your rent range, removing a few amenity filters, or searching another locality."}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button asChild>
              <Link href="/search">Clear All Filters</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/">Back to Homepage</Link>
            </Button>
          </div>
        </div>
      ) : (
        <>
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {results.listings.map((listing) => (
              <PropertyListingCard
                key={listing.id}
                listing={listing}
                favouriteSlot={
                  <Suspense fallback={null}>
                    <FavouriteButtonSlot
                      propertyId={listing.id}
                      loginRedirectPath={searchReturnPath}
                    />
                  </Suspense>
                }
              />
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
      )}
    </SearchFiltersPanel>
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
        <section className="border-b border-border/70 bg-gradient-to-b from-secondary/40 to-background py-8 sm:py-10">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              Verified Student Stays · Gujarat
            </p>
            <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
              Search Hostels, PGs &amp; Student Rooms
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Compare admin-approved properties with live bed availability, room
              sharing options, monthly rent and campus proximity.
            </p>
          </div>
        </section>

        {/* Search Workspace */}
        <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <Suspense fallback={<SearchResultsSkeleton />}>
            <SearchResultsContent searchParams={searchParams} />
          </Suspense>
        </section>
      </main>

      <DiscoveryFooter />
    </div>
  );
}
