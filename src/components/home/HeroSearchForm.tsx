"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Building2, ChevronDown, MapPin, Search, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CachedCityItem } from "@/lib/discovery/catalogs";
import { PROPERTY_TYPES, PROPERTY_TYPE_LABELS } from "@/lib/discovery/constants";
import {
  buildDiscoverySearchUrl,
  parseDiscoverySearchParams,
} from "@/lib/discovery/search-params";

const fieldClassName =
  "relative min-w-0 rounded-lg bg-muted/50 has-[select:open]:bg-info";
const labelClassName =
  "pointer-events-none absolute top-2 left-10 text-xs font-semibold text-muted-foreground";
const selectClassName =
  "hh-hero-select block min-h-14 w-full min-w-0 cursor-pointer appearance-none rounded-lg border border-border bg-transparent pt-5 pr-8 pl-10 text-base font-semibold text-foreground hover:border-brand-secondary/45 focus-visible:hh-keyboard-focus sm:text-sm forced-colors:appearance-auto forced-colors:pr-3";
const chevronClassName =
  "pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground forced-colors:hidden";
const fieldIconClassName =
  "pointer-events-none absolute top-1/2 left-3 size-[1.125rem] -translate-y-1/2 text-primary";

export function HeroSearchForm({ cities }: { cities: CachedCityItem[] }) {
  const router = useRouter();
  const [selectedCity, setSelectedCity] = useState("all");
  const [selectedPropertyType, setSelectedPropertyType] = useState("all");

  const searchHref = buildDiscoverySearchUrl(
    parseDiscoverySearchParams({
      city: selectedCity === "all" ? undefined : selectedCity,
      propertyType:
        selectedPropertyType === "all" ? undefined : selectedPropertyType,
    }),
  );

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    router.push(searchHref);
  }

  return (
    <form
      role="search"
      aria-describedby="hero-search-help"
      aria-label="Find accommodation"
      onSubmit={handleSubmit}
      className="min-w-0 md:col-span-2 md:row-start-2"
    >
      <div className="grid gap-1.5 rounded-xl border border-border bg-card p-1.5 shadow-[0_3px_10px_rgba(32,54,75,0.06)] sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:gap-2 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_auto_auto] md:items-center md:p-2">
        <div className={fieldClassName + " bg-info/35"}>
          <label htmlFor="hero-city-select" className={labelClassName}>
            City
          </label>
          <MapPin className={fieldIconClassName} aria-hidden="true" />
          <select
            id="hero-city-select"
            value={selectedCity}
            onChange={(event) => setSelectedCity(event.target.value)}
            className={selectClassName}
          >
            <option value="all">All Gujarat cities</option>
            {cities.map((city) => (
              <option key={city.id} value={city.slug}>
                {city.name}
              </option>
            ))}
          </select>
          <ChevronDown className={chevronClassName} aria-hidden="true" />
        </div>

        <div className={fieldClassName}>
          <label htmlFor="hero-category-select" className={labelClassName}>
            Accommodation type
          </label>
          <Building2 className={fieldIconClassName} aria-hidden="true" />
          <select
            id="hero-category-select"
            value={selectedPropertyType}
            onChange={(event) => setSelectedPropertyType(event.target.value)}
            className={selectClassName}
          >
            <option value="all">All stay types</option>
            {PROPERTY_TYPES.map((propertyType) => (
              <option key={propertyType} value={propertyType}>
                {PROPERTY_TYPE_LABELS[propertyType]}
              </option>
            ))}
          </select>
          <ChevronDown className={chevronClassName} aria-hidden="true" />
        </div>

        <Button type="submit" className="h-12 px-4 lg:px-6">
          <Search className="size-4" aria-hidden="true" />
          Search stays
        </Button>

        <Button asChild variant="outline" className="h-12 px-4 text-brand-strong hover:bg-info">
          <Link href={searchHref}>
            <SlidersHorizontal className="size-4" aria-hidden="true" />
            More filters
          </Link>
        </Button>
      </div>
      <p id="hero-search-help" className="mt-2 px-1 text-xs text-muted-foreground">
        Use More filters to narrow your search by monthly rent or nearby college.
      </p>
    </form>
  );
}
