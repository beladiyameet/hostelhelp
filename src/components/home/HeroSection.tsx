"use client";

import {
  Building2,
  CheckCircle2,
  MapPin,
  Search,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { HeroImageSlider } from "@/components/home/HeroImageSlider";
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

const VALUE_PILLS = [
  "Compare Facilities",
  "Transparent Monthly Rent",
  "Hostels, PGs & Rooms",
] as const;

/**
 * Hero section featuring the clear HostelHelp value proposition, city/type search,
 * and responsive accommodation showcase slider.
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
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8 lg:py-16">
        <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Left column: clear headline, supporting text, and search bar */}
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-primary shadow-2xs">
              <Sparkles
                className="h-3.5 w-3.5 text-amber-600"
                aria-hidden="true"
              />
              <span>Launching in Surat · Expanding across Gujarat</span>
            </div>

            <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl lg:text-[3.25rem] lg:leading-[1.1]">
              Find a hostel that{" "}
              <span className="text-primary">feels like home.</span>
            </h1>

            <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Explore hostels, PGs and student rooms near your college. Compare
              facilities, room types and monthly rent across Gujarat.
            </p>

            {/* Quick value explanation pills */}
            <ul className="mt-5 flex flex-wrap gap-2">
              {VALUE_PILLS.map((label) => (
                <li
                  key={label}
                  className="inline-flex items-center gap-1.5 rounded-full bg-secondary/80 px-3 py-1 text-xs font-semibold text-secondary-foreground"
                >
                  <CheckCircle2
                    className="h-3.5 w-3.5 text-primary"
                    aria-hidden="true"
                  />
                  <span>{label}</span>
                </li>
              ))}
            </ul>

            {/* Prominent city & accommodation type search */}
            <form
              onSubmit={handleSubmit}
              aria-label="Search student stays across Gujarat"
              className="mt-7 rounded-2xl border border-border bg-card p-3.5 shadow-md sm:p-4"
            >
              <div className="grid gap-3 sm:grid-cols-12 sm:items-end">
                {/* City selector */}
                <div className="sm:col-span-5">
                  <label
                    htmlFor="hero-city-select"
                    className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                  >
                    <MapPin
                      className="h-3.5 w-3.5 text-primary"
                      aria-hidden="true"
                    />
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

                {/* Accommodation type selector */}
                <div className="sm:col-span-4">
                  <label
                    htmlFor="hero-category-select"
                    className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                  >
                    <Building2
                      className="h-3.5 w-3.5 text-primary"
                      aria-hidden="true"
                    />
                    <span>Stay Type</span>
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

                {/* Search CTA */}
                <div className="sm:col-span-3">
                  <Button type="submit" size="lg" className="h-11 w-full">
                    <Search className="h-4 w-4" aria-hidden="true" />
                    <span>Search</span>
                  </Button>
                </div>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-muted-foreground">
                <span>Filters the sample demo listings below.</span>
                <Link
                  href={(() => {
                    const params = new URLSearchParams();
                    if (selectedCity !== "all") {
                      params.set("city", selectedCity);
                    }
                    if (selectedCategory !== "all") {
                      params.set(
                        "propertyType",
                        selectedCategory.replace("-", "_")
                      );
                    }
                    const qs = params.toString();
                    return qs ? `/search?${qs}` : "/search";
                  })()}
                  className="font-semibold text-primary underline-offset-4 hover:underline"
                >
                  Open Live Verified Search &rarr;
                </Link>
              </div>
            </form>

            {/* Key platform pillars */}
            <dl className="mt-7 grid grid-cols-3 gap-4 border-t border-border/80 pt-5 text-sm">
              <div>
                <dt className="text-xs font-medium text-muted-foreground">
                  Starting In
                </dt>
                <dd className="mt-0.5 font-semibold text-foreground">
                  Surat, Gujarat
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted-foreground">
                  Options
                </dt>
                <dd className="mt-0.5 font-semibold text-foreground">
                  Single & Shared
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted-foreground">
                  Clarity
                </dt>
                <dd className="mt-0.5 font-semibold text-foreground">
                  Rent & Facilities
                </dd>
              </div>
            </dl>
          </div>

          {/* Right column: responsive accommodation image slider */}
          <div className="min-w-0 lg:col-span-6">
            <HeroImageSlider />
          </div>
        </div>
      </div>
    </section>
  );
}
