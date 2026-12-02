import { ArrowUpRight, Compass, MapPin } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { POPULAR_CITIES } from "@/data/cities";
import { cn } from "@/lib/utils";
import type { CitySlug } from "@/types/accommodation";

interface PopularCitiesSectionProps {
  selectedCity: CitySlug | "all";
  onSelectCity: (city: CitySlug) => void;
}

/**
 * Displays the initial launch city (Surat) and Gujarat expansion cities.
 * Driven entirely by src/data/cities.ts so new cities can be added seamlessly.
 */
export function PopularCitiesSection({
  selectedCity,
  onSelectCity,
}: PopularCitiesSectionProps) {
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
          Pick a city card to preview matching demo properties and popular
          student neighborhoods.
        </p>
      </div>

      <div className="mt-8 grid gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
        {POPULAR_CITIES.map((city) => {
          const isSelected = selectedCity === city.slug;

          return (
            <button
              key={city.id}
              type="button"
              onClick={() => onSelectCity(city.slug)}
              className={cn(
                "group flex flex-col justify-between rounded-2xl border bg-card p-5 text-left transition-all hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
                city.isLaunchCity
                  ? "border-primary/50 bg-gradient-to-b from-secondary/60 to-card"
                  : "border-border",
                isSelected && "ring-2 ring-primary"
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
                  {city.tagline}
                </p>

                <div className="mt-3 flex flex-wrap gap-1">
                  {city.areaHighlights.map((area) => (
                    <span
                      key={area}
                      className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground"
                    >
                      {area}
                    </span>
                  ))}
                </div>
              </div>

              <p className="mt-4 border-t border-border/70 pt-3 text-[11px] font-medium text-muted-foreground">
                {city.demoScopeLabel}
              </p>
            </button>
          );
        })}
      </div>

      <div className="mt-6 flex items-center gap-2 text-xs text-muted-foreground">
        <Compass className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        <span>
          Future Gujarat rollouts including Anand and additional university
          towns are supported by the multi-city data model.
        </span>
      </div>
    </section>
  );
}

