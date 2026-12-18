"use client";

import { useMemo, useRef, useState, useTransition, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  CheckCircle2,
  Edit3,
  GraduationCap,
  MapPin,
  Plus,
  Power,
  Search,
  Sparkles,
} from "lucide-react";
import {
  upsertAmenityAction,
  upsertCityAction,
  upsertCollegeAction,
} from "@/app/admin/actions";
import {
  CatalogFormDialog,
  type CatalogAmenityItem,
  type CatalogCityItem,
  type CatalogCollegeItem,
  type CatalogEditTarget,
  type CatalogEntityKind,
} from "@/components/admin/CatalogFormDialog";
import { ConfirmActionDialog } from "@/components/admin/ConfirmActionDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  ADMIN_AMENITY_CATEGORIES,
  type AdminAmenityCategory,
} from "@/lib/admin/constants";
import type { AdminCatalogData } from "@/lib/admin/data";
import { formatAdminDate, humanizeEnumLabel } from "@/lib/admin/format";
import { cn } from "@/lib/utils";

type StatusFilter = "all" | "active" | "inactive";

type PendingToggleTarget =
  | { kind: "cities"; item: CatalogCityItem }
  | { kind: "colleges"; item: CatalogCollegeItem }
  | { kind: "amenities"; item: CatalogAmenityItem };

interface CatalogsManagementViewProps {
  initialData: AdminCatalogData;
}

function getStatusBadge(isActive: boolean) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        isActive
          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
          : "border-slate-200 bg-slate-100 text-slate-700"
      )}
    >
      {isActive ? "Active" : "Inactive"}
    </span>
  );
}

/**
 * Unified Admin Catalog workspace for Cities, Colleges, and Amenities
 * with search, status filtering, create/edit dialogs, and non-destructive
 * active/inactive visibility toggling.
 */
export function CatalogsManagementView({
  initialData,
}: CatalogsManagementViewProps) {
  const router = useRouter();
  const [isToggling, startToggleTransition] = useTransition();

  const [activeTab, setActiveTab] = useState<CatalogEntityKind>("cities");
  const tabRefs = useRef<Partial<Record<CatalogEntityKind, HTMLButtonElement | null>>>({});
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [collegeCityFilter, setCollegeCityFilter] = useState<string>("all");
  const [amenityCategoryFilter, setAmenityCategoryFilter] = useState<
    AdminAmenityCategory | "all"
  >("all");

  const [editTarget, setEditTarget] = useState<CatalogEditTarget | null>(null);
  const [confirmDeactivate, setConfirmDeactivate] =
    useState<PendingToggleTarget | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const cityById = useMemo(
    () => new Map(initialData.cities.map((c) => [c.id, c])),
    [initialData.cities]
  );

  const q = searchTerm.trim().toLowerCase();

  const filteredCities = useMemo(() => {
    return initialData.cities.filter((city) => {
      if (statusFilter === "active" && !city.isActive) return false;
      if (statusFilter === "inactive" && city.isActive) return false;
      if (!q) return true;
      return (
        city.name.toLowerCase().includes(q) ||
        city.slug.toLowerCase().includes(q) ||
        city.state.toLowerCase().includes(q) ||
        (city.tagline ?? "").toLowerCase().includes(q)
      );
    });
  }, [initialData.cities, statusFilter, q]);

  const filteredColleges = useMemo(() => {
    return initialData.colleges.filter((college) => {
      if (statusFilter === "active" && !college.isActive) return false;
      if (statusFilter === "inactive" && college.isActive) return false;
      if (collegeCityFilter !== "all" && college.cityId !== collegeCityFilter) {
        return false;
      }
      if (!q) return true;
      const cityName = cityById.get(college.cityId)?.name ?? "";
      return (
        college.name.toLowerCase().includes(q) ||
        (college.shortName ?? "").toLowerCase().includes(q) ||
        college.slug.toLowerCase().includes(q) ||
        college.locality.toLowerCase().includes(q) ||
        cityName.toLowerCase().includes(q)
      );
    });
  }, [
    initialData.colleges,
    statusFilter,
    collegeCityFilter,
    q,
    cityById,
  ]);

  const filteredAmenities = useMemo(() => {
    return initialData.amenities.filter((amenity) => {
      if (statusFilter === "active" && !amenity.isActive) return false;
      if (statusFilter === "inactive" && amenity.isActive) return false;
      if (
        amenityCategoryFilter !== "all" &&
        amenity.category !== amenityCategoryFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        amenity.name.toLowerCase().includes(q) ||
        amenity.slug.toLowerCase().includes(q) ||
        amenity.category.toLowerCase().includes(q) ||
        (amenity.iconName ?? "").toLowerCase().includes(q)
      );
    });
  }, [initialData.amenities, statusFilter, amenityCategoryFilter, q]);

  const tabMeta: {
    key: CatalogEntityKind;
    label: string;
    total: number;
    activeCount: number;
    Icon: typeof Building2;
  }[] = [
    {
      key: "cities",
      label: "Cities",
      total: initialData.cities.length,
      activeCount: initialData.cities.filter((c) => c.isActive).length,
      Icon: Building2,
    },
    {
      key: "colleges",
      label: "Colleges",
      total: initialData.colleges.length,
      activeCount: initialData.colleges.filter((c) => c.isActive).length,
      Icon: GraduationCap,
    },
    {
      key: "amenities",
      label: "Amenities",
      total: initialData.amenities.length,
      activeCount: initialData.amenities.filter((a) => a.isActive).length,
      Icon: Sparkles,
    },
  ];

  function executeToggleStatus(target: PendingToggleTarget) {
    if (isToggling) return;
    const nextActive = !target.item.isActive;
    setFeedback(null);

    startToggleTransition(async () => {
      let result;
      if (target.kind === "cities") {
        const c = target.item;
        result = await upsertCityAction({
          id: c.id,
          name: c.name,
          slug: c.slug,
          state: c.state,
          tagline: c.tagline,
          isLaunchCity: c.isLaunchCity,
          isActive: nextActive,
          displayOrder: c.displayOrder,
        });
      } else if (target.kind === "colleges") {
        const col = target.item;
        result = await upsertCollegeAction({
          id: col.id,
          cityId: col.cityId,
          name: col.name,
          shortName: col.shortName,
          slug: col.slug,
          locality: col.locality,
          latitude: col.latitude,
          longitude: col.longitude,
          isActive: nextActive,
        });
      } else {
        const a = target.item;
        result = await upsertAmenityAction({
          id: a.id,
          name: a.name,
          slug: a.slug,
          category: a.category,
          iconName: a.iconName,
          isActive: nextActive,
        });
      }

      setConfirmDeactivate(null);

      if (!result.ok) {
        setFeedback({ type: "error", message: result.error.message });
        return;
      }

      setFeedback({
        type: "success",
        message: `"${target.item.name}" marked ${nextActive ? "active" : "inactive"}.`,
      });
      router.refresh();
    });
  }

  function handleToggleClick(target: PendingToggleTarget) {
    if (target.item.isActive) {
      setConfirmDeactivate(target);
      return;
    }
    executeToggleStatus(target);
  }

  function openCreateDialog() {
    if (activeTab === "cities") {
      setEditTarget({ kind: "cities", item: null });
    } else if (activeTab === "colleges") {
      setEditTarget({ kind: "colleges", item: null });
    } else {
      setEditTarget({ kind: "amenities", item: null });
    }
  }

  const createLabel =
    activeTab === "cities"
      ? "Add City"
      : activeTab === "colleges"
        ? "Add College"
        : "Add Amenity";

  const hasFilters = Boolean(
    searchTerm.trim() ||
      statusFilter !== "all" ||
      (activeTab === "colleges" && collegeCityFilter !== "all") ||
      (activeTab === "amenities" && amenityCategoryFilter !== "all")
  );

  function handleTabKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number
  ) {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % tabMeta.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + tabMeta.length) % tabMeta.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = tabMeta.length - 1;
    }
    if (nextIndex === null) return;
    event.preventDefault();
    const nextKey = tabMeta[nextIndex].key;
    setActiveTab(nextKey);
    setFeedback(null);
    tabRefs.current[nextKey]?.focus();
  }

  return (
    <div className="space-y-6">
      {/* Top Tabs + Create CTA */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label="Catalog entity sections"
          className="flex flex-wrap gap-1.5 rounded-xl border border-border bg-card p-1.5"
        >
          {tabMeta.map(({ key, label, total, activeCount, Icon }, index) => {
            const isSelected = activeTab === key;
            return (
              <button
                key={key}
                ref={(el) => {
                  tabRefs.current[key] = el;
                }}
                id={`catalog-tab-${key}`}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls={`catalog-panel-${key}`}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => {
                  setActiveTab(key);
                  setFeedback(null);
                }}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
                className={cn(
                  "inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isSelected
                    ? "bg-secondary font-semibold text-secondary-foreground"
                    : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                )}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{label}</span>
                <span className="rounded-full bg-background/80 px-2 py-0.5 text-xs font-semibold text-foreground">
                  {activeCount}/{total}
                </span>
              </button>
            );
          })}
        </div>

        <Button
          type="button"
          onClick={openCreateDialog}
          disabled={activeTab === "colleges" && initialData.cities.length === 0}
          className="shrink-0"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{createLabel}</span>
        </Button>
      </div>

      {feedback ? (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          aria-live={feedback.type === "error" ? "assertive" : "polite"}
          className={cn(
            "flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium",
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-red-200 bg-red-50 text-red-800"
          )}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : null}

          {initialData.hasError ? (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              One or more catalog sections could not be loaded. Available records
              are shown, but the complete catalog is not reliable.
            </div>
          ) : null}
          <span>{feedback.message}</span>
        </div>
      ) : null}

      <div
        id={`catalog-panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`catalog-tab-${activeTab}`}
        tabIndex={0}
        className="space-y-6 focus:outline-none"
      >
      {/* Search & Filter Bar */}
      <Card>
        <CardContent className="p-4 sm:p-5">
          <div className="grid gap-3 md:grid-cols-12 md:items-end">
            <div
              className={cn(
                "space-y-1.5",
                activeTab === "cities" ? "md:col-span-7" : "md:col-span-5"
              )}
            >
              <label
                htmlFor="catalog-search-input"
                className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                Search {humanizeEnumLabel(activeTab)}
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <input
                  id="catalog-search-input"
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={
                    activeTab === "cities"
                      ? "City name, slug, state, or tagline..."
                      : activeTab === "colleges"
                        ? "College name, short name, locality, slug, or city..."
                        : "Amenity name, slug, category, or icon..."
                  }
                  className="h-10 w-full rounded-lg border border-input bg-card pl-9 pr-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>
            </div>

            <div className="space-y-1.5 md:col-span-3">
              <label
                htmlFor="catalog-status-filter"
                className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                Visibility
              </label>
              <select
                id="catalog-status-filter"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as StatusFilter)
                }
                className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="all">All Statuses</option>
                <option value="active">Active Only</option>
                <option value="inactive">Inactive Only</option>
              </select>
            </div>

            {activeTab === "colleges" ? (
              <div className="space-y-1.5 md:col-span-3">
                <label
                  htmlFor="catalog-college-city-filter"
                  className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                >
                  City
                </label>
                <select
                  id="catalog-college-city-filter"
                  value={collegeCityFilter}
                  onChange={(e) => setCollegeCityFilter(e.target.value)}
                  className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="all">All Cities</option>
                  {initialData.cities.map((city) => (
                    <option key={city.id} value={city.id}>
                      {city.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            {activeTab === "amenities" ? (
              <div className="space-y-1.5 md:col-span-3">
                <label
                  htmlFor="catalog-amenity-category-filter"
                  className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                >
                  Category
                </label>
                <select
                  id="catalog-amenity-category-filter"
                  value={amenityCategoryFilter}
                  onChange={(e) =>
                    setAmenityCategoryFilter(
                      e.target.value as AdminAmenityCategory | "all"
                    )
                  }
                  className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="all">All Categories</option>
                  {ADMIN_AMENITY_CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {humanizeEnumLabel(category)}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            {hasFilters ? (
              <div className="md:col-span-1 md:flex md:justify-end">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSearchTerm("");
                    setStatusFilter("all");
                    setCollegeCityFilter("all");
                    setAmenityCategoryFilter("all");
                  }}
                >
                  Reset
                </Button>
              </div>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {/* Cities List */}
      {activeTab === "cities" ? (
        filteredCities.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center text-sm text-muted-foreground">
              No cities match your current filters.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {filteredCities.map((city) => (
              <Card key={city.id}>
                <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-foreground">
                        {city.name}
                      </h3>
                      <span className="text-xs font-medium text-muted-foreground">
                        {city.state}
                      </span>
                      {getStatusBadge(city.isActive)}
                      {city.isLaunchCity ? (
                        <Badge variant="outline">Launch City</Badge>
                      ) : null}
                    </div>
                    <p className="font-mono text-xs text-muted-foreground">
                      /{city.slug} &middot; Order #{city.displayOrder}
                    </p>
                    {city.tagline ? (
                      <p className="text-sm text-muted-foreground">
                        {city.tagline}
                      </p>
                    ) : null}
                    <p className="text-xs text-muted-foreground">
                      Updated {formatAdminDate(city.updatedAt)}
                    </p>
                    <p className="text-xs font-medium text-foreground">
                      {initialData.hasError ? "Unknown" : city.propertyCount} linked{" "}
                      {city.propertyCount === 1 ? "property" : "properties"}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isToggling}
                      onClick={() => setEditTarget({ kind: "cities", item: city })}
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={city.isActive ? "outline" : "default"}
                      disabled={isToggling}
                      onClick={() =>
                        handleToggleClick({ kind: "cities", item: city })
                      }
                    >
                      <Power className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{city.isActive ? "Deactivate" : "Activate"}</span>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )
      ) : null}

      {/* Colleges List */}
      {activeTab === "colleges" ? (
        filteredColleges.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center text-sm text-muted-foreground">
              No colleges match your current filters.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {filteredColleges.map((college) => {
              const parentCity = cityById.get(college.cityId);
              return (
                <Card key={college.id}>
                  <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-foreground">
                          {college.name}
                        </h3>
                        {college.shortName ? (
                          <Badge variant="outline">{college.shortName}</Badge>
                        ) : null}
                        {getStatusBadge(college.isActive)}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                          {college.locality},{" "}
                          {parentCity ? parentCity.name : "Unknown City"}
                        </span>
                        <span className="font-mono">/{college.slug}</span>
                        {college.latitude !== null &&
                        college.longitude !== null ? (
                          <span className="font-mono">
                            {college.latitude.toFixed(4)},{" "}
                            {college.longitude.toFixed(4)}
                          </span>
                        ) : (
                          <span>No coordinates</span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Updated {formatAdminDate(college.updatedAt)}
                      </p>
                      <p className="text-xs font-medium text-foreground">
                        {initialData.hasError ? "Unknown" : college.propertyCount} linked{" "}
                        {college.propertyCount === 1 ? "property" : "properties"}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isToggling}
                        onClick={() =>
                          setEditTarget({ kind: "colleges", item: college })
                        }
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={college.isActive ? "outline" : "default"}
                        disabled={isToggling}
                        onClick={() =>
                          handleToggleClick({ kind: "colleges", item: college })
                        }
                      >
                        <Power className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {college.isActive ? "Deactivate" : "Activate"}
                        </span>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )
      ) : null}

      {/* Amenities List */}
      {activeTab === "amenities" ? (
        filteredAmenities.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center text-sm text-muted-foreground">
              No amenities match your current filters.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {filteredAmenities.map((amenity) => (
              <Card key={amenity.id}>
                <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-foreground">
                        {amenity.name}
                      </h3>
                      <Badge variant="outline">
                        {humanizeEnumLabel(amenity.category)}
                      </Badge>
                      {getStatusBadge(amenity.isActive)}
                    </div>
                    <p className="font-mono text-xs text-muted-foreground">
                      /{amenity.slug}
                      {amenity.iconName ? ` · icon: ${amenity.iconName}` : ""}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Added {formatAdminDate(amenity.createdAt)}
                    </p>
                    <p className="text-xs font-medium text-foreground">
                      Used by {initialData.hasError ? "Unknown" : amenity.propertyCount}{" "}
                      {amenity.propertyCount === 1 ? "property" : "properties"}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isToggling}
                      onClick={() =>
                        setEditTarget({ kind: "amenities", item: amenity })
                      }
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={amenity.isActive ? "outline" : "default"}
                      disabled={isToggling}
                      onClick={() =>
                        handleToggleClick({ kind: "amenities", item: amenity })
                      }
                    >
                      <Power className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{amenity.isActive ? "Deactivate" : "Activate"}</span>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )
      ) : null}
      </div>

      {editTarget ? (
        <CatalogFormDialog
          key={`${editTarget.kind}:${editTarget.item?.id ?? "new"}`}
          target={editTarget}
          cities={initialData.cities}
          catalog={initialData}
          onClose={() => setEditTarget(null)}
          onSaved={(message) => {
            setEditTarget(null);
            setFeedback({ type: "success", message });
            router.refresh();
          }}
        />
      ) : null}

      <ConfirmActionDialog
        open={Boolean(confirmDeactivate)}
        onClose={() => setConfirmDeactivate(null)}
        onConfirm={() => {
          if (confirmDeactivate) executeToggleStatus(confirmDeactivate);
        }}
        title={`Deactivate "${confirmDeactivate?.item.name ?? ""}"?`}
        description={(initialData.hasError ? "Usage unavailable." : String(confirmDeactivate?.item.propertyCount ?? 0) + " linked properties.") + " Existing references are preserved. This item will be hidden from public filters and new listings."}
        confirmLabel="Deactivate"
        tone="destructive"
        isPending={isToggling}
      />
    </div>
  );
}
