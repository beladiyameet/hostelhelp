import { Suspense } from "react";
import Link from "next/link";
import { AlertCircle, Compass } from "lucide-react";
import { SeekerPortalHeader } from "@/components/dashboard/SeekerPortalHeader";
import { SavedStaysClient } from "@/components/dashboard/SavedStaysClient";
import { AccountSavedSearchesPanel } from "@/components/discovery/AccountSavedSearchesPanel";
import { getMySavedSearches } from "@/app/saved-searches/actions";
import { PortalPageHeader } from "@/components/layout/PortalPageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/session";
import { getSeekerFavouritesData } from "@/lib/favourites/data";

async function SeekerFavouritesContent() {
  const user = await requireRole(["seeker"], "/dashboard/favourites");
  const [{ items, hasError }, savedSearches] = await Promise.all([
    getSeekerFavouritesData(user.id),
    getMySavedSearches(),
  ]);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SeekerPortalHeader user={user} activeTab="favourites" />

      <main className="hh-portal-main">
        <PortalPageHeader
          eyebrow="Saved Shortlist"
          title="Saved Stays"
          description="Compare hostels, PGs, and student rooms you have bookmarked across Gujarat."
          actions={
            <Button asChild variant="outline">
              <Link href="/search">
                <Compass className="h-4 w-4" aria-hidden="true" />
                <span>Explore Stays</span>
              </Link>
            </Button>
          }
        />

        <AccountSavedSearchesPanel
          status={savedSearches.status}
          initialItems={savedSearches.items}
        />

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
        ) : (
          <SavedStaysClient items={items} />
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
