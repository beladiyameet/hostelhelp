"use client";

import Image from "next/image";
import { Building2, MapPin, Search, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { POPULAR_CITIES } from "@/data/cities";
import { ACCOMMODATION_CATEGORIES } from "@/data/categories";
import type { CitySlug, PropertyCategory } from "@/types/accommodation";

interface HeroSectionProps {
  selectedCity: CitySlug | "all";
  selectedCategory: PropertyCategory | "all";
  onCityChange: (city: CitySlug | "all") => void;
  onCategoryChange: (category: PropertyCategory | "all") => void;
  onSearchSubmit: () => void;
}

/**
 * Hero section featuring the core HostelHelp tagline, demo search bar, and accommodation visual.
 */
export function HeroSection({
  selectedCity,
  selectedCategory,
  onCityChange,
  onCategoryChange,
  onSearchSubmit,
}: HeroSectionProps) {
  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSearchSubmit();
  };

  return (
    <section
      id="top"
      className="relative overflow-hidden border-b border-border/70 bg-gradient-to-b from-[#f3f7f5] via-[#faf9f6] to-[#faf9f6]"
    >
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left column: headline, copy, and search form */}
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-primary shadow-2xs">
              <Sparkles className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
              <span>Launching in Surat · Expanding across Gujarat</span>
            </div>

            <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl lg:text-[3.35rem] lg:leading-[1.1]">
              Find your stay.{" "}
              <span className="text-primary">Focus on your future.</span>
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Discover comfortable and affordable hostels, PGs and rental rooms
              near your college or workplace.
            </p>

            {/* Interactive demo search bar */}
            <form
              onSubmit={handleSubmit}
              aria-label="Search sample stays"
              className="mt-8 rounded-2xl border border-border bg-card p-3 shadow-md sm:p-4"
            >
              <div className="grid gap-3 sm:grid-cols-12 sm:items-end">
                {/* City selector */}
                <div className="sm:col-span-5">
                  <label
                    htmlFor="hero-city-select"
                    className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                  >
                    <MapPin className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    <span>City</span>
                  </label>
                  <select
                    id="hero-city-select"
                    value={selectedCity}
                    onChange={(event) =>
                      onCityChange(event.target.value as CitySlug | "all")
                    }
                    className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="all">All Gujarat Cities</option>
                    {POPULAR_CITIES.map((city) => (
                      <option key={city.id} value={city.slug}>
                        {city.name}
                        {city.isLaunchCity ? " (Launch City)" : ""}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Property type selector */}
                <div className="sm:col-span-4">
                  <label
                    htmlFor="hero-category-select"
                    className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                  >
                    <Building2
                      className="h-3.5 w-3.5 text-primary"
                      aria-hidden="true"
                    />
                    <span>Property Type</span>
                  </label>
                  <select
                    id="hero-category-select"
                    value={selectedCategory}
                    onChange={(event) =>
                      onCategoryChange(
                        event.target.value as PropertyCategory | "all"
                      )
                    }
                    className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="all">All Stay Types</option>
                    {ACCOMMODATION_CATEGORIES.map((category) => (
                      <option key={category.id} value={category.slug}>
                        {category.title}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Search button */}
                <div className="sm:col-span-3">
                  <Button type="submit" size="lg" className="h-11 w-full">
                    <Search className="h-4 w-4" aria-hidden="true" />
                    <span>Search</span>
                  </Button>
                </div>
              </div>

              <p className="mt-2.5 px-1 text-xs text-muted-foreground">
                Demo search filters the sample Phase 1 listings below. Live
                database search arrives in Phase 2.
              </p>
            </form>

            {/* Quick trust highlights (strictly factual, no inflated stats) */}
            <dl className="mt-7 grid grid-cols-3 gap-4 border-t border-border/80 pt-6 text-sm">
              <div>
                <dt className="text-xs font-medium text-muted-foreground">
                  Launch City
                </dt>
                <dd className="mt-0.5 font-semibold text-foreground">
                  Surat, Gujarat
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted-foreground">
                  Stay Formats
                </dt>
                <dd className="mt-0.5 font-semibold text-foreground">
                  Hostel, PG & Rooms
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted-foreground">
                  Direct Connect
                </dt>
                <dd className="mt-0.5 font-semibold text-foreground">
                  Owner Inquiries
                </dd>
              </div>
            </dl>
          </div>

          {/* Right column: architectural accommodation photography */}
          <div className="lg:col-span-5">
            <div className="relative overflow-hidden rounded-3xl border border-border bg-card p-2 shadow-lg">
              <div className="relative aspect-[4/3] overflow-hidden rounded-2xl">
                <Image
                  src="/images/hero-stay.jpg"
                  alt="Sunlit modern student study desk and furnished bedroom on HostelHelp"
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 42vw"
                  className="object-cover"
                />
              </div>

              <div className="mt-2 flex items-center justify-between rounded-2xl bg-secondary/70 px-4 py-3 text-xs">
                <div>
                  <p className="font-semibold text-foreground">
                    Built for students & early-career movers
                  </p>
                  <p className="text-muted-foreground">
                    Compare rent, room sharing & nearby campuses clearly
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-white px-2.5 py-1 font-semibold text-primary shadow-2xs">
                  Phase 1
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

