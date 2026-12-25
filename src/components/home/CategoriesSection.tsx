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

const CATEGORY_CARD_DESCRIPTIONS: Record<string, string> = {
  hostel:
    "Student residences with shared facilities and different room-sharing options.",
  pg: "Paying guest accommodation with services that vary by property.",
  "private-room": "Individual rooms for greater privacy and independent living.",
  "shared-room":
    "Shared accommodation for students and professionals looking to manage their budget.",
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

      <div className="mt-4 grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 sm:mt-5 min-[1280px]:grid-cols-4">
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
              className="group flex min-w-0 flex-col justify-between rounded-2xl border border-border bg-card text-left motion-safe:transition-[transform,translate,border-color,box-shadow] motion-safe:duration-200 motion-reduce:transition-none motion-safe:hover:-translate-y-0.5 motion-safe:active:translate-y-0 hover:border-primary/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div>
                {/* Category visual preview */}
                <div className="relative isolate h-[150px] w-full overflow-hidden rounded-t-[15px] bg-muted sm:aspect-[16/9] sm:h-auto">
                  <Image
                    src={category.imageSrc}
                    alt={category.imageAlt}
                    fill
                    sizes="(max-width: 479px) calc(100vw - 32px), (max-width: 767px) 50vw, (max-width: 1023px) 33vw, 25vw"
                    className="object-cover motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out motion-safe:group-hover:scale-[1.03] motion-safe:group-focus-visible:scale-[1.03]"
                  />
                  <span
                    className="absolute left-2 top-2 z-10 flex h-8 w-8 items-center justify-center rounded-lg bg-card/95 text-primary shadow-sm transition-colors group-hover:bg-primary group-hover:text-primary-foreground sm:left-2.5 sm:top-2.5"
                    aria-hidden="true"
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                </div>

                <div className="p-2.5 pb-2 sm:p-3 sm:pb-2.5">
                  <h3 className="break-words text-[17px] leading-tight font-bold text-foreground">
                    {category.title}
                  </h3>
                  <p className="mt-1 break-words text-[13px] leading-[1.4] text-muted-foreground">
                    {CATEGORY_CARD_DESCRIPTIONS[category.slug] ??
                      category.description}
                  </p>
                </div>
              </div>

              <div className="mx-3 mb-3 mt-2 flex min-h-9 items-center justify-between gap-2 border-t border-border/70 pt-2 text-[11px]">
                <span className="min-w-0 flex-1 break-words font-medium leading-snug text-muted-foreground">
                  {category.idealFor}
                </span>
                <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-semibold text-primary">
                  <span>Browse</span>
                  <ArrowRight
                    className="h-3.5 w-3.5 motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-hover:translate-x-0.5 motion-safe:group-focus-visible:translate-x-0.5"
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
