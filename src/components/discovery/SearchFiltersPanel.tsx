"use client";

import {
  ArrowUpDown,
  IndianRupee,
  Building2,
  Users,
  BedDouble,
  ListChecks,
  Check,
  ChevronDown,
  Filter,
  Loader2,
  RotateCcw,
  Search,
  Share2,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type FormEvent,
  type ReactNode,
} from "react";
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
import {
  countDiscoverySearchDraftFilters,
  createDiscoverySearchDraft,
  createEmptyDiscoverySearchDraft,
  getActiveSearchBudgetPreset,
  SEARCH_BUDGET_PRESETS,
  type DiscoverySearchDraft,
} from "@/lib/discovery/search-ui";
import { formatInr } from "@/lib/utils";

interface SearchFiltersPanelProps {
  filters: DiscoverySearchFilters;
  catalogs: DiscoveryCatalogs;
  totalCount: number;
  hasError: boolean;
  children: ReactNode;
}

interface AppliedFilterChip {
  key: string;
  label: string;
  remove: () => void;
}

const fieldClassName =
  "h-11 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground shadow-sm outline-none transition-colors placeholder:text-muted-foreground hover:border-primary/40 focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60";

const iconButtonClassName =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-border bg-background px-3 text-sm font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60";

function getBudgetSummary(minRent: string, maxRent: string): string {
  const preset = getActiveSearchBudgetPreset(minRent, maxRent);
  if (preset !== null) {
    return SEARCH_BUDGET_PRESETS.find((item) => item.maxRent === preset)?.label ?? "";
  }
  if (minRent.trim() && maxRent.trim()) {
    return `${formatInr(Number(minRent))} – ${formatInr(Number(maxRent))}`;
  }
  if (minRent.trim()) return `From ${formatInr(Number(minRent))}`;
  if (maxRent.trim()) return `Up to ${formatInr(Number(maxRent))}`;
  return "Any monthly budget";
}

export function SearchFiltersPanel({
  filters,
  catalogs,
  totalCount,
  hasError,
  children,
}: SearchFiltersPanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const mobileDialogRef = useRef<HTMLDialogElement>(null);
  const mobileFilterTriggerRef = useRef<HTMLButtonElement>(null);
  const toolbarRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 64rem)");
    function dismiss(event?: Event) {
      const open = toolbarRef.current?.querySelector<HTMLDetailsElement>("details[open]");
      if (open && !(event?.target instanceof Node && open.contains(event.target))) open.open = false;
    }
    function resize() {
      dismiss();
      if (desktop.matches) mobileDialogRef.current?.close();
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    desktop.addEventListener("change", resize);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
      desktop.removeEventListener("change", resize);
    };
  }, []);

  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [rentError, setRentError] = useState<string | null>(null);
  const [draft, setDraft] = useState<DiscoverySearchDraft>(() =>
    createDiscoverySearchDraft(filters)
  );
  const {
    city,
    college,
    locality,
    minRent,
    maxRent,
    propertyType,
    genderPolicy,
    roomType,
    amenities: selectedAmenities,
  } = draft;
  const [sort, setSort] = useState<DiscoverySortOption>(filters.sort);
  const [amenityQuery, setAmenityQuery] = useState("");
  const [showAllAmenities, setShowAllAmenities] = useState(false);
  const [shareMessage, setShareMessage] = useState("");
  const [shareFallbackUrl, setShareFallbackUrl] = useState<string | null>(null);

  const activeFilterCount = countActiveDiscoveryFilters(filters);
  const pendingFilterCount = countDiscoverySearchDraftFilters(draft);

  const updateDraft = (patch: Partial<DiscoverySearchDraft>) => {
    setDraft((previous) => ({ ...previous, ...patch }));
  };
  const setCollege = (value: string) => updateDraft({ college: value });
  const setLocality = (value: string) => updateDraft({ locality: value });
  const setMinRent = (value: string) => updateDraft({ minRent: value });
  const setMaxRent = (value: string) => updateDraft({ maxRent: value });
  const setPropertyType = (value: DiscoveryPropertyType | "") =>
    updateDraft({ propertyType: value });
  const setGenderPolicy = (value: DiscoveryGenderPolicy | "") =>
    updateDraft({ genderPolicy: value });
  const setRoomType = (value: DiscoveryRoomType | "") =>
    updateDraft({ roomType: value });
  const setSelectedAmenities = (
    update: string[] | ((previous: string[]) => string[])
  ) => {
    setDraft((previous) => ({
      ...previous,
      amenities:
        typeof update === "function"
          ? update(previous.amenities)
          : update,
    }));
  };

  const selectedCityObj = useMemo(
    () =>
      catalogs.cities.find(
        (item) => item.slug === city || item.id === city
      ) ?? null,
    [city, catalogs.cities]
  );
  const availableColleges = useMemo(
    () =>
      selectedCityObj
        ? catalogs.colleges.filter((item) => item.cityId === selectedCityObj.id)
        : catalogs.colleges,
    [selectedCityObj, catalogs.colleges]
  );
  const filteredAmenities = useMemo(() => {
    const query = amenityQuery.trim().toLocaleLowerCase();
    if (!query) return catalogs.amenities;
    return catalogs.amenities.filter((amenity) =>
      `${amenity.name} ${amenity.slug} ${amenity.category}`
        .toLocaleLowerCase()
        .includes(query)
    );
  }, [amenityQuery, catalogs.amenities]);
  const resetDraftToApplied = () => {
    setDraft(createDiscoverySearchDraft(filters));
    setAmenityQuery("");
    setShowAllAmenities(false);
    setRentError(null);
  };
  useEffect(() => {
    if (!mobileFiltersOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileFiltersOpen]);

  const openMobileFilters = (resetDraft = true) => {
    if (resetDraft) resetDraftToApplied();
    const dialog = mobileDialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    setMobileFiltersOpen(true);
  };

  const closeMobileFilters = () => {
    const dialog = mobileDialogRef.current;
    if (dialog?.open) {
      dialog.close();
    } else {
      setMobileFiltersOpen(false);
    }
  };

  const handleMobileDialogClose = () => {
    setMobileFiltersOpen(false);
    resetDraftToApplied();
    requestAnimationFrame(() => mobileFilterTriggerRef.current?.focus());
  };

  const handleCityChange = (nextCity: string) => {
    const nextCityObj = catalogs.cities.find(
      (item) => item.slug === nextCity || item.id === nextCity
    );
    const selectedCollege = catalogs.colleges.find(
      (item) => item.slug === draft.college || item.id === draft.college
    );
    updateDraft({
      city: nextCity,
      college:
        nextCityObj && selectedCollege?.cityId !== nextCityObj.id
          ? ""
          : draft.college,
    });
  };

  const getSearchUrlFromDraft = (
    overrides: Partial<DiscoverySearchFilters> = {}
  ) => {
    const parsedMin = minRent.trim() ? Number.parseInt(minRent.trim(), 10) : null;
    const parsedMax = maxRent.trim() ? Number.parseInt(maxRent.trim(), 10) : null;
    return buildDiscoverySearchUrl({
      city: city || null,
      college: college || null,
      locality: locality.trim() || null,
      minRent: parsedMin,
      maxRent: parsedMax,
      propertyType: propertyType || null,
      genderPolicy: genderPolicy || null,
      roomType: roomType || null,
      amenities: selectedAmenities,
      view: filters.view,
      radiusKm: college === filters.college ? filters.radiusKm : null,
      sort,
      page: 1,
      ...overrides,
    });
  };

  const focusRentField = (form: HTMLFormElement) => {
    const input = form.querySelector<HTMLInputElement>('input[name="minRent"]');
    if (input) {
      input.closest("details")?.setAttribute("open", "");
      input.focus();
      return;
    }

    if (!window.matchMedia("(min-width: 64rem)").matches) {
      openMobileFilters(false);
      requestAnimationFrame(() => {
        const field = mobileDialogRef.current?.querySelector<HTMLInputElement>('input[name="minRent"]');
        field?.closest("details")?.setAttribute("open", "");
        field?.focus();
      });
      return;
    }

    const desktopBudget = document.getElementById("desktop-filter-budget");
    desktopBudget?.setAttribute("open", "");
    desktopBudget
      ?.querySelector<HTMLInputElement>('input[name="minRent"]')
      ?.focus();
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validation = validateDiscoveryRentRange(minRent, maxRent);
    if (!validation.ok) {
      setRentError(validation.message);
      focusRentField(event.currentTarget);
      return;
    }

    setRentError(null);
    const nextUrl = getSearchUrlFromDraft({
      minRent: validation.minRent,
      maxRent: validation.maxRent,
      page: 1,
    });
    toolbarRef.current?.querySelector("details[open]")?.removeAttribute("open");
    closeMobileFilters();
    startTransition(() => router.push(nextUrl));
  };

  const clearPendingFilters = () => {
    setDraft(createEmptyDiscoverySearchDraft());
    setAmenityQuery("");
    setShowAllAmenities(false);
    setRentError(null);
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
    const next: DiscoverySearchFilters = { ...filters, page: 1 };
    if (key === "amenities" && value) {
      next.amenities = filters.amenities.filter((item) => item !== value);
    } else if (key === "minRent" || key === "maxRent") {
      next.minRent = null;
      next.maxRent = null;
    } else if (key === "city") {
      next.city = null;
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

    startTransition(() => router.push(buildDiscoverySearchUrl(next)));
  };

  const appliedChips: AppliedFilterChip[] = [];
  const appliedCity = filters.city
    ? catalogs.cities.find(
        (item) => item.slug === filters.city || item.id === filters.city
      )
    : undefined;
  const appliedCollege = filters.college
    ? catalogs.colleges.find(
        (item) => item.slug === filters.college || item.id === filters.college
      )
    : undefined;

  if (filters.city) {
    appliedChips.push({
      key: "city",
      label: appliedCity?.name ?? filters.city,
      remove: () => removeAppliedFilter("city"),
    });
  }
  if (filters.college) {
    appliedChips.push({
      key: "college",
      label: appliedCollege?.shortName ?? appliedCollege?.name ?? filters.college,
      remove: () => removeAppliedFilter("college"),
    });
  }
  if (filters.locality) {
    appliedChips.push({
      key: "locality",
      label: `“${filters.locality}”`,
      remove: () => removeAppliedFilter("locality"),
    });
  }
  if (filters.minRent !== null || filters.maxRent !== null) {
    const rentLabel =
      filters.minRent !== null && filters.maxRent !== null
        ? `${formatInr(filters.minRent)} – ${formatInr(filters.maxRent)}`
        : filters.maxRent !== null
          ? `Up to ${formatInr(filters.maxRent)}`
          : `From ${formatInr(filters.minRent ?? 0)}`;
    appliedChips.push({
      key: "rent",
      label: rentLabel,
      remove: () => removeAppliedFilter("minRent"),
    });
  }
  if (filters.propertyType) {
    appliedChips.push({
      key: "propertyType",
      label: PROPERTY_TYPE_LABELS[filters.propertyType],
      remove: () => removeAppliedFilter("propertyType"),
    });
  }
  if (filters.genderPolicy) {
    appliedChips.push({
      key: "genderPolicy",
      label: GENDER_POLICY_LABELS[filters.genderPolicy],
      remove: () => removeAppliedFilter("genderPolicy"),
    });
  }
  if (filters.roomType) {
    appliedChips.push({
      key: "roomType",
      label: ROOM_TYPE_LABELS[filters.roomType],
      remove: () => removeAppliedFilter("roomType"),
    });
  }
  for (const slug of filters.amenities) {
    const amenity = catalogs.amenities.find((item) => item.slug === slug);
    appliedChips.push({
      key: `amenity-${slug}`,
      label: amenity?.name ?? slug,
      remove: () => removeAppliedFilter("amenities", slug),
    });
  }

  const selectedCity = filters.city
    ? catalogs.cities.find(
        (item) => item.slug === filters.city || item.id === filters.city
      )
    : undefined;
  const selectedCollege = filters.college
    ? catalogs.colleges.find(
        (item) => item.slug === filters.college || item.id === filters.college
      )
    : undefined;
  const contextLabel =
    selectedCity?.name ??
    selectedCollege?.shortName ??
    selectedCollege?.name ??
    (filters.locality ? `“${filters.locality}”` : "");
  const resultsLabel = hasError
    ? "Search temporarily unavailable"
    : totalCount === 0
      ? "No verified stays match this search"
      : `${totalCount.toLocaleString("en-IN")} verified stay${
          totalCount === 1 ? "" : "s"
        }${contextLabel ? ` in ${contextLabel}` : ""}`;

  const budgetPreset = getActiveSearchBudgetPreset(minRent, maxRent);
  const selectedAmenityNames = selectedAmenities.map(
    (slug) =>
      catalogs.amenities.find((item) => item.slug === slug)?.name ??
      slug.replaceAll("-", " ")
  );

  const renderFilterGroups = (prefix: string) => {
    const desktop = prefix === "desktop-filter";
    const options = {
      budget: [IndianRupee, "Monthly budget"],
      "property-type": [Building2, "Accommodation"],
      "gender-policy": [Users, "Gender"],
      "room-type": [BedDouble, "Room sharing"],
      amenities: [ListChecks, "Amenities"],
    } as const;
    const group = (
      id: keyof typeof options,
      title: string,
      summary: string,
      body: ReactNode,
      clear: () => void,
      canClear: boolean
    ) => {
      const [Icon, label] = options[id];
      return (
      <details
        name={desktop ? "explore-filters" : undefined}
        id={`${prefix}-${id}`}
        key={id}
        className={desktop
          ? "group relative min-w-0 rounded-xl border border-border bg-card open:border-primary hover:border-primary/50"
          : "group rounded-xl border border-border/80 bg-background"}
      >
        <summary
          id={`${prefix}-${id}-summary`}
          aria-controls={`${prefix}-${id}-content`}
          aria-label={desktop ? title + ": " + summary : undefined}
          title={desktop ? title + ": " + summary : undefined}
          className={`flex cursor-pointer list-none items-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden ${desktop ? "h-11 gap-1 px-2 text-xs font-semibold xl:gap-1.5 xl:px-3 xl:text-[13px]" : "justify-between gap-3 px-3.5 py-3"}`}
        >
          {desktop ? (
            <>
              <Icon className="hidden size-4 shrink-0 text-primary min-[1180px]:block" aria-hidden />
              <span className="min-w-0 flex-1 truncate">
                {canClear ? (id === "amenities" ? "Amenities (" + selectedAmenities.length + ")" : summary) : label}
              </span>
              {canClear && <Check className="size-3 shrink-0 text-primary" aria-hidden />}
            </>
          ) : (
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-foreground">
              {title}
            </span>
            <span className="block truncate text-xs text-muted-foreground">
              {summary}
            </span>
          </span>
          )}
          <ChevronDown
            className="h-4 w-4 shrink-0 text-muted-foreground motion-safe:transition-transform group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>
        <div
          id={`${prefix}-${id}-content`}
          className={desktop
            ? `hh-dropdown-in absolute top-full z-40 mt-2 max-h-[min(40dvh,20rem)] w-80 space-y-3 overflow-y-auto overscroll-contain rounded-2xl border border-border bg-card p-4 shadow-lg ${id === "amenities" || id === "room-type" ? "right-0" : "left-0"}`
            : "space-y-3 border-t border-border/70 px-3.5 py-3.5"}
        >
          <div className="flex items-center justify-end">
            {desktop && <span className="mr-auto text-sm font-bold">{title}</span>}
            <button
              type="button"
              onClick={clear}
              disabled={!canClear}
              className="text-xs font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:text-muted-foreground disabled:no-underline"
            >
              Clear
            </button>
          </div>
          {body}
        </div>
      </details>
      );
    };

    const amenitiesQuery = amenityQuery.trim();
    const shownAmenities = showAllAmenities || amenitiesQuery
      ? filteredAmenities
      : filteredAmenities.slice(0, 8);

    return (
      <div className={desktop ? "grid min-w-0 flex-1 grid-cols-[1.1fr_1.15fr_0.85fr_1fr_1fr] gap-2" : "space-y-2.5"}>
        {group(
          "budget",
          "Monthly budget",
          getBudgetSummary(minRent, maxRent),
          <>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor={`${prefix}-min-rent`} className="sr-only">
                  Minimum monthly rent
                </label>
                <input
                  id={`${prefix}-min-rent`}
                  name="minRent"
                  type="number"
                  min={0}
                  max={500000}
                  step={1}
                  value={minRent}
                  onChange={(event) => {
                    setMinRent(event.target.value);
                    if (rentError) setRentError(null);
                  }}
                  aria-invalid={Boolean(rentError)}
                  aria-describedby={rentError ? `${prefix}-rent-error` : undefined}
                  placeholder="Min ₹"
                  className={fieldClassName}
                />
              </div>
              <div>
                <label htmlFor={`${prefix}-max-rent`} className="sr-only">
                  Maximum monthly rent
                </label>
                <input
                  id={`${prefix}-max-rent`}
                  name="maxRent"
                  type="number"
                  min={0}
                  max={500000}
                  step={1}
                  value={maxRent}
                  onChange={(event) => {
                    setMaxRent(event.target.value);
                    if (rentError) setRentError(null);
                  }}
                  aria-invalid={Boolean(rentError)}
                  aria-describedby={rentError ? `${prefix}-rent-error` : undefined}
                  placeholder="Max ₹"
                  className={fieldClassName}
                />
              </div>
            </div>
            {rentError && (
              <p
                id={`${prefix}-rent-error`}
                role="alert"
                className="text-xs font-medium text-red-700"
              >
                {rentError}
              </p>
            )}
            <div className="grid grid-cols-2 gap-2">
              {SEARCH_BUDGET_PRESETS.map((preset) => (
                <button
                  key={preset.maxRent}
                  type="button"
                  aria-pressed={budgetPreset === preset.maxRent}
                  onClick={() => {
                    setMinRent("");
                    setMaxRent(String(preset.maxRent));
                    setRentError(null);
                  }}
                  className={`min-h-10 rounded-lg border px-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    budgetPreset === preset.maxRent
                      ? "border-primary bg-secondary text-primary"
                      : "border-border bg-card text-foreground hover:border-primary/40 hover:bg-muted"
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </>,
          () => {
            setMinRent("");
            setMaxRent("");
            setRentError(null);
          },
          Boolean(minRent.trim() || maxRent.trim())
        )}
        {group(
          "property-type",
          "Accommodation type",
          propertyType ? PROPERTY_TYPE_LABELS[propertyType] : "All types",
          <div>
            <label htmlFor={`${prefix}-property-type-select`} className="sr-only">
              Accommodation type
            </label>
            <select
              id={`${prefix}-property-type-select`}
              value={propertyType}
              onChange={(event) =>
                setPropertyType(event.target.value as DiscoveryPropertyType | "")
              }
              className={fieldClassName}
            >
              <option value="">All accommodation types</option>
              {PROPERTY_TYPES.map((value) => (
                <option key={value} value={value}>
                  {PROPERTY_TYPE_LABELS[value]}
                </option>
              ))}
            </select>
          </div>,
          () => setPropertyType(""),
          Boolean(propertyType)
        )}
        {group(
          "gender-policy",
          "Gender preference",
          genderPolicy ? GENDER_POLICY_LABELS[genderPolicy] : "Any policy",
          <div>
            <label htmlFor={`${prefix}-gender-policy-select`} className="sr-only">
              Gender preference
            </label>
            <select
              id={`${prefix}-gender-policy-select`}
              value={genderPolicy}
              onChange={(event) =>
                setGenderPolicy(event.target.value as DiscoveryGenderPolicy | "")
              }
              className={fieldClassName}
            >
              <option value="">Any gender policy</option>
              {GENDER_POLICIES.map((value) => (
                <option key={value} value={value}>
                  {GENDER_POLICY_LABELS[value]}
                </option>
              ))}
            </select>
          </div>,
          () => setGenderPolicy(""),
          Boolean(genderPolicy)
        )}
        {group(
          "room-type",
          "Room sharing type",
          roomType ? ROOM_TYPE_LABELS[roomType] : "Any room type",
          <div>
            <label htmlFor={`${prefix}-room-type-select`} className="sr-only">
              Room sharing type
            </label>
            <select
              id={`${prefix}-room-type-select`}
              value={roomType}
              onChange={(event) =>
                setRoomType(event.target.value as DiscoveryRoomType | "")
              }
              className={fieldClassName}
            >
              <option value="">Any room type</option>
              {ROOM_TYPES.map((value) => (
                <option key={value} value={value}>
                  {ROOM_TYPE_LABELS[value]}
                </option>
              ))}
            </select>
          </div>,
          () => setRoomType(""),
          Boolean(roomType)
        )}
        {group(
          "amenities",
          "Amenities and facilities",
          selectedAmenities.length
            ? selectedAmenityNames.join(", ")
            : "Any listed facilities",
          <div className="space-y-3">
            {selectedAmenityNames.length > 0 && (
              <ul
                aria-label="Selected amenities"
                className="flex flex-wrap gap-1.5"
              >
                {selectedAmenityNames.map((name, index) => (
                  <li
                    key={`${selectedAmenities[index]}-${index}`}
                    className="inline-flex max-w-full items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-secondary-foreground"
                  >
                    <span className="break-words">{name}</span>
                    <button
                      type="button"
                      aria-label={`Remove pending amenity ${name}`}
                      onClick={() =>
                        setSelectedAmenities((previous) =>
                          previous.filter(
                            (slug) => slug !== selectedAmenities[index]
                          )
                        )
                      }
                      className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div>
              <label
                htmlFor={`${prefix}-amenity-search`}
                className="sr-only"
              >
                Search amenities
              </label>
              <input
                id={`${prefix}-amenity-search`}
                type="search"
                value={amenityQuery}
                onChange={(event) => setAmenityQuery(event.target.value)}
                placeholder="Search listed amenities"
                className={fieldClassName}
              />
            </div>
            {shownAmenities.length > 0 ? (
              <div id={`${prefix}-amenity-list`} className="space-y-1">
                {shownAmenities.map((amenity) => (
                  <label
                    key={amenity.id}
                    className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm text-foreground transition-colors hover:bg-muted/70"
                  >
                    <input
                      type="checkbox"
                      checked={selectedAmenities.includes(amenity.slug)}
                      onChange={() =>
                        setSelectedAmenities((previous) =>
                          previous.includes(amenity.slug)
                            ? previous.filter((item) => item !== amenity.slug)
                            : [...previous, amenity.slug]
                        )
                      }
                      className="h-4 w-4 shrink-0 rounded border-input accent-primary"
                    />
                    <span className="min-w-0 break-words text-xs font-medium">
                      {amenity.name}
                    </span>
                  </label>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                No amenities match that search.
              </p>
            )}
            {!amenityQuery.trim() && filteredAmenities.length > 8 && (
              <button
                type="button"
                onClick={() => setShowAllAmenities((previous) => !previous)}
                className="min-h-9 text-xs font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-expanded={showAllAmenities}
                aria-controls={`${prefix}-amenity-list`}
              >
                {showAllAmenities
                  ? "Show fewer amenities"
                  : `Show all ${filteredAmenities.length} amenities`}
              </button>
            )}
          </div>,
          () => {
            setSelectedAmenities([]);
            setAmenityQuery("");
            setShowAllAmenities(false);
          },
          selectedAmenities.length > 0
        )}
      </div>
    );
  };

  const toolbarCityKnown = catalogs.cities.some(
    (item) => item.slug === city
  );
  const toolbarCollegeKnown = availableColleges.some(
    (item) => item.slug === college
  );

  const handleShare = async () => {
    const url = new URL(
      buildDiscoverySearchUrl(filters),
      window.location.origin
    ).toString();
    setShareMessage("");
    setShareFallbackUrl(null);

    if (typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: "HostelHelp search",
          text: "Explore verified hostels, PGs and student accommodation.",
          url,
        });
        setShareMessage("Search link shared.");
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
      }
    }

    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard access is unavailable.");
      }
      await navigator.clipboard.writeText(url);
      setShareMessage("Search link copied.");
    } catch {
      setShareFallbackUrl(url);
      setShareMessage("Copy the public search link below.");
    }
  };

  const renderLocationToolbar = () => (
    <section
      id="search-toolbar"
      aria-label="Search stays by location"
      className="rounded-2xl border border-border bg-card p-3 shadow-sm sm:p-4"
    >
      <form
        onSubmit={handleSubmit}
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.7fr_auto] lg:items-end"
      >
        <div>
          <label
            htmlFor="search-city"
            className="mb-1.5 block text-sm font-semibold text-foreground"
          >
            City
          </label>
          <select
            id="search-city"
            name="city"
            value={city}
            onChange={(event) => handleCityChange(event.target.value)}
            className={fieldClassName}
          >
            <option value="">All Gujarat cities</option>
            {city && !toolbarCityKnown && (
              <option value={city}>Current city filter</option>
            )}
            {catalogs.cities.map((item) => (
              <option key={item.id} value={item.slug}>
                {item.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label
            htmlFor="search-college"
            className="mb-1.5 block text-sm font-semibold text-foreground"
          >
            Nearby college
          </label>
          <select
            id="search-college"
            name="college"
            value={college}
            onChange={(event) => setCollege(event.target.value)}
            disabled={
              catalogs.colleges.length === 0 ||
              (Boolean(selectedCityObj) && availableColleges.length === 0)
            }
            className={fieldClassName}
          >
            <option value="">All nearby colleges</option>
            {college && !toolbarCollegeKnown && (
              <option value={college}>Current college filter</option>
            )}
            {availableColleges.map((item) => (
              <option key={item.id} value={item.slug}>
                {item.shortName ? `${item.shortName} — ${item.name}` : item.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label
            htmlFor="search-locality"
            className="mb-1.5 block text-sm font-semibold text-foreground"
          >
            Locality, landmark or property
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              id="search-locality"
              name="locality"
              type="search"
              maxLength={80}
              value={locality}
              onChange={(event) => setLocality(event.target.value)}
              placeholder="e.g. Piplod, Vesu or SVNIT"
              className={`${fieldClassName} pl-9`}
            />
          </div>
        </div>
        <Button
          type="submit"
          disabled={isPending}
          className="h-11 w-full gap-2 lg:col-span-1 lg:w-auto"
        >
          {isPending ? (
            <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
          ) : (
            <Search className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{isPending ? "Searching..." : "Search stays"}</span>
        </Button>
      </form>
    </section>
  );

  return (
    <div className="space-y-3">
      {renderLocationToolbar()}

      <div className="space-y-3">
        <form
          ref={toolbarRef}
          noValidate
          onSubmit={handleSubmit}
          aria-label="Advanced search filters"
          className="hidden items-center gap-2 lg:flex"
          onKeyDown={(event) => {
            if (event.key !== "Escape") return;
            const open = event.currentTarget.querySelector<HTMLDetailsElement>("details[open]");
            if (!open) return;
            event.preventDefault();
            open.open = false;
            open.querySelector("summary")?.focus();
          }}
        >
          {renderFilterGroups("desktop-filter")}
          <Button type="submit" disabled={isPending} className="h-11 shrink-0 gap-2 px-3">
            {isPending ? <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden /> : <Filter className="size-4" aria-hidden />}
            Apply filters
          </Button>
          {pendingFilterCount > 0 && (
            <button type="button" onClick={clearPendingFilters}
              className="min-h-10 shrink-0 rounded-lg px-2 text-xs font-semibold text-primary hover:underline focus-visible:hh-keyboard-focus">
              Clear all
            </button>
          )}
        </form>

        <section aria-label="Search results" className="min-w-0 space-y-4">
          <div className="py-1">
            <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
              <div className="flex min-w-0 items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2
                    id="search-results-heading"
                    tabIndex={-1}
                    className="scroll-mt-24 text-base font-bold text-foreground focus:outline-none sm:text-lg"
                    aria-live="polite"
                    aria-atomic="true"
                  >
                    {resultsLabel}
                  </h2>
                  <p className="sr-only">
                    {hasError
                      ? "Please retry in a moment. Your search filters are unchanged."
                      : "Compare approved stays, room options and listed amenities."}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Share search"
                  onClick={handleShare}
                  className={iconButtonClassName}
                >
                  {shareMessage === "Search link copied." ||
                  shareMessage === "Search link shared." ? (
                    <Check className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  ) : (
                    <Share2 className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span className="hidden sm:inline">Share search</span>
                </button>
              </div>
              <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 md:flex md:justify-end">
                <button
                  ref={mobileFilterTriggerRef}
                  type="button"
                  aria-haspopup="dialog"
                  aria-expanded={mobileFiltersOpen}
                  aria-controls="mobile-search-filters"
                  onClick={() => openMobileFilters()}
                  className={`${iconButtonClassName} lg:hidden`}
                >
                  <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                  <span>
                    Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
                  </span>
                </button>
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="search-sort"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground"
                  >
                    <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="sr-only md:not-sr-only">Sort</span>
                  </label>
                  <select
                    id="search-sort"
                    value={sort}
                    onChange={(event) =>
                      handleSortChange(event.target.value as DiscoverySortOption)
                    }
                    className="h-10 min-w-0 flex-1 rounded-xl border border-input bg-background px-2.5 text-xs font-semibold text-foreground shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring md:min-w-36 md:flex-initial"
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
            {shareMessage && (
              <p role="status" className="mt-3 text-xs text-muted-foreground">
                {shareMessage}
              </p>
            )}
            {shareFallbackUrl && (
              <div className="mt-3">
                <label
                  htmlFor="share-search-url"
                  className="mb-1 block text-xs font-semibold text-foreground"
                >
                  Public search link — select and copy
                </label>
                <input
                  id="share-search-url"
                  type="text"
                  readOnly
                  value={shareFallbackUrl}
                  onFocus={(event) => event.currentTarget.select()}
                  onClick={(event) => event.currentTarget.select()}
                  className={fieldClassName}
                />
              </div>
            )}
          </div>

          {appliedChips.length > 0 ? (
            <section
              key="applied-filters"
              aria-label="Applied search filters"
              className="flex flex-wrap items-center gap-2"
            >
              <span className="mr-1 text-xs font-semibold text-muted-foreground">
                Applied filters
              </span>
              {appliedChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={chip.remove}
                  aria-label={`Remove ${chip.label} filter`}
                  className="inline-flex min-h-9 max-w-full items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="break-words">{chip.label}</span>
                  <X className="h-3 w-3 shrink-0" aria-hidden="true" />
                </button>
              ))}
            </section>
          ) : null}

          <div key="search-results-slot">
            {hasError ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-6 text-center">
                <p className="text-base font-bold text-foreground">
                  We couldn’t load search results.
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {filters.radiusKm?"College proximity could not be calculated. Clear the radius to continue searching.":"This is a temporary error; it does not mean there are no stays."}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => startTransition(() => router.refresh())}
                  disabled={isPending}
                  className="mt-4 gap-2"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  {isPending ? "Retrying…" : "Try again"}
                </Button>
                {filters.radiusKm&&<button type="button" className="ml-3 text-sm underline" onClick={()=>startTransition(()=>router.push(buildDiscoverySearchUrl({...filters,radiusKm:null,page:1})))}>Clear radius</button>}
              </div>
            ) : (
              children
            )}
          </div>
        </section>
      </div>

      <dialog
        ref={mobileDialogRef}
        id="mobile-search-filters"
        aria-labelledby="mobile-search-filters-title"
        aria-modal="true"
        onClose={handleMobileDialogClose}
        onClick={(event) => {
          if (event.target === event.currentTarget) closeMobileFilters();
        }}
        className="fixed inset-0 m-0 h-dvh max-h-dvh w-full max-w-none border-0 bg-transparent p-0 text-foreground backdrop:bg-black/50 lg:hidden"
      >
        <form
          onSubmit={handleSubmit}
          aria-label="Mobile search filters"
          noValidate
          className="hh-drawer-in ml-auto flex h-full max-h-dvh w-full max-w-lg flex-col bg-background shadow-xl"
        >
          <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
            <div>
              <h2
                id="mobile-search-filters-title"
                className="text-lg font-bold text-foreground"
              >
                Filters
              </h2>
              <p className="text-xs text-muted-foreground">
                {activeFilterCount > 0
                  ? `${activeFilterCount} currently applied`
                  : "Choose filters to narrow your search."}
              </p>
            </div>
            <button
              type="button"
              onClick={closeMobileFilters}
              aria-label="Close filters"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-border text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
            <p className="mb-4 text-xs text-muted-foreground">
              Changes apply when you select Apply filters.
            </p>
            {renderFilterGroups("mobile-filter")}
          </div>
          <div className="border-t border-border bg-background px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3">
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={closeMobileFilters}
                className="h-11"
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={clearPendingFilters}
                disabled={pendingFilterCount === 0}
                className="h-11 gap-2"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Clear all
              </Button>
              <Button
                type="submit"
                disabled={isPending}
                className="col-span-2 h-11 gap-2"
              >
                {isPending ? (
                  <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
                ) : (
                  <Filter className="h-4 w-4" aria-hidden="true" />
                )}
                Apply filters
              </Button>
            </div>
          </div>
        </form>
      </dialog>
    </div>
  );
}
