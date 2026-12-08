import { Suspense } from "react";
import { FeaturedPropertiesSection } from "@/components/home/FeaturedPropertiesSection";
import { HomePageClient } from "@/components/home/HomePageClient";
import { HowItWorksSection } from "@/components/home/HowItWorksSection";
import { OwnerCtaSection } from "@/components/home/OwnerCtaSection";
import { WhyChooseSection } from "@/components/home/WhyChooseSection";
import { GuestAuthActions } from "@/components/layout/GuestAuthActions";
import { NavbarAuth } from "@/components/layout/NavbarAuth";
import {
  getCachedPublicCatalogs,
  type CachedPublicCatalogs,
} from "@/lib/discovery/catalogs";
import { searchPublicListings } from "@/lib/discovery/data";
import { parseDiscoverySearchParams } from "@/lib/discovery/search-params";

function FeaturedPropertiesSkeleton() {
  return (
    <section
      id="featured-properties"
      aria-label="Loading featured verified properties"
      className="border-y border-border/70 bg-white py-14 sm:py-16"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="h-14 w-72 animate-pulse rounded-xl bg-muted/70" />
        <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              key={index}
              className="h-96 animate-pulse rounded-2xl border border-border bg-card"
            />
          ))}
        </div>
      </div>
    </section>
  );
}

async function FeaturedPropertiesSlot({
  catalogs,
}: {
  catalogs: CachedPublicCatalogs;
}) {
  const filters = parseDiscoverySearchParams({ page: "1" });
  const results = await searchPublicListings(filters, catalogs);

  return (
    <FeaturedPropertiesSection
      listings={results.listings.slice(0, 6)}
      totalCount={results.totalCount}
      hasError={results.hasError}
    />
  );
}

export default async function HomePage() {
  const catalogs = await getCachedPublicCatalogs();

  return (
    <HomePageClient
      cities={catalogs.cities}
      colleges={catalogs.colleges}
      desktopAuthSlot={
        <Suspense fallback={<GuestAuthActions layout="desktop" />}>
          <NavbarAuth layout="desktop" />
        </Suspense>
      }
      mobileAuthSlot={
        <Suspense fallback={<GuestAuthActions layout="mobile" />}>
          <NavbarAuth layout="mobile" />
        </Suspense>
      }
      featuredPropertiesSlot={
        <Suspense fallback={<FeaturedPropertiesSkeleton />}>
          <FeaturedPropertiesSlot catalogs={catalogs} />
        </Suspense>
      }
      staticMiddleSlot={
        <>
          <WhyChooseSection />
          <HowItWorksSection />
          <OwnerCtaSection />
        </>
      }
    />
  );
}
