import { Info, RotateCcw } from "lucide-react";
import { PropertyCard } from "@/components/home/PropertyCard";
import { Button } from "@/components/ui/button";
import { POPULAR_CITIES } from "@/data/cities";
import { ACCOMMODATION_CATEGORIES } from "@/data/categories";
import type {
  CitySlug,
  DemoProperty,
  PropertyCategory,
} from "@/types/accommodation";

interface FeaturedPropertiesSectionProps {
  properties: DemoProperty[];
  selectedCity: CitySlug | "all";
  selectedCategory: PropertyCategory | "all";
  onCityChange: (city: CitySlug | "all") => void;
  onCategoryChange: (category: PropertyCategory | "all") => void;
  onResetFilters: () => void;
  onInspectDemo: (property: DemoProperty) => void;
}

/**
 * Displays featured sample properties with transparent demo labeling and client-side filtering.
 */
export function FeaturedPropertiesSection({
  properties,
  selectedCity,
  selectedCategory,
  onCityChange,
  onCategoryChange,
  onResetFilters,
  onInspectDemo,
}: FeaturedPropertiesSectionProps) {
  const hasActiveFilters =
    selectedCity !== "all" || selectedCategory !== "all";

  const activeCityName =
    selectedCity === "all"
      ? "All cities"
      : POPULAR_CITIES.find((c) => c.slug === selectedCity)?.name ?? selectedCity;

  const activeCategoryName =
    selectedCategory === "all"
      ? "All stay types"
      : ACCOMMODATION_CATEGORIES.find((cat) => cat.slug === selectedCategory)
          ?.title ?? selectedCategory;

  return (
    <section
      id="featured-properties"
      aria-labelledby="featured-properties-heading"
      className="border-y border-border/70 bg-white py-14 sm:py-16"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              Featured Demo Properties
            </p>
            <h2
              id="featured-properties-heading"
              className="mt-1.5 text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
            >
              Explore sample stays across Gujarat
            </h2>
          </div>

          {/* Transparent demo disclaimer */}
          <div className="inline-flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-900">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <span>
              <strong>Demo Listings Only:</strong> Sample data for Phase 1
              preview. Not live or verified inventory.
            </span>
          </div>
        </div>

        {/* Quick filter bar */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-background px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-muted-foreground">
              Showing:
            </span>
            <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground">
              {activeCityName}
            </span>
            <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground">
              {activeCategoryName}
            </span>
            <span className="text-xs text-muted-foreground">
              ({properties.length} sample{" "}
              {properties.length === 1 ? "listing" : "listings"})
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter demo listings by city"
              value={selectedCity}
              onChange={(event) =>
                onCityChange(event.target.value as CitySlug | "all")
              }
              className="h-9 rounded-lg border border-input bg-card px-2.5 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="all">All Cities</option>
              {POPULAR_CITIES.map((city) => (
                <option key={city.id} value={city.slug}>
                  {city.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter demo listings by property type"
              value={selectedCategory}
              onChange={(event) =>
                onCategoryChange(event.target.value as PropertyCategory | "all")
              }
              className="h-9 rounded-lg border border-input bg-card px-2.5 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="all">All Types</option>
              {ACCOMMODATION_CATEGORIES.map((category) => (
                <option key={category.id} value={category.slug}>
                  {category.title}
                </option>
              ))}
            </select>

            {hasActiveFilters && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onResetFilters}
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset</span>
              </Button>
            )}
          </div>
        </div>

        {/* Property grid or honest empty filter state */}
        {properties.length > 0 ? (
          <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {properties.map((property) => (
              <PropertyCard
                key={property.id}
                property={property}
                onInspectDemo={onInspectDemo}
              />
            ))}
          </div>
        ) : (
          <div className="mt-8 rounded-2xl border border-dashed border-border bg-background p-10 text-center">
            <h3 className="text-lg font-bold text-foreground">
              No sample listings match this filter yet
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
              {activeCityName} stays are part of our Gujarat expansion roadmap.
              Reset filters to inspect all Phase 1 demo properties.
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={onResetFilters}
              className="mt-5"
            >
              Show all sample listings
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}

