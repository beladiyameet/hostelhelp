import { CategoriesSection } from "@/components/home/CategoriesSection";
import { HomeMotionObserver } from "@/components/home/HomeMotionObserver";
import { HeroSection } from "@/components/home/HeroSection";
import { PopularCitiesSection } from "@/components/home/PopularCitiesSection";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import type {
  CachedCityItem,
  CachedCollegeItem,
} from "@/lib/discovery/catalogs";

interface HomePageClientProps {
  cities: CachedCityItem[];
  colleges: CachedCollegeItem[];
  desktopAuthSlot?: React.ReactNode;
  mobileAuthSlot?: React.ReactNode;
  featuredPropertiesSlot?: React.ReactNode;
  staticMiddleSlot?: React.ReactNode;
}

/**
 * Coordinates the 9-section HostelHelp homepage using live public catalogs,
 * /search navigation, and streamed featured listings.
 */
export function HomePageClient({
  cities,
  colleges,
  desktopAuthSlot,
  mobileAuthSlot,
  featuredPropertiesSlot,
  staticMiddleSlot,
}: HomePageClientProps) {
  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-4 focus:z-50 focus:rounded-lg focus:bg-card focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-primary focus-visible:hh-keyboard-focus"
      >
        Skip to main content
      </a>

      {/* 1. Navigation */}
      <Navbar
        desktopAuthSlot={desktopAuthSlot}
        mobileAuthSlot={mobileAuthSlot}
      />

      <main id="main-content" data-hh-home tabIndex={-1} className="flex-1 scroll-mt-16">
        {/* 2. Hero and search */}
        <HeroSection cities={cities} />

        {/* 3. Accommodation categories */}
        <CategoriesSection />

        {/* 4. Popular cities */}
        <PopularCitiesSection cities={cities} colleges={colleges} />

        {/* 5. Featured verified properties */}
        {featuredPropertiesSlot}

        {/* 6-8. Value proposition, workflow steps, and owner CTA */}
        {staticMiddleSlot}
        <HomeMotionObserver />
      </main>

      {/* 9. Footer */}
      <Footer />
    </div>
  );
}
