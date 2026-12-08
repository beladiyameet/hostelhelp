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
      className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8"
    >
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            Accommodation Categories
          </p>
          <h2
            id="categories-heading"
            className="mt-1.5 text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
          >
            Choose the stay style that fits your routine
          </h2>
        </div>
        <p className="max-w-md text-sm text-muted-foreground">
          Explore hostels, PG accommodation, private rooms, and shared stays.
          Select any category to browse verified listings.
        </p>
      </div>

      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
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
              className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-border bg-card text-left transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div>
                {/* Category visual preview */}
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-muted">
                  <Image
                    src={category.imageSrc}
                    alt={category.imageAlt}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                    className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <span
                    className="absolute left-3 top-3 flex h-9 w-9 items-center justify-center rounded-xl bg-card/95 text-primary shadow-sm transition-colors group-hover:bg-primary group-hover:text-primary-foreground"
                    aria-hidden="true"
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="absolute bottom-2.5 right-2.5 rounded-full bg-card/95 px-2.5 py-1 text-[11px] font-semibold text-foreground shadow-xs">
                    {category.typicalRentRange}
                  </span>
                </div>

                <div className="p-5 pb-3">
                  <h3 className="text-lg font-bold text-foreground">
                    {category.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    {category.description}
                  </p>
                </div>
              </div>

              <div className="mx-5 mb-5 flex items-center justify-between border-t border-border/70 pt-3 text-xs">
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
