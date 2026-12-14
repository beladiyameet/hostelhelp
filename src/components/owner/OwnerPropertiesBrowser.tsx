"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  ImageOff,
  MapPin,
  PlusCircle,
  Search,
} from "lucide-react";
import { PropertyStatusBadge } from "@/components/owner/PropertyStatusBadge";
import { Button } from "@/components/ui/button";
import { formatInr, cn } from "@/lib/utils";
import type { OwnerPropertySummary } from "@/lib/owner/data";
import {
  getGenderPolicyLabel,
  getPropertyTypeLabel,
} from "@/lib/owner/validation";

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

const PAGE_SIZE = 8;

/**
 * Interactive filterable list of all owner properties for /owner/properties.
 */
export function OwnerPropertiesBrowser({
  properties,
}: OwnerPropertiesBrowserProps) {
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return properties.filter((prop) => {
      const statusOk =
        filter === "all"
          ? true
          : filter === "archived"
            ? prop.archived_at !== null
            : prop.status === filter && prop.archived_at === null;
      if (!statusOk) return false;
      if (!q) return true;
      return (
        prop.title.toLowerCase().includes(q) ||
        prop.locality.toLowerCase().includes(q) ||
        prop.city_name.toLowerCase().includes(q)
      );
    });
  }, [properties, filter, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const tabs: { key: StatusFilter; label: string; count: number }[] = [
    { key: "all", label: "All", count: properties.length },
    {
      key: "draft",
      label: "Drafts",
      count: properties.filter(
        (p) => p.status === "draft" && p.archived_at === null
      ).length,
    },
    {
      key: "pending",
      label: "Pending",
      count: properties.filter(
        (p) => p.status === "pending" && p.archived_at === null
      ).length,
    },
    {
      key: "approved",
      label: "Approved",
      count: properties.filter(
        (p) => p.status === "approved" && p.archived_at === null
      ).length,
    },
    {
      key: "rejected",
      label: "Rejected",
      count: properties.filter(
        (p) => p.status === "rejected" && p.archived_at === null
      ).length,
    },
    {
      key: "suspended",
      label: "Suspended",
      count: properties.filter(
        (p) => p.status === "suspended" && p.archived_at === null
      ).length,
    },
    {
      key: "archived",
      label: "Archived",
      count: properties.filter((p) => p.archived_at !== null).length,
    },
  ];

  if (properties.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary text-primary">
          <Building2 className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-lg font-semibold text-foreground">
          No properties listed yet
        </h2>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">
          Create your first hostel, PG, private room, or shared stay draft to
          add rooms, amenities, photos, and submit it for verification.
        </p>
        <Button asChild className="mt-5">
          <Link href="/owner/properties/new">
            <PlusCircle className="h-4 w-4" />
            <span>Add New Property</span>
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div
          role="group"
          aria-label="Filter properties by status"
          className="flex flex-wrap gap-1.5"
        >
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              aria-pressed={filter === t.key}
              onClick={() => {
                setFilter(t.key);
                setPage(1);
              }}
              className={cn(
                "inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer sm:min-h-0",
                filter === t.key
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <span>{t.label}</span>
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[10px]",
                  filter === t.key ? "bg-white/20" : "bg-card text-foreground"
                )}
              >
                {t.count}
              </span>
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Filter by title or city..."
            aria-label="Filter properties"
            className="h-9 w-full rounded-xl border border-input bg-background pl-9 pr-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
      </div>

      {pageItems.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
          No properties match this filter.
        </div>
      ) : (
        <div className="grid gap-4">
          {pageItems.map((prop) => {
            const isEditable =
              prop.archived_at === null &&
              (prop.status === "draft" || prop.status === "rejected");

            return (
              <article
                key={prop.id}
                className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-xs transition-shadow hover:shadow-sm sm:flex-row sm:items-center"
              >
                <div className="relative h-36 w-full shrink-0 overflow-hidden rounded-xl bg-muted sm:h-28 sm:w-44">
                  {prop.coverSignedUrl ? (
                    <Image
                      src={prop.coverSignedUrl}
                      alt={prop.title}
                      fill
                      unoptimized
                      className="object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-xs text-muted-foreground">
                      <ImageOff className="h-5 w-5" aria-hidden="true" />
                      <span>No cover photo</span>
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <PropertyStatusBadge
                      status={prop.status}
                      archivedAt={prop.archived_at}
                      isVerified={prop.is_verified}
                    />
                    <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-secondary-foreground">
                      {getPropertyTypeLabel(prop.property_type)} ·{" "}
                      {getGenderPolicyLabel(prop.gender_policy)}
                    </span>
                  </div>

                  <h3 className="truncate text-base font-bold text-foreground sm:text-lg">
                    {prop.title}
                  </h3>

                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground sm:text-sm">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" />
                    <span className="truncate">
                      {prop.locality}, {prop.city_name}
                    </span>
                  </p>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-muted-foreground">
                    <span>
                      Rooms: <strong className="text-foreground">{prop.roomCount}</strong>{" "}
                      ({prop.availableRoomCount} available)
                    </span>
                    <span>
                      Photos: <strong className="text-foreground">{prop.imageCount}</strong>
                    </span>
                    <span>
                      Rent:{" "}
                      <strong className="text-foreground">
                        {prop.minRentInr
                          ? `From ${formatInr(prop.minRentInr)}/mo`
                          : "Not set"}
                      </strong>
                    </span>
                    <span>
                      Updated:{" "}
                      {new Date(prop.updated_at).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                  </div>

                  {(prop.status === "rejected" || prop.status === "suspended") &&
                  prop.latestReviewNotes ? (
                    <p className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs text-red-900">
                      <strong>Reviewer feedback:</strong>{" "}
                      {prop.latestReviewNotes}
                    </p>
                  ) : null}
                </div>

                <div className="flex shrink-0 items-center gap-2 sm:flex-col sm:items-end">
                  <Button
                    asChild
                    variant={isEditable ? "default" : "outline"}
                    size="sm"
                    className="w-full sm:w-auto"
                  >
                    <Link href={`/owner/properties/${prop.id}`}>
                      {isEditable ? (
                        <>
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>
                            {prop.status === "draft"
                              ? "Continue Draft"
                              : "Edit & Resubmit"}
                          </span>
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5" />
                          <span>Manage / View</span>
                        </>
                      )}
                    </Link>
                  </Button>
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
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={currentPage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Prev</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={currentPage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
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
