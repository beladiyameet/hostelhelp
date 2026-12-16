"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  Check,
  MapPin,
  Search,
} from "lucide-react";
import { HeroImageSlider } from "@/components/home/HeroImageSlider";
import { Button } from "@/components/ui/button";
import type { CachedCityItem } from "@/lib/discovery/catalogs";
import {
  PROPERTY_TYPES,
  PROPERTY_TYPE_LABELS,
  type DiscoveryPropertyType,
} from "@/lib/discovery/constants";
import {
  buildDiscoverySearchUrl,
  parseDiscoverySearchParams,
} from "@/lib/discovery/search-params";

export function HeroSection({ cities }: { cities: CachedCityItem[] }) {
  const router = useRouter();
  const [selectedCity, setSelectedCity] = useState<string>("all");
  const [selectedPropertyType, setSelectedPropertyType] = useState<
    DiscoveryPropertyType | "all"
  >("all");

  const resolvedFilters = parseDiscoverySearchParams({
    city: selectedCity !== "all" ? selectedCity : undefined,
    propertyType:
      selectedPropertyType !== "all" ? selectedPropertyType : undefined,
  });
  const searchHref = buildDiscoverySearchUrl(resolvedFilters);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    router.push(searchHref);
  };

  return (
    <section
      id="top"
      aria-labelledby="home-hero-title"
      className="border-b border-border bg-background"
    >
      <div className="mx-auto grid w-full max-w-[84rem] items-center px-4 sm:px-6 lg:px-8 gap-y-5 pt-6 pb-7 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] md:gap-x-8 md:gap-y-6 md:py-8 lg:gap-x-10">
        <div className="min-w-0 py-1 md:pr-2">
          <p className="flex items-center gap-2.5 text-xs font-bold tracking-[0.12em] text-brand-strong uppercase">
            <span aria-hidden="true" className="h-px w-7 shrink-0 bg-champagne-gold" />
            Accommodation across Gujarat
          </p>
          <h1
            id="home-hero-title"
            className="mt-3.5 text-[clamp(1.95rem,1.3rem_+_1.75vw,3.15rem)] leading-[1.06] font-bold tracking-[-0.06em] text-brand-strong md:mt-4"
          >
            Find your stay.{" "}
            <em className="mt-0.5 block font-serif leading-[1.08] font-normal tracking-[-0.035em] text-primary">
              Focus on your future.
            </em>
          </h1>
          <p className="mt-3.5 max-w-[50ch] text-[0.9375rem] leading-relaxed text-muted-foreground lg:mt-4 lg:text-base">
            Find hostels, PGs and rooms for students and working professionals.
            Compare rent and amenities before you choose.
          </p>
          <ul className="mt-4 flex flex-wrap gap-x-3.5 gap-y-2 text-xs font-semibold text-brand-strong">
            {["Explore verified listings", "Compare monthly rent", "Compare facilities"].map((benefit) => (
              <li key={benefit} className="inline-flex items-center gap-1.5">
                <Check className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                {benefit}
              </li>
            ))}
          </ul>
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
                  onChange={(event) => setSelectedCity(event.target.value)}
                  className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="all">All Gujarat Cities</option>
                  {cities.map((city) => (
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
                  value={selectedPropertyType}
                  onChange={(event) =>
                    setSelectedPropertyType(
                      event.target.value as DiscoveryPropertyType | "all"
                    )
                  }
                  className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="all">All Stay Types</option>
                  {PROPERTY_TYPES.map((propertyType) => (
                    <option key={propertyType} value={propertyType}>
                      {PROPERTY_TYPE_LABELS[propertyType]}
                    </option>
                  ))}
                </select>
              </div>

              {/* Search CTA */}
              <div className="sm:col-span-3">
                <Button type="submit" size="lg" className="h-11 w-full">
                  <Search className="h-4 w-4" aria-hidden="true" />
                  <span>Explore Stays</span>
                </Button>
              </div>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-muted-foreground">
              <span>Search verified stays across active Gujarat cities.</span>
              <Link
                href={searchHref}
                className="font-semibold text-primary underline-offset-4 hover:underline"
              >
                More Search Filters &rarr;
              </Link>
            </div>
          </form>
        </div>

        <div className="min-w-0 md:col-start-2 md:row-start-1">
          <HeroImageSlider />
        </div>
      </div>
    </section>
  );
}
