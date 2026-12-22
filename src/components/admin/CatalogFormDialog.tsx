"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Building2, GraduationCap, Sparkles, X } from "lucide-react";
import {
  upsertAmenityAction,
  upsertCityAction,
  upsertCollegeAction,
} from "@/app/admin/actions";
import { useAccessibleDialog } from "@/components/admin/useAccessibleDialog";
import { Button } from "@/components/ui/button";
import {
  ADMIN_AMENITY_CATEGORIES,
  type AdminAmenityCategory,
} from "@/lib/admin/constants";
import type { AdminCatalogData } from "@/lib/admin/data";
import { humanizeEnumLabel } from "@/lib/admin/format";
import { cn } from "@/lib/utils";

export type CatalogEntityKind = "cities" | "colleges" | "amenities";

export type CatalogCityItem = AdminCatalogData["cities"][number];
export type CatalogCollegeItem = AdminCatalogData["colleges"][number];
export type CatalogAmenityItem = AdminCatalogData["amenities"][number];

export type CatalogEditTarget =
  | { kind: "cities"; item: CatalogCityItem | null }
  | { kind: "colleges"; item: CatalogCollegeItem | null }
  | { kind: "amenities"; item: CatalogAmenityItem | null };

interface CatalogFormDialogProps {
  target: CatalogEditTarget;
  cities: CatalogCityItem[];
  catalog: AdminCatalogData;
  onClose: () => void;
  onSaved: (message: string) => void;
}

const INPUT_CLASS =
  "h-10 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const LABEL_CLASS =
  "text-xs font-semibold uppercase tracking-wide text-muted-foreground";

function slugifyCatalogName(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function getKindMeta(kind: CatalogEntityKind) {
  if (kind === "cities") {
    return {
      singular: "City",
      Icon: Building2,
    };
  }
  if (kind === "colleges") {
    return {
      singular: "College",
      Icon: GraduationCap,
    };
  }
  return {
    singular: "Amenity",
    Icon: Sparkles,
  };
}

/**
 * Modal create/edit form for Cities, Colleges, and Amenities reusing
 * upsertCityAction, upsertCollegeAction, and upsertAmenityAction.
 */
export function CatalogFormDialog({
  target,
  catalog,
  cities,
  onClose,
  onSaved,
}: CatalogFormDialogProps) {
  const cityItem = target.kind === "cities" ? target.item : null;
  const collegeItem = target.kind === "colleges" ? target.item : null;
  const amenityItem = target.kind === "amenities" ? target.item : null;

  const [isPending, startTransition] = useTransition();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [slugTouched, setSlugTouched] = useState(Boolean(target.item));

  // City fields
  const [cityName, setCityName] = useState(cityItem?.name ?? "");
  const [citySlug, setCitySlug] = useState(cityItem?.slug ?? "");
  const [cityState, setCityState] = useState(cityItem?.state ?? "Gujarat");
  const [cityTagline, setCityTagline] = useState(cityItem?.tagline ?? "");
  const [cityDisplayOrder, setCityDisplayOrder] = useState(
    String(cityItem?.displayOrder ?? 0)
  );
  const [cityIsLaunch, setCityIsLaunch] = useState(
    Boolean(cityItem?.isLaunchCity)
  );

  // College fields
  const [collegeCityId, setCollegeCityId] = useState(
    collegeItem?.cityId ??
      cities.find((c) => c.isActive)?.id ??
      cities[0]?.id ??
      ""
  );
  const [collegeName, setCollegeName] = useState(collegeItem?.name ?? "");
  const [collegeShortName, setCollegeShortName] = useState(
    collegeItem?.shortName ?? ""
  );
  const [collegeSlug, setCollegeSlug] = useState(collegeItem?.slug ?? "");
  const [collegeLocality, setCollegeLocality] = useState(
    collegeItem?.locality ?? ""
  );
  const [collegeLatitude, setCollegeLatitude] = useState(
    collegeItem?.latitude !== null && collegeItem?.latitude !== undefined
      ? String(collegeItem.latitude)
      : ""
  );
  const [collegeLongitude, setCollegeLongitude] = useState(
    collegeItem?.longitude !== null && collegeItem?.longitude !== undefined
      ? String(collegeItem.longitude)
      : ""
  );

  const [verifyCollegePin,setVerifyCollegePin]=useState(false);
  // Amenity fields
  const [amenityName, setAmenityName] = useState(amenityItem?.name ?? "");
  const [amenitySlug, setAmenitySlug] = useState(amenityItem?.slug ?? "");
  const [amenityCategory, setAmenityCategory] = useState<AdminAmenityCategory>(
    amenityItem?.category ?? "general"
  );
  const [amenityIconName, setAmenityIconName] = useState(
    amenityItem?.iconName ?? ""
  );

  // Shared status
  const [isActive, setIsActive] = useState(target.item?.isActive ?? true);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);

  const slug = target.kind === "cities" ? citySlug : target.kind === "colleges" ? collegeSlug : amenitySlug;
  const duplicate = catalog[target.kind].some(item => item.id !== target.item?.id && item.slug === slug.trim()) ||
    (target.kind === "colleges" && catalog.colleges.some(item => item.id !== collegeItem?.id && item.cityId === collegeCityId && item.name === collegeName.trim()));
  const isDirty =
    target.kind === "cities"
      ? cityName !== (cityItem?.name ?? "") ||
        citySlug !== (cityItem?.slug ?? "") ||
        cityState !== (cityItem?.state ?? "") ||
        cityTagline !== (cityItem?.tagline ?? "") ||
        cityDisplayOrder !== String(cityItem?.displayOrder ?? 0) ||
        cityIsLaunch !== (cityItem?.isLaunchCity ?? false) ||
        isActive !== (cityItem?.isActive ?? true)
      : target.kind === "colleges"
        ? collegeCityId !== (collegeItem?.cityId ?? cities.find(city => city.isActive)?.id ?? cities[0]?.id ?? "") ||
          collegeName !== (collegeItem?.name ?? "") ||
          collegeShortName !== (collegeItem?.shortName ?? "") ||
          collegeSlug !== (collegeItem?.slug ?? "") ||
          collegeLocality !== (collegeItem?.locality ?? "") ||
          collegeLatitude !==
            (collegeItem?.latitude !== null &&
            collegeItem?.latitude !== undefined
              ? String(collegeItem.latitude)
              : "") ||
          collegeLongitude !==
            (collegeItem?.longitude !== null &&
            collegeItem?.longitude !== undefined
              ? String(collegeItem.longitude)
              : "") ||
          isActive !== (collegeItem?.isActive ?? true)
        : amenityName !== (amenityItem?.name ?? "") ||
          amenitySlug !== (amenityItem?.slug ?? "") ||
          amenityCategory !== (amenityItem?.category ?? "general") ||
          amenityIconName !== (amenityItem?.iconName ?? "") ||
          isActive !== (amenityItem?.isActive ?? true);

  const handleClose = () => {
    if (isPending) return;
    if (
      isDirty &&
      !window.confirm("Discard unsaved catalog changes?")
    ) {
      return;
    }
    onClose();
  };

  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);
  useDirtyLinks(isDirty);

  useAccessibleDialog({
    open: true,
    containerRef: dialogRef,
    onClose: handleClose,
    closeDisabled: isPending,
    getInitialFocus: () =>
      formRef.current?.querySelector<HTMLElement>(
        'input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled])'
      ) ?? null,
  });

  const isEdit = Boolean(target.item);
  const { singular, Icon } = getKindMeta(target.kind);
  const dialogTitle = `${isEdit ? "Edit" : "Add"} ${singular}`;

  function handleNameChange(kind: CatalogEntityKind, value: string) {
    if (kind === "cities") {
      setCityName(value);
      if (!slugTouched) setCitySlug(slugifyCatalogName(value));
    } else if (kind === "colleges") {
      setCollegeName(value);
      if (!slugTouched) setCollegeSlug(slugifyCatalogName(value));
    } else {
      setAmenityName(value);
      if (!slugTouched) setAmenitySlug(slugifyCatalogName(value));
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending || duplicate) return;

    setErrorMessage(null);
    setFieldErrors({});

    startTransition(async () => {
      if (target.kind === "cities") {
        const result = await upsertCityAction({
          id: target.item?.id ?? null,
          name: cityName,
          slug: citySlug,
          state: cityState,
          tagline: cityTagline.trim() || null,
          isLaunchCity: cityIsLaunch,
          isActive,
          displayOrder: cityDisplayOrder,
        });

        if (!result.ok) {
          setErrorMessage(result.error.message);
          setFieldErrors(result.error.fieldErrors ?? {});
          return;
        }
        onSaved(
          result.data.created
            ? `City "${cityName.trim()}" added.`
            : `City "${cityName.trim()}" updated.`
        );
        return;
      }

      if (target.kind === "colleges") {
        const result = await upsertCollegeAction({
          id: target.item?.id ?? null,
          cityId: collegeCityId,
          name: collegeName,
          shortName: collegeShortName.trim() || null,
          slug: collegeSlug,
          locality: collegeLocality,
          verifyLocation: verifyCollegePin,
          latitude: collegeLatitude.trim() === "" ? null : collegeLatitude.trim(),
          longitude:
            collegeLongitude.trim() === "" ? null : collegeLongitude.trim(),
          isActive,
        });

        if (!result.ok) {
          setErrorMessage(result.error.message);
          setFieldErrors(result.error.fieldErrors ?? {});
          return;
        }
        onSaved(
          result.data.created
            ? `College "${collegeName.trim()}" added.`
            : `College "${collegeName.trim()}" updated.`
        );
        return;
      }

      const result = await upsertAmenityAction({
        id: target.item?.id ?? null,
        name: amenityName,
        slug: amenitySlug,
        category: amenityCategory,
        iconName: amenityIconName.trim() || null,
        isActive,
      });

      if (!result.ok) {
        setErrorMessage(result.error.message);
        setFieldErrors(result.error.fieldErrors ?? {});
        return;
      }
      onSaved(
        result.data.created
          ? `Amenity "${amenityName.trim()}" added.`
          : `Amenity "${amenityName.trim()}" updated.`
      );
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/45 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="catalog-form-title"
      aria-describedby="catalog-form-description"
      onClick={() => {
        if (!isPending) handleClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-xl focus:outline-none"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary"
              aria-hidden="true"
            >
              <Icon className="h-4 w-4" />
            </span>
            <div>
              <h2
                id="catalog-form-title"
                className="text-lg font-bold text-foreground"
              >
                {dialogTitle}
              </h2>
              <p
                id="catalog-form-description"
                className="text-xs text-muted-foreground"
              >
                Changes automatically refresh public discovery and listing catalogs.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={isPending}
            aria-label="Close catalog dialog"
            className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form ref={formRef} onSubmit={handleSubmit} className="mt-5 space-y-4">
          {duplicate && <p role="alert" className="text-sm text-red-700">This slug or college name is already in use. Choose another before saving.</p>}
          {target.kind === "cities" ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="cat-city-name" className={LABEL_CLASS}>
                    City Name *
                  </label>
                  <input
                    id="cat-city-name"
                    type="text"
                    required
                    value={cityName}
                    onChange={(e) => handleNameChange("cities", e.target.value)}
                    placeholder="e.g., Surat"
                    className={cn(INPUT_CLASS, fieldErrors.name && "border-red-400")}
                  />
                  {fieldErrors.name ? (
                    <p className="text-xs text-red-700">{fieldErrors.name}</p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="cat-city-slug" className={LABEL_CLASS}>
                    Slug *
                  </label>
                  <input
                    id="cat-city-slug"
                    type="text"
                    required
                    value={citySlug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setCitySlug(e.target.value.toLowerCase());
                    }}
                    placeholder="e.g., surat"
                    className={cn(
                      INPUT_CLASS,
                      "font-mono text-xs",
                      fieldErrors.slug && "border-red-400"
                    )}
                  />
                  {fieldErrors.slug ? (
                    <p className="text-xs text-red-700">{fieldErrors.slug}</p>
                  ) : null}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="cat-city-state" className={LABEL_CLASS}>
                    State *
                  </label>
                  <input
                    id="cat-city-state"
                    type="text"
                    required
                    value={cityState}
                    onChange={(e) => setCityState(e.target.value)}
                    placeholder="Gujarat"
                    className={cn(INPUT_CLASS, fieldErrors.state && "border-red-400")}
                  />
                  {fieldErrors.state ? (
                    <p className="text-xs text-red-700">{fieldErrors.state}</p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="cat-city-order" className={LABEL_CLASS}>
                    Display Order
                  </label>
                  <input
                    id="cat-city-order"
                    type="number"
                    min={0}
                    step={1}
                    value={cityDisplayOrder}
                    onChange={(e) => setCityDisplayOrder(e.target.value)}
                    className={cn(
                      INPUT_CLASS,
                      fieldErrors.displayOrder && "border-red-400"
                    )}
                  />
                  {fieldErrors.displayOrder ? (
                    <p className="text-xs text-red-700">{fieldErrors.displayOrder}</p>
                  ) : null}
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="cat-city-tagline" className={LABEL_CLASS}>
                  Tagline (Optional)
                </label>
                <input
                  id="cat-city-tagline"
                  type="text"
                  value={cityTagline}
                  onChange={(e) => setCityTagline(e.target.value)}
                  placeholder="Short discovery subtitle for this city"
                  className={INPUT_CLASS}
                />
              </div>

              <label className="flex items-center gap-2.5 rounded-lg border border-border bg-muted/30 px-3 py-2.5 text-sm text-foreground">
                <input
                  type="checkbox"
                  checked={cityIsLaunch}
                  onChange={(e) => setCityIsLaunch(e.target.checked)}
                  className="h-4 w-4 rounded border-input accent-primary"
                />
                <span>Highlight as a Launch City on public discovery</span>
              </label>
            </>
          ) : null}

          {target.kind === "colleges" ? (
            <>
              <div className="space-y-1.5">
                <label htmlFor="cat-col-city" className={LABEL_CLASS}>
                  City *
                </label>
                <select
                  id="cat-col-city"
                  required
                  value={collegeCityId}
                  onChange={(e) => setCollegeCityId(e.target.value)}
                  className={cn(INPUT_CLASS, fieldErrors.cityId && "border-red-400")}
                >
                  <option value="">Select a city...</option>
                  {cities.map((city) => (
                    <option key={city.id} value={city.id}>
                      {city.name}, {city.state}
                      {city.isActive ? "" : " (Inactive)"}
                    </option>
                  ))}
                </select>
                {fieldErrors.cityId ? (
                  <p className="text-xs text-red-700">{fieldErrors.cityId}</p>
                ) : null}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="cat-col-name" className={LABEL_CLASS}>
                    College Name *
                  </label>
                  <input
                    id="cat-col-name"
                    type="text"
                    required
                    value={collegeName}
                    onChange={(e) => handleNameChange("colleges", e.target.value)}
                    placeholder="e.g., SVNIT Surat"
                    className={cn(INPUT_CLASS, fieldErrors.name && "border-red-400")}
                  />
                  {fieldErrors.name ? (
                    <p className="text-xs text-red-700">{fieldErrors.name}</p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="cat-col-short" className={LABEL_CLASS}>
                    Short Name (Optional)
                  </label>
                  <input
                    id="cat-col-short"
                    type="text"
                    value={collegeShortName}
                    onChange={(e) => setCollegeShortName(e.target.value)}
                    placeholder="e.g., SVNIT"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="cat-col-slug" className={LABEL_CLASS}>
                    Slug *
                  </label>
                  <input
                    id="cat-col-slug"
                    type="text"
                    required
                    value={collegeSlug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setCollegeSlug(e.target.value.toLowerCase());
                    }}
                    placeholder="e.g., svnit-surat"
                    className={cn(
                      INPUT_CLASS,
                      "font-mono text-xs",
                      fieldErrors.slug && "border-red-400"
                    )}
                  />
                  {fieldErrors.slug ? (
                    <p className="text-xs text-red-700">{fieldErrors.slug}</p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="cat-col-locality" className={LABEL_CLASS}>
                    Locality *
                  </label>
                  <input
                    id="cat-col-locality"
                    type="text"
                    required
                    value={collegeLocality}
                    onChange={(e) => setCollegeLocality(e.target.value)}
                    placeholder="e.g., Athwa / Ichchhanath"
                    className={cn(
                      INPUT_CLASS,
                      fieldErrors.locality && "border-red-400"
                    )}
                  />
                  {fieldErrors.locality ? (
                    <p className="text-xs text-red-700">{fieldErrors.locality}</p>
                  ) : null}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label htmlFor="cat-col-lat" className={LABEL_CLASS}>
                      Latitude (Optional)
                    </label>
                    <input
                      id="cat-col-lat"
                      type="number"
                      step="any"
                      min={-90}
                      max={90}
                      value={collegeLatitude}
                      onChange={(e) => setCollegeLatitude(e.target.value)}
                      placeholder="e.g., 21.1663"
                      className={cn(
                        INPUT_CLASS,
                        "font-mono text-xs",
                        fieldErrors.latitude && "border-red-400"
                      )}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="cat-col-lng" className={LABEL_CLASS}>
                      Longitude (Optional)
                    </label>
                    <input
                      id="cat-col-lng"
                      type="number"
                      step="any"
                      min={-180}
                      max={180}
                      value={collegeLongitude}
                      onChange={(e) => setCollegeLongitude(e.target.value)}
                      placeholder="e.g., 72.7833"
                      className={cn(
                        INPUT_CLASS,
                        "font-mono text-xs",
                        fieldErrors.longitude && "border-red-400"
                      )}
                    />
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  Provide both latitude and longitude together, or leave both blank.
                </p>
                <label className="flex items-start gap-2 text-sm">
                  <input type="checkbox" checked={verifyCollegePin} disabled={!collegeLatitude||!collegeLongitude}
                    onChange={event=>setVerifyCollegePin(event.target.checked)}/>
                  I verified these college coordinates.
                </label>
                {fieldErrors.latitude ? (
                  <p className="text-xs text-red-700">{fieldErrors.latitude}</p>
                ) : null}
                {fieldErrors.longitude ? (
                  <p className="text-xs text-red-700">{fieldErrors.longitude}</p>
                ) : null}
              </div>
            </>
          ) : null}

          {target.kind === "amenities" ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="cat-am-name" className={LABEL_CLASS}>
                    Amenity Name *
                  </label>
                  <input
                    id="cat-am-name"
                    type="text"
                    required
                    value={amenityName}
                    onChange={(e) => handleNameChange("amenities", e.target.value)}
                    placeholder="e.g., High-Speed Wi-Fi"
                    className={cn(INPUT_CLASS, fieldErrors.name && "border-red-400")}
                  />
                  {fieldErrors.name ? (
                    <p className="text-xs text-red-700">{fieldErrors.name}</p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="cat-am-slug" className={LABEL_CLASS}>
                    Slug *
                  </label>
                  <input
                    id="cat-am-slug"
                    type="text"
                    required
                    value={amenitySlug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setAmenitySlug(e.target.value.toLowerCase());
                    }}
                    placeholder="e.g., high-speed-wifi"
                    className={cn(
                      INPUT_CLASS,
                      "font-mono text-xs",
                      fieldErrors.slug && "border-red-400"
                    )}
                  />
                  {fieldErrors.slug ? (
                    <p className="text-xs text-red-700">{fieldErrors.slug}</p>
                  ) : null}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="cat-am-cat" className={LABEL_CLASS}>
                    Category *
                  </label>
                  <select
                    id="cat-am-cat"
                    required
                    value={amenityCategory}
                    onChange={(e) =>
                      setAmenityCategory(e.target.value as AdminAmenityCategory)
                    }
                    className={cn(
                      INPUT_CLASS,
                      fieldErrors.category && "border-red-400"
                    )}
                  >
                    {ADMIN_AMENITY_CATEGORIES.map((category) => (
                      <option key={category} value={category}>
                        {humanizeEnumLabel(category)}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.category ? (
                    <p className="text-xs text-red-700">{fieldErrors.category}</p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="cat-am-icon" className={LABEL_CLASS}>
                    Icon Name (Optional)
                  </label>
                  <input
                    id="cat-am-icon"
                    type="text"
                    value={amenityIconName}
                    onChange={(e) => setAmenityIconName(e.target.value)}
                    placeholder="e.g., wifi, shield-check"
                    className={cn(INPUT_CLASS, "font-mono text-xs")}
                  />
                </div>
              </div>
            </>
          ) : null}

          <label className="flex items-center gap-2.5 rounded-lg border border-border bg-muted/30 px-3 py-2.5 text-sm text-foreground">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded border-input accent-primary"
            />
            <span>Active (visible in public search &amp; listing forms)</span>
          </label>

          {errorMessage ? (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-800"
            >
              {errorMessage}
            </div>
          ) : null}

          <div className="flex flex-wrap justify-end gap-2.5 border-t border-border pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending || duplicate} aria-busy={isPending}>
              {isPending
                ? "Saving..."
                : isEdit
                  ? `Save ${singular}`
                  : `Create ${singular}`}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

import { useDirtyLinks } from "@/components/ui/Feedback";
