import { ArrowRight, Building, DoorClosed, Home, Users } from "lucide-react";
import { ACCOMMODATION_CATEGORIES } from "@/data/categories";
import { cn } from "@/lib/utils";
import type { CategoryInfo, PropertyCategory } from "@/types/accommodation";

interface CategoriesSectionProps {
  selectedCategory: PropertyCategory | "all";
  onSelectCategory: (category: PropertyCategory) => void;
}

const CATEGORY_ICONS: Record<CategoryInfo["iconName"], typeof Building> = {
  building: Building,
  home: Home,
  "door-closed": DoorClosed,
  users: Users,
};

/**
 * Displays the 4 accommodation categories: Hostels, PG accommodation, Private rooms, and Shared rooms.
 */
export function CategoriesSection({
  selectedCategory,
  onSelectCategory,
}: CategoriesSectionProps) {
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
          Select a category to filter the sample listings below by stay format.
        </p>
      </div>

      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {ACCOMMODATION_CATEGORIES.map((category) => {
          const Icon = CATEGORY_ICONS[category.iconName];
          const isActive = selectedCategory === category.slug;

          return (
            <button
              key={category.id}
              type="button"
              onClick={() => onSelectCategory(category.slug)}
              className={cn(
                "group flex flex-col justify-between rounded-2xl border bg-card p-5 text-left transition-all hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
                isActive
                  ? "border-primary ring-1 ring-primary"
                  : "border-border hover:border-primary/40"
              )}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={cn(
                      "flex h-11 w-11 items-center justify-center rounded-xl transition-colors",
                      isActive
                        ? "bg-primary text-primary-foreground"
                        : "bg-secondary text-primary group-hover:bg-primary group-hover:text-primary-foreground"
                    )}
                    aria-hidden="true"
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
                    {category.typicalRentRange}
                  </span>
                </div>

                <h3 className="mt-4 text-lg font-bold text-foreground">
                  {category.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  {category.description}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-border/70 pt-3 text-xs">
                <span className="font-medium text-muted-foreground">
                  {category.idealFor}
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-primary">
                  <span>Filter</span>
                  <ArrowRight
                    className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

