import { Suspense } from "react";
import { FeaturedPropertiesSection } from "@/components/home/FeaturedPropertiesSection";
import { HomePageClient } from "@/components/home/HomePageClient";
import { HowItWorksSection } from "@/components/home/HowItWorksSection";
import { OwnerCtaSection } from "@/components/home/OwnerCtaSection";
import { WhyChooseSection } from "@/components/home/WhyChooseSection";
import { GuestAuthActions } from "@/components/layout/GuestAuthActions";
import { NavbarAuth } from "@/components/layout/NavbarAuth";
import {
  getPublicCatalogsWithFallback,
  type CachedPublicCatalogs,
} from "@/lib/discovery/catalogs";
import { searchPublicListings } from "@/lib/discovery/data";
import { parseDiscoverySearchParams } from "@/lib/discovery/search-params";

function FeaturedPropertiesSkeleton() {
  return (
    <section
      id="featured-properties"
      aria-label="Loading featured verified properties"
      className="border-y border-border/70 bg-white py-6 sm:py-8"
    >
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8 min-[1600px]:max-w-[1600px]">
        <div className="h-14 w-72 motion-safe:animate-pulse rounded-xl bg-muted/70" />
        <div className="mt-4 flex flex-wrap justify-center gap-4 lg:gap-5">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="h-full w-full min-w-0 max-w-[390px] flex-[1_1_310px] motion-safe:animate-pulse overflow-hidden rounded-2xl border border-border bg-card"
            >
              <div className="aspect-video bg-muted/70" />
              <div className="space-y-3 p-3.5">
                <div className="h-5 w-3/4 rounded bg-muted/70" />
                <div className="h-4 w-1/2 rounded bg-muted/70" />
                <div className="h-7 w-2/5 rounded bg-muted/70" />
                <div className="h-4 w-4/5 rounded bg-muted/70" />
                <div className="h-8 w-full rounded bg-muted/70" />
              </div>
            </div>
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
  const results = await searchPublicListings(filters, catalogs, {
    includeGalleryImages: true,
  });

  return (
    <FeaturedPropertiesSection
      listings={results.listings.slice(0, 6)}
      totalCount={results.totalCount}
      hasError={results.hasError}
    />
  );
}

export default async function HomePage() {
  const catalogs = await getPublicCatalogsWithFallback();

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
