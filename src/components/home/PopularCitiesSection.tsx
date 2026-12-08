import Link from "next/link";
import { ArrowUpRight, Compass, MapPin } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { CachedCityItem, CachedCollegeItem } from "@/lib/discovery/catalogs";
import {
  buildDiscoverySearchUrl,
  parseDiscoverySearchParams,
} from "@/lib/discovery/search-params";
import { cn } from "@/lib/utils";

interface PopularCitiesSectionProps {
  cities: CachedCityItem[];
  colleges: CachedCollegeItem[];
}

/**
 * Displays active Gujarat cities from the cached public catalog and navigates
 * directly to /search filtered by the selected city.
 */
export function PopularCitiesSection({
  cities,
  colleges,
}: PopularCitiesSectionProps) {
  const collegesByCityId = new Map<string, CachedCollegeItem[]>();
  for (const college of colleges) {
    const existing = collegesByCityId.get(college.cityId);
    if (existing) {
      existing.push(college);
    } else {
      collegesByCityId.set(college.cityId, [college]);
    }
  }

  return (
    <section
      id="popular-cities"
      aria-labelledby="popular-cities-heading"
      className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8"
    >
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            Popular Cities
          </p>
          <h2
            id="popular-cities-heading"
            className="mt-1.5 text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
          >
            Starting in Surat, built for all of Gujarat
          </h2>
        </div>
        <p className="max-w-md text-sm text-muted-foreground">
          Pick a city card to browse verified hostels, PGs, and student rooms
          near active campus corridors.
        </p>
      </div>

      {cities.length > 0 ? (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
          {cities.map((city) => {
            const cityColleges = collegesByCityId.get(city.id) ?? [];
            const highlights = cityColleges
              .slice(0, 3)
              .map((col) => col.shortName ?? col.locality);
            const cityHref = buildDiscoverySearchUrl(
              parseDiscoverySearchParams({ city: city.slug })
            );

            return (
              <Link
                key={city.id}
                href={cityHref}
                className={cn(
                  "group flex flex-col justify-between rounded-2xl border bg-card p-5 text-left transition-all hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  city.isLaunchCity
                    ? "border-primary/50 bg-gradient-to-b from-secondary/60 to-card"
                    : "border-border"
                )}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        "flex h-9 w-9 items-center justify-center rounded-xl",
                        city.isLaunchCity
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-primary"
                      )}
                      aria-hidden="true"
                    >
                      <MapPin className="h-4 w-4" />
                    </span>
                    {city.isLaunchCity ? (
                      <Badge variant="primary">Launch City</Badge>
                    ) : (
                      <ArrowUpRight
                        className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary"
                        aria-hidden="true"
                      />
                    )}
                  </div>

                  <h3 className="mt-4 text-lg font-bold text-foreground">
                    {city.name}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    {city.tagline ??
                      `Verified hostels, PGs, and student stays across ${city.name}.`}
                  </p>

                  {highlights.length > 0 ? (
                    <div className="mt-3 flex flex-wrap gap-1">
                      {highlights.map((label, idx) => (
                        <span
                          key={`${city.id}-hl-${idx}`}
                          className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground"
                        >
                          {label}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>

                <p className="mt-4 border-t border-border/70 pt-3 text-[11px] font-medium text-muted-foreground">
                  {cityColleges.length > 0
                    ? `${cityColleges.length} ${cityColleges.length === 1 ? "campus" : "campuses"} · ${city.state}`
                    : `Browse stays in ${city.name}`}
                </p>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="mt-8 rounded-2xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
          No active cities are currently configured. Browse{" "}
          <Link href="/search" className="font-semibold text-primary hover:underline">
            all listings
          </Link>
          .
        </div>
      )}

      <div className="mt-6 flex items-center gap-2 text-xs text-muted-foreground">
        <Compass className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        <span>
          Multi-city expansion across Gujarat is managed dynamically through the
          active city catalog.
        </span>
      </div>
    </section>
  );
}
