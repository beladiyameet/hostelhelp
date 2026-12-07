"use client";

import { useActionState, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, Save } from "lucide-react";
import {
  savePropertyAmenitiesAction,
  type OwnerActionState,
} from "@/app/owner/actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { CatalogAmenity, OwnerPropertyAmenity } from "@/lib/owner/data";
import {
  AMENITY_CATEGORY_LABELS,
  type DbAmenityCategory,
} from "@/lib/owner/validation";

const INITIAL_STATE: OwnerActionState = { status: "idle" };

interface AmenitiesSelectorProps {
  propertyId: string;
  amenitiesCatalog: CatalogAmenity[];
  selectedAmenities: OwnerPropertyAmenity[];
  canManageAmenities: boolean;
}

/**
 * Dynamic multi-select amenities picker backed by public.amenities and public.property_amenities.
 */
export function AmenitiesSelector({
  propertyId,
  amenitiesCatalog,
  selectedAmenities,
  canManageAmenities,
}: AmenitiesSelectorProps) {
  const [state, formAction, isPending] = useActionState(
    savePropertyAmenitiesAction,
    INITIAL_STATE
  );

  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    selectedAmenities.map((a) => a.amenity_id)
  );
  const [notesById, setNotesById] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      selectedAmenities.map((a) => [a.amenity_id, a.notes ?? ""])
    )
  );

  const grouped = useMemo(() => {
    const map = new Map<DbAmenityCategory, CatalogAmenity[]>();
    for (const item of amenitiesCatalog) {
      const list = map.get(item.category) ?? [];
      list.push(item);
      map.set(item.category, list);
    }
    return Array.from(map.entries());
  }, [amenitiesCatalog]);

  const toggleAmenity = (amenityId: string) => {
    if (!canManageAmenities) return;
    setSelectedIds((prev) =>
      prev.includes(amenityId)
        ? prev.filter((id) => id !== amenityId)
        : [...prev, amenityId]
    );
  };

  if (amenitiesCatalog.length === 0) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-950">
        No active amenities found in the database catalog yet.
      </div>
    );
  }

  return (
    <form
      action={formAction}
      className="space-y-5 rounded-2xl border border-border bg-card p-6 shadow-xs"
    >
      <input type="hidden" name="propertyId" value={propertyId} />
      {selectedIds.map((id) => (
        <input key={id} type="hidden" name="amenityIds" value={id} />
      ))}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-foreground">
            Facilities & Amenities ({selectedIds.length} selected)
          </h3>
          <p className="text-xs text-muted-foreground">
            Select all amenities available to residents at this stay.
          </p>
        </div>
        {canManageAmenities ? (
          <Button type="submit" size="sm" disabled={isPending}>
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                <span>Save Amenities</span>
              </>
            )}
          </Button>
        ) : null}
      </div>

      {!canManageAmenities ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950">
          Amenities cannot be changed while this property is archived,
          suspended, or awaiting verification review.
        </div>
      ) : null}

      {state.status === "error" && state.message ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{state.message}</span>
        </div>
      ) : null}

      {state.status === "success" && state.message ? (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{state.message}</span>
        </div>
      ) : null}

      <div className="space-y-6">
        {grouped.map(([category, items]) => (
          <fieldset key={category} className="space-y-3">
            <legend className="text-xs font-bold uppercase tracking-wider text-primary">
              {AMENITY_CATEGORY_LABELS[category] ?? category}
            </legend>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((amenity) => {
                const isChecked = selectedIds.includes(amenity.id);
                return (
                  <div
                    key={amenity.id}
                    className={cn(
                      "rounded-xl border p-3 transition-colors",
                      isChecked
                        ? "border-primary bg-secondary/60"
                        : "border-border bg-background"
                    )}
                  >
                    <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-foreground">
                      <input
                        type="checkbox"
                        disabled={!canManageAmenities}
                        checked={isChecked}
                        onChange={() => toggleAmenity(amenity.id)}
                        className="h-4 w-4 rounded accent-primary"
                      />
                      <span>{amenity.name}</span>
                    </label>
                    {isChecked ? (
                      <input
                        type="text"
                        name={`note_${amenity.id}`}
                        disabled={!canManageAmenities}
                        value={notesById[amenity.id] ?? ""}
                        onChange={(e) =>
                          setNotesById((prev) => ({
                            ...prev,
                            [amenity.id]: e.target.value,
                          }))
                        }
                        placeholder="Optional note (e.g. 24x7, extra charge)"
                        className="mt-2 h-8 w-full rounded-lg border border-input bg-card px-2.5 text-xs text-foreground placeholder:text-muted-foreground/70"
                      />
                    ) : null}
                  </div>
                );
              })}
            </div>
          </fieldset>
        ))}
      </div>
    </form>
  );
}
