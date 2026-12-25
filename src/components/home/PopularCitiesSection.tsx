import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, MapPin } from "lucide-react";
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

const CITY_IMAGE_BY_SLUG: Partial<
  Record<CachedCityItem["slug"], { src: string; alt: string; position: string }>
> = {
  surat: {
    src: "/images/cities/surat.jpg",
    alt: "Modern city landmark and development in Surat",
    position: "50% 50%",
  },
  vadodara: {
    src: "/images/cities/Vadodara.webp",
    alt: "Historic palace architecture in Vadodara",
    position: "50% 50%",
  },
  ahmedabad: {
    src: "/images/cities/Ahmedabad.jpg",
    alt: "Modern bridge and riverfront in Ahmedabad",
    position: "50% 55%",
  },
  gandhinagar: {
    src: "/images/cities/Gandhinagar-city.jpg",
    alt: "Modern city towers and arterial roads in Gandhinagar",
    position: "50% 50%",
  },
  anand: {
    src: "/images/cities/Anand-city.jpg",
    alt: "Industrial and institutional architecture in Anand",
    position: "50% 50%",
  },
  rajkot: {
    src: "/images/cities/Rajkot-city.jpg",
    alt: "Historic stone architecture in Rajkot",
    position: "50% 50%",
  },
};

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
      className="mx-auto max-w-7xl scroll-mt-20 px-4 py-6 sm:px-6 sm:py-8 lg:px-8"
    >
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">
            Popular Cities
          </p>
          <h2
            id="popular-cities-heading"
            className="mt-1 text-[22px] leading-tight font-bold tracking-tight text-foreground sm:text-[28px]"
          >
            Starting in Surat, built for all of Gujarat
          </h2>
        </div>
        <p className="max-w-md text-xs leading-relaxed text-muted-foreground sm:text-sm">
          Pick a city card to browse verified hostels, PGs, and student rooms
          near active campus corridors.
        </p>
      </div>

      {cities.length > 0 ? (
        <div className="mt-4 grid grid-cols-1 gap-4 min-[560px]:grid-cols-2 sm:mt-5 md:grid-cols-3 lg:grid-cols-5">
          {cities.map((city) => {
            const cityColleges = collegesByCityId.get(city.id) ?? [];
            const highlights = cityColleges
              .slice(0, 2)
              .map((col) => col.shortName ?? col.locality);
            const cityHref = buildDiscoverySearchUrl(
              parseDiscoverySearchParams({ city: city.slug })
            );
            const cityImage = CITY_IMAGE_BY_SLUG[city.slug];
            return (
              <Link
                key={city.id}
                href={cityHref}
                className={cn(
                  "group flex min-w-0 flex-col overflow-hidden rounded-xl border bg-card text-left motion-safe:transition-[transform,translate,border-color,box-shadow] motion-safe:duration-200 motion-safe:ease-out motion-reduce:transition-none motion-safe:hover:-translate-y-0.5 motion-safe:active:translate-y-0 hover:border-primary/40 hover:shadow-md focus-visible:hh-keyboard-focus",
                  city.isLaunchCity ? "border-primary/50" : "border-border"
                )}
              >
                <div className="relative h-[160px] w-full overflow-hidden bg-muted sm:aspect-[16/10] sm:h-auto">
                  {cityImage ? (
                    <Image
                      src={cityImage.src}
                      alt={cityImage.alt}
                      fill
                      sizes="(max-width: 559px) calc(100vw - 32px), (max-width: 767px) 50vw, (max-width: 1023px) 33vw, 20vw"
                      className="object-cover motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out motion-safe:group-hover:scale-[1.03] motion-safe:group-focus-visible:scale-[1.03]"
                      style={{ objectPosition: cityImage.position }}
                    />
                  ) : (
                    <div className="flex h-full items-end p-3">
                      <MapPin className="h-5 w-5 text-primary" aria-hidden="true" />
                    </div>
                  )}
                  <div className="absolute right-2 top-2 flex items-center gap-1">
                    {city.isLaunchCity ? (
                      <Badge
                        variant="primary"
                        className="px-1.5 py-0.5 text-[10px] sm:px-2 sm:py-1 sm:text-xs"
                      >
                        Launch City
                      </Badge>
                    ) : (
                      <ArrowUpRight
                        className="h-7 w-7 rounded-full border border-white/70 bg-card/90 p-1.5 text-primary shadow-sm motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out motion-safe:group-hover:translate-x-0.5 motion-safe:group-focus-visible:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                </div>
                <div className="p-2.5 sm:p-3">
                  <h3 className="text-[17px] leading-tight font-bold text-foreground">
                    {city.name}
                  </h3>
                  <p className="mt-1 hidden line-clamp-2 text-[12px] leading-[1.35] text-muted-foreground sm:block sm:text-[13px]">
                    {city.tagline ??
                      `Verified hostels, PGs, and student stays across ${city.name}.`}
                  </p>

                  {highlights.length > 0 ? (
                    <div className="mt-2 hidden flex-wrap gap-1 sm:flex">
                      {highlights.map((label, idx) => (
                        <span
                          key={`${city.id}-hl-${idx}`}
                          className="max-w-full truncate rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium text-foreground sm:text-[11px]"
                        >
                          {label}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>

                <p className="mt-auto border-t border-border/70 px-3 py-2.5 text-[11px] font-medium leading-snug text-muted-foreground">
                  {cityColleges.length > 0 ? (
                    <>
                      <span className="sm:hidden">
                        {cityColleges.length}{" "}
                        {cityColleges.length === 1 ? "campus" : "campuses"}
                      </span>
                      <span className="hidden sm:inline">
                        {cityColleges.length}{" "}
                        {cityColleges.length === 1 ? "campus" : "campuses"} ·{" "}
                        {city.state}
                      </span>
                    </>
                  ) : (
                    `Browse stays in ${city.name}`
                  )}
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
    </section>
  );
}
