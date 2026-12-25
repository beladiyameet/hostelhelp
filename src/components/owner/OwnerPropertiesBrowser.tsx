"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Edit3,
  Eye,
  ImageOff,
  MapPin,
  Search,
} from "lucide-react";
import { EmptyStateCard } from "@/components/layout/EmptyStateCard";
import { PropertyStatusBadge } from "@/components/owner/PropertyStatusBadge";
import { Button } from "@/components/ui/button";
import type { OwnerPropertySummary } from "@/lib/owner/data";
import {
  getGenderPolicyLabel,
  getPropertyTypeLabel,
  matchesOwnerAvailability,
  type OwnerAvailabilityFilter,
} from "@/lib/owner/validation";
import { cn, formatInr } from "@/lib/utils";

interface OwnerPropertiesBrowserProps {
  properties: OwnerPropertySummary[];
}

type StatusFilter =
  | "all"
  | "draft"
  | "pending"
  | "approved"
  | "rejected"
  | "suspended"
  | "archived";
type SortKey = "updated" | "name" | "rent" | "beds";

const PAGE_SIZE = 8;

function readStatus(value: string | null): StatusFilter {
  return [
    "draft",
    "pending",
    "approved",
    "rejected",
    "suspended",
    "archived",
  ].includes(value ?? "")
    ? (value as StatusFilter)
    : "all";
}

function readAvailability(value: string | null): OwnerAvailabilityFilter {
  return ["available", "low", "full"].includes(value ?? "")
    ? (value as OwnerAvailabilityFilter)
    : "all";
}

function readSort(value: string | null): SortKey {
  return ["name", "rent", "beds"].includes(value ?? "")
    ? (value as SortKey)
    : "updated";
}

export function OwnerPropertiesBrowser({
  properties,
}: OwnerPropertiesBrowserProps) {
  const searchParams = useSearchParams();
  const [shareFeedback, setShareFeedback] = useState<{ id: string; text: string } | null>(null);
  const [query, setQuery] = useState(searchParams.get("q") ?? "");

  useEffect(() => {
    const restore = () => setQuery(new URLSearchParams(window.location.search).get("q") ?? "");
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);

  const filter = readStatus(searchParams.get("status"));
  const rawCity = searchParams.get("city");
  const city = rawCity && properties.some((property) => property.city_name === rawCity) ? rawCity : "all";
  const rawType = searchParams.get("type");
  const propertyType = rawType && properties.some((property) => property.property_type === rawType) ? rawType : "all";
  const availability = readAvailability(searchParams.get("availability"));
  const sort = readSort(searchParams.get("sort"));
  const rawPage = searchParams.get("page");
  const numericPage = Number(rawPage);
  const page = rawPage && /^[1-9]\d*$/.test(rawPage) && Number.isSafeInteger(numericPage) ? numericPage : 1;

  const updateUrl = (next: Record<string, string | null>) => {
    const params = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries(next)) {
      if (key === "q") setQuery(value ?? "");
      if (!value || (key !== "q" && value === "all") || (key === "sort" && value === "updated") || (key === "page" && value === "1")) {
        params.delete(key);
      } else {
        params.set(key, value);
      }
    }
    const href = "/owner/properties" + (params.size ? "?" + params : "");
    if (href === window.location.pathname + window.location.search) return;
    if ("q" in next && next.q !== null) window.history.replaceState(null, "", href);
    else window.history.pushState(null, "", href);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const items = properties.filter((property) => {
      const statusOk =
        filter === "all"
          ? true
          : filter === "archived"
            ? property.archived_at !== null
            : property.status === filter && property.archived_at === null;
      if (!statusOk) return false;
      if (city !== "all" && property.city_name !== city) return false;
      if (propertyType !== "all" && property.property_type !== propertyType) return false;
      if (!matchesOwnerAvailability(property, availability)) return false;
      if (!q) return true;
      return [property.title, property.locality, property.city_name].some(
        (value) => value.toLowerCase().includes(q)
      );
    });

    return [...items].sort((a, b) => {
      if (sort === "name") return a.title.localeCompare(b.title);
      if (sort === "rent")
        return (a.minRentInr ?? Number.MAX_SAFE_INTEGER) -
          (b.minRentInr ?? Number.MAX_SAFE_INTEGER);
      if (sort === "beds")
        return (b.inventoryKnown ? b.operationalAvailableBeds : -1) - (a.inventoryKnown ? a.operationalAvailableBeds : -1);
      return b.updated_at.localeCompare(a.updated_at);
    });
  }, [properties, filter, query, city, propertyType, availability, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );
  const cities = Array.from(
    new Set(properties.map((property) => property.city_name))
  ).sort();
  const types = Array.from(
    new Set(properties.map((property) => property.property_type))
  ).sort();
  const currentQuery = searchParams.toString();
  const currentReturn = `/owner/properties${currentQuery ? `?${currentQuery}` : ""}`;

  const tabs: { key: StatusFilter; label: string; count: number }[] = [
    { key: "all", label: "All", count: properties.length },
    {
      key: "draft",
      label: "Drafts",
      count: properties.filter(
        (property) =>
          property.status === "draft" && property.archived_at === null
      ).length,
    },
    {
      key: "pending",
      label: "Pending",
      count: properties.filter(
        (property) =>
          property.status === "pending" && property.archived_at === null
      ).length,
    },
    {
      key: "approved",
      label: "Approved",
      count: properties.filter(
        (property) =>
          property.status === "approved" && property.archived_at === null
      ).length,
    },
    {
      key: "rejected",
      label: "Rejected",
      count: properties.filter(
        (property) =>
          property.status === "rejected" && property.archived_at === null
      ).length,
    },
    {
      key: "suspended",
      label: "Suspended",
      count: properties.filter(
        (property) =>
          property.status === "suspended" && property.archived_at === null
      ).length,
    },
    {
      key: "archived",
      label: "Archived",
      count: properties.filter((property) => property.archived_at !== null)
        .length,
    },
  ];

  const copyPublicLink = async (property: OwnerPropertySummary) => {
    const href = `${window.location.origin}/properties/${property.id}`;
    try {
      await navigator.clipboard.writeText(href);
      setShareFeedback({ id: property.id, text: "Link copied" });
    } catch {
      setShareFeedback({ id: property.id, text: "Copy unavailable. Open the public listing to copy its address." });
    }
  };

  if (properties.length === 0) {
    return (
      <EmptyStateCard
        icon={<Building2 className="h-6 w-6" aria-hidden="true" />}
        title="No properties listed yet"
        description="Create your first draft to add rooms, amenities, photos and verification evidence."
        primaryAction={{ label: "Add Property", href: "/owner/properties/new" }}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-xs">
        <div
          role="group"
          aria-label="Filter properties by status"
          className="flex gap-2 overflow-x-auto pb-1"
        >
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              aria-pressed={filter === tab.key}
              onClick={() => updateUrl({ status: tab.key, page: null })}
              className={cn(
                "inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                filter === tab.key
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <span>{tab.label}</span>
              <span className="rounded-full bg-card/80 px-1.5 py-0.5 text-[10px] text-foreground">
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_repeat(4,minmax(0,160px))]">
          <label className="relative">
            <span className="sr-only">Search properties</span>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(event) =>
                updateUrl({ q: event.target.value || null, page: null })
              }
              placeholder="Search title, locality or city"
              className="h-10 w-full rounded-xl border border-input bg-background pl-9 pr-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>
          <select
            aria-label="Filter by city"
            value={city}
            onChange={(event) => updateUrl({ city: event.target.value, page: null })}
            className="h-10 rounded-xl border border-input bg-background px-3 text-sm"
          >
            <option value="all">All cities</option>
            {cities.map((value) => (
              <option key={value} value={value}>{value}</option>
            ))}
          </select>
          <select
            aria-label="Filter by property type"
            value={propertyType}
            onChange={(event) =>
              updateUrl({ type: event.target.value, page: null })
            }
            className="h-10 rounded-xl border border-input bg-background px-3 text-sm"
          >
            <option value="all">All types</option>
            {types.map((value) => (
              <option key={value} value={value}>
                {getPropertyTypeLabel(value)}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by availability"
            value={availability}
            onChange={(event) =>
              updateUrl({ availability: event.target.value, page: null })
            }
            className="h-10 rounded-xl border border-input bg-background px-3 text-sm"
          >
            <option value="all">Any availability</option>
            <option value="available">Publicly available</option>
            <option value="low">Low (1–2 beds)</option>
            <option value="full">No public beds</option>
          </select>
          <select
            aria-label="Sort properties"
            value={sort}
            onChange={(event) => updateUrl({ sort: event.target.value, page: null })}
            className="h-10 rounded-xl border border-input bg-background px-3 text-sm"
          >
            <option value="updated">Recently updated</option>
            <option value="name">Name A–Z</option>
            <option value="rent">Lowest rent</option>
            <option value="beds">Most available beds</option>
          </select>
        </div>
      </div>

      {pageItems.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
          No properties match these filters.
        </div>
      ) : (
        <div className="grid gap-4">
          {pageItems.map((property) => {
            const editable =
              property.archived_at === null &&
              (property.status === "draft" || property.status === "rejected");
            const publiclyEligible =
              property.status === "approved" &&
              property.is_available &&
              property.archived_at === null &&
              property.inventoryKnown && property.publicAvailableBeds > 0;
            return (
              <article
                key={property.id}
                className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-xs sm:flex-row"
              >
                <div className="relative h-40 w-full shrink-0 overflow-hidden rounded-xl bg-muted sm:h-36 sm:w-52">
                  {property.coverSignedUrl ? (
                    <Image
                      src={property.coverSignedUrl}
                      alt={property.title}
                      fill
                      unoptimized
                      className="object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center gap-1 text-xs text-muted-foreground">
                      <ImageOff className="h-5 w-5" aria-hidden="true" />
                      No cover
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <PropertyStatusBadge
                      status={property.status}
                      archivedAt={property.archived_at}
                      isVerified={property.is_verified}
                    />
                    <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs text-secondary-foreground">
                      {getPropertyTypeLabel(property.property_type)} ·{" "}
                      {getGenderPolicyLabel(property.gender_policy)}
                    </span>
                  </div>
                  <h3 className="truncate text-lg font-bold text-foreground">
                    {property.title}
                  </h3>
                  <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" />
                    <span className="truncate">
                      {property.locality}, {property.city_name}
                    </span>
                  </p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span>
                      <strong className="text-foreground">
                        {property.inventoryKnown ? property.operationalAvailableBeds : "—"}
                      </strong>{" "}
                      operational beds
                    </span>
                    <span>
                      <strong className="text-foreground">
                        {property.inventoryKnown ? property.publicAvailableBeds : "—"}
                      </strong>{" "}
                      publicly eligible
                    </span>
                    <span>
                      <strong className="text-foreground">
                        {property.inquiryCount ?? "—"}
                      </strong>{" "}
                      inquiries
                    </span>
                    <span>
                      From{" "}
                      <strong className="text-foreground">
                        {property.minRentInr
                          ? formatInr(property.minRentInr)
                          : "Not set"}
                      </strong>
                    </span>
                    <span>
                      Updated{" "}
                      {new Date(property.updated_at).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                  </div>
                  {property.completionPercent !== null ? (
                    <p className="text-xs text-muted-foreground">
                      Setup completion:{" "}
                      <strong className="text-foreground">
                        {property.completionPercent}%
                      </strong>
                      {property.completionMissing.length > 0
                        ? ` · Missing ${property.completionMissing.join(", ")}`
                        : " · Setup complete"}
                    </p>
                  ) : null}
                  {property.inventoryKnown && property.publicAvailableBeds > 0 &&
                  property.publicAvailableBeds <= 2 ? (
                    <p className="text-xs font-medium text-amber-900">
                      Low public availability — only{" "}
                      {property.publicAvailableBeds} eligible{" "}
                      {property.publicAvailableBeds === 1 ? "bed" : "beds"}.
                    </p>
                  ) : null}
                  {property.status === "rejected" &&
                  property.latestReviewNotes ? (
                    <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-900">
                      <strong>Correction guidance:</strong>{" "}
                      {property.latestReviewNotes}
                    </p>
                  ) : null}
                  {property.inventoryKnown && !publiclyEligible &&
                  property.status === "approved" &&
                  property.archived_at === null ? (
                    <p className="text-xs text-muted-foreground">
                      Approved but not publicly visible: availability or eligible
                      room inventory is not open.
                    </p>
                  ) : null}
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2 sm:w-44 sm:flex-col sm:items-stretch">
                  <Button asChild size="sm" variant={editable ? "default" : "outline"}>
                    <Link
                      href={`/owner/properties/${property.id}?returnTo=${encodeURIComponent(currentReturn)}`}
                    >
                      {editable ? (
                        <>
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>
                            {property.status === "draft"
                              ? "Resume Draft"
                              : "Edit & Resubmit"}
                          </span>
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5" />
                          <span>Manage Listing</span>
                        </>
                      )}
                    </Link>
                  </Button>
                  <Button asChild size="sm" variant="ghost">
                    <Link
                      href={`/owner/properties/${property.id}?preview=1&returnTo=${encodeURIComponent(currentReturn)}`}
                    >
                      Owner preview
                    </Link>
                  </Button>
                  {publiclyEligible ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => void copyPublicLink(property)}
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>
                        Copy public link
                      </span>
                    </Button>
                  ) : null}
                  {publiclyEligible && (
                    <Button type="button" size="sm" variant="ghost" onClick={async () => {
                      const url = window.location.origin + "/properties/" + property.id;
                      if (!navigator.share) { await copyPublicLink(property); return; }
                      try { await navigator.share({ title: property.title, url }); }
                      catch (error) {
                        if (!(error instanceof DOMException) || error.name !== "AbortError") {
                          setShareFeedback({ id: property.id, text: "Share unavailable. Use Copy public link." });
                        }
                      }
                    }}>Share listing</Button>
                  )}
                  {shareFeedback?.id === property.id && <p role="status" className="min-w-0 break-words text-xs text-muted-foreground hh-results-in">{shareFeedback.text}</p>}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {totalPages > 1 ? (
        <div className="flex items-center justify-between rounded-2xl border border-border bg-card px-4 py-3 text-sm">
          <span className="text-xs text-muted-foreground">
            Page {currentPage} of {totalPages} ({filtered.length} properties)
          </span>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={currentPage <= 1}
              onClick={() =>
                updateUrl({ page: String(Math.max(1, currentPage - 1)) })
              }
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Prev</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={currentPage >= totalPages}
              onClick={() =>
                updateUrl({ page: String(Math.min(totalPages, currentPage + 1)) })
              }
            >
              <span>Next</span>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
