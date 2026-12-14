import { Suspense } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Compass,
  Heart,
  Home,
} from "lucide-react";
import { SeekerPortalHeader } from "@/components/dashboard/SeekerPortalHeader";
import { PropertyListingCard } from "@/components/discovery/PropertyListingCard";
import { FavouriteToggleButton } from "@/components/favourites/FavouriteToggleButton";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/session";
import { getSeekerFavouritesData } from "@/lib/favourites/data";

async function SeekerFavouritesContent() {
  const user = await requireRole(["seeker"], "/dashboard/favourites");
  const { items, hasError } = await getSeekerFavouritesData(user.id);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SeekerPortalHeader user={user} activeTab="favourites" />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              Saved Shortlist
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Saved Stays
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Compare hostels, PGs, and student rooms you have bookmarked across
              Gujarat.
            </p>
          </div>

          <Button asChild variant="outline">
            <Link href="/search">
              <Compass className="h-4 w-4" aria-hidden="true" />
              <span>Browse Verified Stays</span>
            </Link>
          </Button>
        </div>

        {hasError ? (
          <Card className="border-red-200 bg-red-50/70">
            <CardContent className="flex items-start gap-3 p-5 text-sm text-red-900">
              <AlertCircle
                className="mt-0.5 h-5 w-5 shrink-0"
                aria-hidden="true"
              />
              <div>
                <p className="font-semibold">
                  Unable to load your saved stays right now
                </p>
                <p className="mt-1 text-xs text-red-800">
                  Please refresh this page in a moment or return to search.
                </p>
              </div>
            </CardContent>
          </Card>
        ) : items.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary text-primary">
                <Heart className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-lg font-bold text-foreground">
                No saved stays yet
              </h2>
              <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
                Tap the heart icon on any verified hostel, PG, or room listing to
                shortlist it here for easy comparison.
              </p>
              <Button asChild className="mt-5">
                <Link href="/search">
                  <Compass className="h-4 w-4" aria-hidden="true" />
                  <span>Explore Verified Stays</span>
                </Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {items.map((item) =>
              item.available ? (
                <PropertyListingCard
                  key={item.favouriteId}
                  listing={item.listing}
                  favouriteSlot={
                    <FavouriteToggleButton
                      propertyId={item.propertyId}
                      initialIsFavourited={true}
                      viewerRole="seeker"
                      variant="icon"
                      refreshOnToggle={true}
                    />
                  }
                />
              ) : (
                <Card
                  key={item.favouriteId}
                  data-testid={`unavailable-favourite-${item.propertyId}`}
                  className="flex h-full flex-col justify-between border-dashed border-border bg-muted/20"
                >
                  <CardContent className="space-y-3 p-5">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                      <Home className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <span className="inline-flex items-center rounded-full border border-border bg-background px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
                        Listing currently unavailable
                      </span>
                      <h2 className="mt-2.5 text-base font-bold text-foreground">
                        Saved stay no longer active
                      </h2>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        This property is currently paused, full, or no longer
                        published in public search. You can remove it from your
                        shortlist below.
                      </p>
                    </div>
                  </CardContent>

                  <div className="border-t border-border/70 bg-background/60 p-4">
                    <FavouriteToggleButton
                      propertyId={item.propertyId}
                      initialIsFavourited={true}
                      viewerRole="seeker"
                      variant="full"
                      intentOverride="remove"
                      labelOverride="Remove from Saved Stays"
                      refreshOnToggle={true}
                    />
                  </div>
                </Card>
              )
            )}
          </div>
        )}
      </main>
    </div>
  );
}

export default function SeekerFavouritesPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background">
          <div className="h-16 border-b border-border bg-card" />
          <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
            <div className="h-9 w-56 animate-pulse rounded-xl bg-muted" />
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              <div className="h-80 animate-pulse rounded-2xl border border-border bg-card" />
              <div className="h-80 animate-pulse rounded-2xl border border-border bg-card" />
              <div className="h-80 animate-pulse rounded-2xl border border-border bg-card" />
            </div>
          </div>
        </div>
      }
    >
      <SeekerFavouritesContent />
    </Suspense>
  );
}
