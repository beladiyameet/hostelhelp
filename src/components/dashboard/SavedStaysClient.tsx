"use client";

import { useMemo, useState } from "react";
import { AlertCircle, Search } from "lucide-react";
import { PropertyListingCard } from "@/components/discovery/PropertyListingCard";
import { FavouriteToggleButton } from "@/components/favourites/FavouriteToggleButton";
import { EmptyStateCard } from "@/components/layout/EmptyStateCard";
import { Card, CardContent } from "@/components/ui/card";
import type { SavedFavouriteItem } from "@/lib/favourites/data";
import { Heart, Home } from "lucide-react";

export function SavedStaysClient({ items }: { items: SavedFavouriteItem[] }) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("default");
  const [availability, setAvailability] = useState("all");

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    const result = items.filter((item) => {
      if (availability === "available" && !item.available) return false;
      if (availability === "unavailable" && item.available) return false;
      if (!normalized) return true;
      if (!item.available) return false;
      const listing = item.listing;
      return [
        listing.title,
        listing.cityName,
        listing.locality,
        listing.collegeName,
        listing.collegeShortName,
      ].some((value) => value?.toLowerCase().includes(normalized));
    });

    if (sort === "default") return result;

    return result.sort((a, b) => {
      if (!a.available) return b.available ? 1 : 0;
      if (!b.available) return -1;
      const rentDifference = a.listing.startingRentInr - b.listing.startingRentInr;
      return sort === "rent_asc" ? rentDifference : -rentDifference;
    });
  }, [availability, items, query, sort]);

  if (items.length === 0) {
    return (
      <EmptyStateCard
        icon={<Heart className="h-6 w-6" aria-hidden="true" />}
        title="No saved stays yet"
        description="Shortlist a verified hostel, PG or room to compare it here."
        primaryAction={{ label: "Explore Stays", href: "/search" }}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-3 rounded-2xl border border-border bg-card p-4 md:grid-cols-[minmax(0,1fr)_auto_auto]">
        <label className="relative block">
          <span className="sr-only">Search saved stays</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search name, city or college"
            className="h-11 w-full rounded-xl border border-input bg-background pl-10 pr-3 text-sm motion-safe:transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <select
          aria-label="Sort saved stays"
          value={sort}
          onChange={(event) => setSort(event.target.value)}
          className="h-11 rounded-xl border border-input bg-background px-3 text-sm"
        >
          <option value="default">Default order</option>
          <option value="rent_asc">Rent: Low to High</option>
          <option value="rent_desc">Rent: High to Low</option>
        </select>
        <select
          aria-label="Filter saved stays by availability"
          value={availability}
          onChange={(event) => setAvailability(event.target.value)}
          className="h-11 rounded-xl border border-input bg-background px-3 text-sm"
        >
          <option value="all">All saved stays</option>
          <option value="available">Available stays</option>
          <option value="unavailable">Unavailable stays</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <AlertCircle className="mx-auto h-6 w-6 text-muted-foreground" aria-hidden="true" />
            <p className="mt-3 font-semibold">No matching saved stays</p>
            <button type="button" onClick={() => { setQuery(""); setSort("default"); setAvailability("all"); }} className="mt-3 text-sm font-semibold text-primary hover:underline">
              Clear filters
            </button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) =>
            item.available ? (
              <PropertyListingCard
                key={item.favouriteId}
                listing={item.listing}
                favouriteSlot={
                  <FavouriteToggleButton propertyId={item.propertyId} initialIsFavourited viewerRole="seeker" variant="icon" refreshOnToggle />
                }
              />
            ) : (
              <Card key={item.favouriteId} className="border-dashed">
                <CardContent className="space-y-3 p-5">
                  <Home className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
                  <h2 className="font-bold">Saved stay no longer active</h2>
                  <p className="text-xs text-muted-foreground">This property is not currently published in public search.</p>
                  <FavouriteToggleButton propertyId={item.propertyId} initialIsFavourited viewerRole="seeker" variant="full" intentOverride="remove" labelOverride="Remove from Saved Stays" refreshOnToggle />
                </CardContent>
              </Card>
            )
          )}
        </div>
      )}
    </div>
  );
}
