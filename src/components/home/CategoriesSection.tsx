import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Building, DoorClosed, Home, Users } from "lucide-react";
import { ACCOMMODATION_CATEGORIES } from "@/data/categories";
import {
  buildDiscoverySearchUrl,
  parseDiscoverySearchParams,
} from "@/lib/discovery/search-params";
import type { CategoryInfo } from "@/types/accommodation";

const CATEGORY_ICONS: Record<CategoryInfo["iconName"], typeof Building> = {
  building: Building,
  home: Home,
  "door-closed": DoorClosed,
  users: Users,
};

/**
 * Displays the 4 accommodation categories with visual room photography and
 * direct links to pre-filtered /search results.
 */
export function CategoriesSection() {
  return (
    <section
      id="categories"
      aria-labelledby="categories-heading"
      className="mx-auto max-w-7xl scroll-mt-20 px-4 py-6 sm:px-6 sm:py-8 lg:px-8"
    >
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">
            Accommodation Categories
          </p>
          <h2
            id="categories-heading"
            className="mt-1 text-[22px] leading-tight font-bold tracking-tight text-foreground sm:text-[28px]"
          >
            Choose the stay style that fits your routine
          </h2>
        </div>
        <p className="max-w-md text-xs leading-relaxed text-muted-foreground sm:text-sm">
          Explore hostels, PG accommodation, private rooms, and shared stays.
          Select any category to browse verified listings.
        </p>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:mt-5 sm:gap-4 lg:grid-cols-4">
        {ACCOMMODATION_CATEGORIES.map((category) => {
          const Icon = CATEGORY_ICONS[category.iconName];
          const searchFilters = parseDiscoverySearchParams({
            propertyType: category.slug.replace("-", "_"),
          });
          const categoryHref = buildDiscoverySearchUrl(searchFilters);

          return (
            <Link
              key={category.id}
              href={categoryHref}
              className="group flex min-w-0 flex-col justify-between overflow-hidden rounded-xl border border-border bg-card text-left transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div>
                {/* Category visual preview */}
                <div className="relative aspect-[16/9] w-full overflow-hidden bg-muted">
                  <Image
                    src={category.imageSrc}
                    alt={category.imageAlt}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                    className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <span
                    className="absolute left-2 top-2 flex h-8 w-8 items-center justify-center rounded-lg bg-card/95 text-primary shadow-sm transition-colors group-hover:bg-primary group-hover:text-primary-foreground sm:left-2.5 sm:top-2.5"
                    aria-hidden="true"
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                </div>

                <div className="p-2.5 pb-2 sm:p-3 sm:pb-2.5">
                  <h3 className="text-[15px] leading-tight font-bold text-foreground sm:text-[17px]">
                    {category.title}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-[13px] leading-[1.35] text-muted-foreground sm:line-clamp-3">
                    {category.description}
                  </p>
                </div>
              </div>

              <div className="mx-2.5 mb-2.5 flex min-h-9 items-end justify-between gap-1 border-t border-border/70 pt-2 text-[11px] sm:mx-3 sm:mb-3">
                <span className="font-medium text-muted-foreground">
                  {category.idealFor}
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-primary">
                  <span>Browse</span>
                  <ArrowRight
                    className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
