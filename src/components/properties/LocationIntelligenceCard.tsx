"use client";

import { useState } from "react";
import { Compass, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  NEARBY_CATEGORIES,
  NEARBY_CATEGORY_LABELS,
  NEARBY_RADIUS_METERS,
  type NearbyCategory,
} from "@/lib/maps/location-intel";

interface LocationIntelligenceCardProps {
  hasPublicPin: boolean;
  providerEnabled: boolean;
}

/**
 * On-demand "What's nearby" card for public property detail pages.
 * Never fires requests automatically on page load, search cards, or map pans.
 * Fails closed honestly when zero-budget external quota protection is not enabled.
 */
export function LocationIntelligenceCard({
  hasPublicPin,
  providerEnabled,
}: LocationIntelligenceCardProps) {
  const [selectedCategory, setSelectedCategory] = useState<NearbyCategory>("bus_stop");
  const [requested, setRequested] = useState(false);

  return (
    <section
      aria-label="What's nearby"
      className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Compass className="size-5 text-primary" aria-hidden="true" />
          <div>
            <h2 className="text-base font-bold text-foreground">What&apos;s nearby</h2>
            <p className="text-xs text-muted-foreground">
              Explore essential services within {NEARBY_RADIUS_METERS / 1000} km (loaded on demand only).
            </p>
          </div>
        </div>
      </div>

      {!hasPublicPin ? (
        <p className="flex items-center gap-2 rounded-xl border border-border/70 bg-muted/25 px-3.5 py-2.5 text-xs text-muted-foreground">
          <MapPin className="size-4 shrink-0" aria-hidden="true" />
          Nearby discovery is available only for listings with a verified public map pin and owner consent.
        </p>
      ) : (
        <div className="space-y-3">
          {!providerEnabled ? (
            <p
              role="status"
              className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950"
            >
              External nearby-service and travel-time lookups are disabled under the zero-budget protection policy. Verified registered college straight-line distances remain available above.
            </p>
          ) : (
            <>
              <div className="flex flex-wrap gap-1.5">
                {NEARBY_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setSelectedCategory(cat);
                      setRequested(false);
                    }}
                    className={
                      selectedCategory === cat
                        ? "rounded-lg bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground"
                        : "rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground/80 hover:bg-muted"
                    }
                  >
                    {NEARBY_CATEGORY_LABELS[cat]}
                  </button>
                ))}
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRequested(true)}
              >
                Load nearby {NEARBY_CATEGORY_LABELS[selectedCategory].toLowerCase()}
              </Button>

              {requested ? (
                <p role="status" className="text-xs text-muted-foreground">
                  No external lookup executed in this build.
                </p>
              ) : null}
            </>
          )}
        </div>
      )}
    </section>
  );
}
