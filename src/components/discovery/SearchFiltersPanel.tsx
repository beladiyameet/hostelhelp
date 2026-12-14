"use client";

import {
  ArrowUpDown,
  Filter,
  Loader2,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DISCOVERY_SORT_LABELS,
  DISCOVERY_SORT_OPTIONS,
  GENDER_POLICIES,
  GENDER_POLICY_LABELS,
  PROPERTY_TYPES,
  PROPERTY_TYPE_LABELS,
  ROOM_TYPES,
  ROOM_TYPE_LABELS,
  type DiscoveryGenderPolicy,
  type DiscoveryPropertyType,
  type DiscoveryRoomType,
  type DiscoverySortOption,
} from "@/lib/discovery/constants";
import type { DiscoveryCatalogs } from "@/lib/discovery/data";
import {
  buildDiscoverySearchUrl,
  countActiveDiscoveryFilters,
  validateDiscoveryRentRange,
  type DiscoverySearchFilters,
} from "@/lib/discovery/search-params";

interface SearchFiltersPanelProps {
  filters: DiscoverySearchFilters;
  catalogs: DiscoveryCatalogs;
  totalCount: number;
  children: React.ReactNode;
}

/**
 * Interactive filter sidebar, mobile drawer, sort bar, and active chips layout
 * synced cleanly with /search URL query parameters.
 */
export function SearchFiltersPanel({
  filters,
  catalogs,
  totalCount,
  children,
}: SearchFiltersPanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [rentError, setRentError] = useState<string | null>(null);

  const [city, setCity] = useState(filters.city ?? "");
  const [college, setCollege] = useState(filters.college ?? "");
  const [locality, setLocality] = useState(filters.locality ?? "");
  const [minRent, setMinRent] = useState(
    filters.minRent !== null ? String(filters.minRent) : ""
  );
  const [maxRent, setMaxRent] = useState(
    filters.maxRent !== null ? String(filters.maxRent) : ""
  );
  const [propertyType, setPropertyType] = useState(filters.propertyType ?? "");
  const [genderPolicy, setGenderPolicy] = useState(filters.genderPolicy ?? "");
  const [roomType, setRoomType] = useState(filters.roomType ?? "");
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>(
    filters.amenities
  );
  const [sort, setSort] = useState<DiscoverySortOption>(filters.sort);

  const activeFilterCount = countActiveDiscoveryFilters(filters);

  const selectedCityObj = useMemo(() => {
    if (!city) return null;
    return (
      catalogs.cities.find(
        (item) => item.slug === city || item.id === city
      ) ?? null
    );
  }, [city, catalogs.cities]);

  const availableColleges = useMemo(() => {
    if (!selectedCityObj) return catalogs.colleges;
    return catalogs.colleges.filter(
      (col) => col.cityId === selectedCityObj.id
    );
  }, [selectedCityObj, catalogs.colleges]);

  const navigateWithFilters = (overrides?: Partial<DiscoverySearchFilters>) => {
    const parsedMin =
      minRent.trim() && /^\d+$/.test(minRent.trim())
        ? Number.parseInt(minRent.trim(), 10)
        : null;
    const parsedMax =
      maxRent.trim() && /^\d+$/.test(maxRent.trim())
        ? Number.parseInt(maxRent.trim(), 10)
        : null;

    const nextUrl = buildDiscoverySearchUrl({
      city: city || null,
      college: college || null,
      locality: locality.trim() || null,
      minRent: parsedMin,
      maxRent: parsedMax,
      propertyType: (propertyType || null) as DiscoveryPropertyType | null,
      genderPolicy: (genderPolicy || null) as DiscoveryGenderPolicy | null,
      roomType: (roomType || null) as DiscoveryRoomType | null,
      amenities: selectedAmenities,
      sort,
      page: 1,
      ...overrides,
    });

    startTransition(() => {
      router.push(nextUrl);
    });
  };

  const handleCityChange = (nextCitySlug: string) => {
    setCity(nextCitySlug);
    if (!nextCitySlug) return;
    const cityMatch = catalogs.cities.find(
      (item) => item.slug === nextCitySlug || item.id === nextCitySlug
    );
    if (!cityMatch) return;
    const collegeMatch = catalogs.colleges.find(
      (col) => col.slug === college || col.id === college
    );
    if (collegeMatch && collegeMatch.cityId !== cityMatch.id) {
      setCollege("");
    }
  };

  const toggleAmenity = (slug: string) => {
    setSelectedAmenities((prev) =>
      prev.includes(slug) ? prev.filter((item) => item !== slug) : [...prev, slug]
    );
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const validation = validateDiscoveryRentRange(minRent, maxRent);
    if (!validation.ok) {
      setRentError(validation.message);
      return;
    }

    setRentError(null);
    setMobileFiltersOpen(false);
    navigateWithFilters({
      minRent: validation.minRent,
      maxRent: validation.maxRent,
      page: 1,
    });
  };

  const handleResetAll = () => {
    setRentError(null);
    setMobileFiltersOpen(false);
    startTransition(() => {
      router.push("/search");
    });
  };

  const handleSortChange = (nextSort: DiscoverySortOption) => {
    setSort(nextSort);
    startTransition(() => {
      router.push(
        buildDiscoverySearchUrl({
          ...filters,
          sort: nextSort,
          page: 1,
        })
      );
    });
  };

  const removeAppliedFilter = (
    key: keyof DiscoverySearchFilters,
    value?: string
  ) => {
    const next: DiscoverySearchFilters = {
      ...filters,
      page: 1,
    };
    if (key === "amenities" && value) {
      next.amenities = filters.amenities.filter((item) => item !== value);
    } else if (key === "minRent") {
      setRentError(null);
      next.minRent = null;
    } else if (key === "maxRent") {
      setRentError(null);
      next.maxRent = null;
    } else if (key === "city") {
      next.city = null;
      next.college = null;
    } else if (key === "college") {
      next.college = null;
    } else if (key === "locality") {
      next.locality = null;
    } else if (key === "propertyType") {
      next.propertyType = null;
    } else if (key === "genderPolicy") {
      next.genderPolicy = null;
    } else if (key === "roomType") {
      next.roomType = null;
    }

    startTransition(() => {
      router.push(buildDiscoverySearchUrl(next));
    });
  };

  const renderFilterFields = (idPrefix: string) => (
    <div className="space-y-5">
      <div>
        <label
          htmlFor={`${idPrefix}-city`}
          className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
        >
          City
        </label>
        <select
          id={`${idPrefix}-city`}
          name="city"
          value={city}
          onChange={(event) => handleCityChange(event.target.value)}
          className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <option value="">All Gujarat Cities</option>
          {catalogs.cities.map((item) => (
            <option key={item.id} value={item.slug}>
              {item.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label
          htmlFor={`${idPrefix}-college`}
          className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
        >
          Nearby College
        </label>
        <select
          id={`${idPrefix}-college`}
          name="college"
          value={college}
          onChange={(event) => setCollege(event.target.value)}
          className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <option value="">All Colleges</option>
          {availableColleges.map((col) => (
            <option key={col.id} value={col.slug}>
              {col.shortName ? `${col.shortName} — ${col.name}` : col.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label
          htmlFor={`${idPrefix}-locality`}
          className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
        >
          Locality, Landmark or Name
        </label>
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            id={`${idPrefix}-locality`}
            name="locality"
            type="text"
            value={locality}
            onChange={(event) => setLocality(event.target.value)}
            placeholder="e.g. Piplod, Vesu, SVNIT"
            maxLength={80}
            className="h-10 w-full rounded-xl border border-input bg-background pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
      </div>

      <div>
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Monthly Rent Budget (INR)
        </span>
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label htmlFor={`${idPrefix}-min-rent`} className="sr-only">
              Minimum Monthly Rent
            </label>
            <input
              id={`${idPrefix}-min-rent`}
              name="minRent"
              type="number"
              min={0}
              max={500000}
              step={500}
              value={minRent}
              onChange={(event) => {
                setMinRent(event.target.value);
                if (rentError) setRentError(null);
              }}
              aria-invalid={Boolean(rentError)}
              aria-describedby={rentError ? `${idPrefix}-rent-error` : undefined}
              placeholder="Min ₹"
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          <div>
            <label htmlFor={`${idPrefix}-max-rent`} className="sr-only">
              Maximum Monthly Rent
            </label>
            <input
              id={`${idPrefix}-max-rent`}
              name="maxRent"
              type="number"
              min={0}
              max={500000}
              step={500}
              value={maxRent}
              onChange={(event) => {
                setMaxRent(event.target.value);
                if (rentError) setRentError(null);
              }}
              aria-invalid={Boolean(rentError)}
              aria-describedby={rentError ? `${idPrefix}-rent-error` : undefined}
              placeholder="Max ₹"
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
        </div>
        {rentError ? (
          <p
            id={`${idPrefix}-rent-error`}
            role="alert"
            className="mt-1.5 text-xs font-medium text-red-700"
          >
            {rentError}
          </p>
        ) : null}
      </div>

      <div>
        <label
          htmlFor={`${idPrefix}-property-type`}
          className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
        >
          Property Type
        </label>
        <select
          id={`${idPrefix}-property-type`}
          name="propertyType"
          value={propertyType}
          onChange={(event) => setPropertyType(event.target.value)}
          className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <option value="">All Property Types</option>
          {PROPERTY_TYPES.map((value) => (
            <option key={value} value={value}>
              {PROPERTY_TYPE_LABELS[value]}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label
          htmlFor={`${idPrefix}-gender-policy`}
          className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
        >
          Gender Policy
        </label>
        <select
          id={`${idPrefix}-gender-policy`}
          name="genderPolicy"
          value={genderPolicy}
          onChange={(event) => setGenderPolicy(event.target.value)}
          className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <option value="">Any Policy</option>
          {GENDER_POLICIES.map((value) => (
            <option key={value} value={value}>
              {GENDER_POLICY_LABELS[value]}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label
          htmlFor={`${idPrefix}-room-type`}
          className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
        >
          Room Sharing Type
        </label>
        <select
          id={`${idPrefix}-room-type`}
          name="roomType"
          value={roomType}
          onChange={(event) => setRoomType(event.target.value)}
          className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <option value="">Any Room Type</option>
          {ROOM_TYPES.map((value) => (
            <option key={value} value={value}>
              {ROOM_TYPE_LABELS[value]}
            </option>
          ))}
        </select>
      </div>

      <div>
        <span className="mb-2 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Amenities (Matches All Selected)
        </span>
        <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
          {catalogs.amenities.map((amenity) => {
            const checked = selectedAmenities.includes(amenity.slug);
            return (
              <label
                key={amenity.id}
                className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm text-foreground transition-colors hover:bg-muted/70"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleAmenity(amenity.slug)}
                  className="h-4 w-4 rounded border-input accent-primary"
                />
                <span className="text-xs font-medium">{amenity.name}</span>
              </label>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-2 border-t border-border pt-4">
        <Button type="submit" disabled={isPending} className="w-full">
          {isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Filter className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{isPending ? "Updating..." : "Apply Filters"}</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={isPending}
          onClick={handleResetAll}
          className="w-full"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>Clear All Filters</span>
        </Button>
      </div>
    </div>
  );

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      {/* Desktop persistent filter sidebar */}
      <aside className="hidden lg:col-span-4 lg:block xl:col-span-3">
        <form
          onSubmit={handleSubmit}
          aria-label="Search filters"
          className="sticky top-22 rounded-2xl border border-border bg-card p-5 shadow-2xs"
        >
          <div className="mb-4 flex items-center justify-between border-b border-border/70 pb-3">
            <div className="flex items-center gap-2">
              <SlidersHorizontal
                className="h-4 w-4 text-primary"
                aria-hidden="true"
              />
              <h2 className="text-sm font-bold text-foreground">Filters</h2>
            </div>
            {activeFilterCount > 0 && (
              <Badge variant="primary">{activeFilterCount} active</Badge>
            )}
          </div>
          {renderFilterFields("desktop-filter")}
        </form>
      </aside>

      {/* Main results column */}
      <div className="space-y-6 lg:col-span-8 xl:col-span-9">
        {/* Top results count, mobile filter toggle & sort control */}
        <div className="rounded-2xl border border-border bg-card p-4 shadow-2xs">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-foreground">
                {totalCount === 0
                  ? "No verified stays found"
                  : `${totalCount} verified ${
                      totalCount === 1 ? "stay" : "stays"
                    } available`}
              </p>
              <p className="text-xs text-muted-foreground">
                Only admin-approved, currently available properties with open
                beds are displayed.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setMobileFiltersOpen((prev) => !prev)}
                className="lg:hidden"
              >
                <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                <span>
                  Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
                </span>
              </Button>

              <div className="flex items-center gap-2">
                <label
                  htmlFor="sort-select"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground"
                >
                  <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sort:</span>
                </label>
                <select
                  id="sort-select"
                  value={sort}
                  onChange={(event) =>
                    handleSortChange(event.target.value as DiscoverySortOption)
                  }
                  className="h-9 rounded-xl border border-input bg-background px-3 text-xs font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {DISCOVERY_SORT_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {DISCOVERY_SORT_LABELS[option]}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {activeFilterCount > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border/70 pt-3">
              <span className="text-xs font-semibold text-muted-foreground">
                Active filters:
              </span>
              {filters.city && (
                <button
                  type="button"
                  onClick={() => removeAppliedFilter("city")}
                  className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground hover:bg-secondary/80"
                >
                  <span>
                    City:{" "}
                    {catalogs.cities.find((c) => c.slug === filters.city)
                      ?.name ?? filters.city}
                  </span>
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              )}
              {filters.college && (
                <button
                  type="button"
                  onClick={() => removeAppliedFilter("college")}
                  className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground hover:bg-secondary/80"
                >
                  <span>
                    College:{" "}
                    {catalogs.colleges.find((c) => c.slug === filters.college)
                      ?.shortName ?? filters.college}
                  </span>
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              )}
              {filters.locality && (
                <button
                  type="button"
                  onClick={() => removeAppliedFilter("locality")}
                  className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground hover:bg-secondary/80"
                >
                  <span>Query: &ldquo;{filters.locality}&rdquo;</span>
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              )}
              {filters.minRent !== null && (
                <button
                  type="button"
                  onClick={() => removeAppliedFilter("minRent")}
                  className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground hover:bg-secondary/80"
                >
                  <span>Min ₹{filters.minRent.toLocaleString("en-IN")}</span>
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              )}
              {filters.maxRent !== null && (
                <button
                  type="button"
                  onClick={() => removeAppliedFilter("maxRent")}
                  className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground hover:bg-secondary/80"
                >
                  <span>Max ₹{filters.maxRent.toLocaleString("en-IN")}</span>
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              )}
              {filters.propertyType && (
                <button
                  type="button"
                  onClick={() => removeAppliedFilter("propertyType")}
                  className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground hover:bg-secondary/80"
                >
                  <span>{PROPERTY_TYPE_LABELS[filters.propertyType]}</span>
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              )}
              {filters.genderPolicy && (
                <button
                  type="button"
                  onClick={() => removeAppliedFilter("genderPolicy")}
                  className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground hover:bg-secondary/80"
                >
                  <span>{GENDER_POLICY_LABELS[filters.genderPolicy]}</span>
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              )}
              {filters.roomType && (
                <button
                  type="button"
                  onClick={() => removeAppliedFilter("roomType")}
                  className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground hover:bg-secondary/80"
                >
                  <span>{ROOM_TYPE_LABELS[filters.roomType]}</span>
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              )}
              {filters.amenities.map((slug) => {
                const label =
                  catalogs.amenities.find((a) => a.slug === slug)?.name ?? slug;
                return (
                  <button
                    key={slug}
                    type="button"
                    onClick={() => removeAppliedFilter("amenities", slug)}
                    className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground hover:bg-secondary/80"
                  >
                    <span>{label}</span>
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                );
              })}
              <button
                type="button"
                onClick={handleResetAll}
                className="text-xs font-semibold text-primary underline-offset-4 hover:underline"
              >
                Reset all
              </button>
            </div>
          )}
        </div>

        {/* Mobile collapsible filters */}
        {mobileFiltersOpen && (
          <form
            onSubmit={handleSubmit}
            aria-label="Mobile search filters"
            className="rounded-2xl border border-border bg-card p-5 shadow-xs lg:hidden"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-bold text-foreground">
                Filter Stays
              </h2>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="text-xs font-semibold text-muted-foreground hover:text-foreground"
              >
                Close
              </button>
            </div>
            {renderFilterFields("mobile-filter")}
          </form>
        )}

        {/* Server-rendered result cards & pagination */}
        {children}
      </div>
    </div>
  );
}
