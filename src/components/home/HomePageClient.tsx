import { CategoriesSection } from "@/components/home/CategoriesSection";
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
      {/* 1. Navigation */}
      <Navbar
        desktopAuthSlot={desktopAuthSlot}
        mobileAuthSlot={mobileAuthSlot}
      />

      <main id="main-content" className="flex-1">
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
      </main>

      {/* 9. Footer */}
      <Footer />
    </div>
  );
}
