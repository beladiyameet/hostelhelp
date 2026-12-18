"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  Calendar,
  Inbox,
  MapPin,
  MessageSquare,
  ShieldCheck,
  Users,
} from "lucide-react";
import { PropertyImageWithFallback } from "@/components/discovery/PropertyImageWithFallback";
import { FormattedTimestamp } from "@/components/inquiries/FormattedTimestamp";
import { InquiryStatusBadge } from "@/components/inquiries/InquiryStatusBadge";
import { EmptyStateCard } from "@/components/layout/EmptyStateCard";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  INQUIRY_STATUSES,
  INQUIRY_STATUS_META,
  type InquiryStatus,
} from "@/lib/inquiries/constants";
import type { InquiryListItem } from "@/lib/inquiries/data";
import {
  buildInquiryInboxHref,
  filterInquiryInbox,
  getInquiryInboxEmptyState,
  readInquiryInboxFilters,
  type InquiryInboxFilters,
} from "@/lib/inquiries/inbox-filters";
import { cn } from "@/lib/utils";

interface InquiryListViewProps {
  viewerRole: "seeker" | "owner";
  items: InquiryListItem[];
  totalUnread: number;
  pendingResponseCount?: number;
  hasError?: boolean;
  unreadCountUnavailable?: boolean;
}

function formatUserTypeLabel(userType: string | null): string | null {
  if (userType === "student") return "Student";
  if (userType === "working_professional") return "Working Professional";
  return null;
}

export function InquiryListView({
  viewerRole,
  items,
  totalUnread,
  pendingResponseCount = 0,
  hasError = false,
  unreadCountUnavailable = false,
}: InquiryListViewProps) {
  const searchParams = useSearchParams();
  const isOwner = viewerRole === "owner";
  const query = searchParams.toString();
  const [observedQuery, setObservedQuery] = useState(query);
  const [filters, setFilters] = useState(() => {
    const initial = readInquiryInboxFilters(searchParams);
    return viewerRole === "owner" ? initial : { ...initial, propertyId: "all" };
  });
  // Next.js can navigate between inbox queries without remounting this view.
  if (query !== observedQuery) {
    setObservedQuery(query);
    const next = readInquiryInboxFilters(searchParams);
    if (!isOwner) next.propertyId = "all";
    setFilters((current) => buildInquiryInboxHref(current, "/owner/inquiries") ===
      buildInquiryInboxHref(next, "/owner/inquiries") ? current : next);
  }
  const {
    status: statusFilter,
    search: searchText,
    unreadOnly,
    propertyId,
  } = filters;
  const basePath = viewerRole === "seeker" ? "/dashboard/inquiries" : "/owner/inquiries";

  useEffect(() => {
    // Native history traversal may restore the URL without a fresh router snapshot.
    const restoreFilters = () => {
      const next = readInquiryInboxFilters(new URLSearchParams(window.location.search));
      setFilters(isOwner ? next : { ...next, propertyId: "all" });
    };
    window.addEventListener("popstate", restoreFilters);
    return () => window.removeEventListener("popstate", restoreFilters);
  }, [isOwner]);

  const updateFilters = (next: InquiryInboxFilters, replace = false) => {
    setFilters(next);
    const href = buildInquiryInboxHref(next, basePath);
    if (href === window.location.pathname + window.location.search) return;
    if (replace) window.history.replaceState(null, "", href);
    else window.history.pushState(null, "", href);
  };

  const clearFilters = () =>
    updateFilters({
      status: "all",
      search: "",
      unreadOnly: false,
      propertyId: "all",
    });

  const statusCounts = useMemo(() => {
    const map = new Map<InquiryStatus, number>();
    for (const s of INQUIRY_STATUSES) {
      map.set(s, 0);
    }
    for (const item of items) {
      map.set(item.status, (map.get(item.status) ?? 0) + 1);
    }
    return map;
  }, [items]);

  const filteredItems = useMemo(() => filterInquiryInbox(items, filters), [items, filters]);
  const filterActive =
    statusFilter !== "all" ||
    unreadOnly ||
    Boolean(searchText.trim()) ||
    propertyId !== "all";
  const filteredEmptyState = filterActive ? getInquiryInboxEmptyState(filters, totalUnread) : null;
  const currentReturn = buildInquiryInboxHref(filters, basePath);
  const propertyOptions = useMemo(
    () =>
      Array.from(
        new Map(
          items
            .filter((item) => item.property)
            .map((item) => [item.property!.id, item.property!])
        ).values()
      ),
    [items]
  );

  return (
    <div className="space-y-6">
      {/* Page Title & Summary */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {viewerRole === "seeker"
              ? "My Property Inquiries"
              : "Received Property Inquiries"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {viewerRole === "seeker"
              ? "Track responses, visit schedules, and conversations with verified hostel and PG owners."
              : "Respond promptly to prospective students and working professionals inquiring about your listings."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground">
            <MessageSquare
              className="h-3.5 w-3.5 text-primary"
              aria-hidden="true"
            />
            <span>{items.length} total</span>
          </span>
          {viewerRole === "owner" && pendingResponseCount > 0 && (
            <span
              data-testid="inbox-pending-response-count"
              className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-900 tabular-nums"
            >
              {pendingResponseCount} awaiting your response
            </span>
          )}
          {unreadCountUnavailable && <span className="text-xs text-muted-foreground">Unread total unavailable</span>}
          {!unreadCountUnavailable && totalUnread > 0 && (
            <span
              data-testid="inbox-total-unread"
              className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground tabular-nums"
            >
              {totalUnread}{" "}
              {viewerRole === "owner"
                ? totalUnread === 1
                  ? "unread message"
                  : "unread messages"
                : "unread"}
            </span>
          )}
        </div>
      </div>

      {(
        <div className={cn(
          "grid gap-3 rounded-2xl border border-border bg-card p-4",
          isOwner ? "md:grid-cols-[minmax(0,1fr)_minmax(0,0.65fr)_auto]" : "sm:grid-cols-[minmax(0,1fr)_auto]"
        )}>
          <label className="min-w-0">
            <span className="sr-only">Search inquiries</span>
            <input
              value={searchText}
              onChange={(event) => {
                updateFilters({ ...filters, search: event.target.value }, true);
              }}
              placeholder="Search property or message"
              className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>
          {isOwner ? (
            <label className="min-w-0">
              <span className="sr-only">Filter by property</span>
              <select
                value={propertyId}
                onChange={(event) =>
                  updateFilters({
                    ...filters,
                    propertyId: event.target.value,
                  })
                }
                className="h-11 w-full min-w-0 rounded-xl border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="all">All properties</option>
                {propertyId !== "all" && !propertyOptions.some((property) => property.id === propertyId) && (
                  <option value={propertyId}>Selected property</option>
                )}
                {propertyOptions.map((property) => (
                  <option key={property.id} value={property.id}>
                    {property.title}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <label className={cn(
            "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-border px-3 text-xs font-semibold",
            isOwner && "whitespace-nowrap has-checked:border-primary has-checked:bg-secondary has-checked:text-secondary-foreground"
          )}>
            <input
              type="checkbox"
              checked={unreadOnly}
              onChange={(event) => {
                updateFilters({ ...filters, unreadOnly: event.target.checked });
              }}
              className={cn("h-4 w-4 accent-primary", isOwner && "shrink-0 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2")}
            />
            Unread only
          </label>
          {filterActive && filteredItems.length > 0 && (
            <Button type="button" variant="outline" size="sm" className={cn("justify-self-start", isOwner && "md:col-span-3")} onClick={clearFilters}>
              Clear filters
            </Button>
          )}
        </div>
      )}

      {/* Status Filter Pills */}
      {items.length > 0 && (
        <div
          className="flex items-center gap-2 overflow-x-auto pb-1"
          role="tablist"
          aria-label="Filter inquiries by status"
        >
          <button
            type="button"
            role="tab"
            aria-selected={statusFilter === "all"}
            onClick={() => {
              updateFilters({ ...filters, status: "all" });
            }}
            className={cn(
              "inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
              statusFilter === "all"
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            <span>All</span>
            <span className="opacity-80">({items.length})</span>
          </button>
          {INQUIRY_STATUSES.map((status) => {
            const count = statusCounts.get(status) ?? 0;
            if (count === 0 && statusFilter !== status) return null;
            return (
              <button
                key={status}
                type="button"
                role="tab"
                aria-selected={statusFilter === status}
                onClick={() => {
                  updateFilters({ ...filters, status });
                }}
                className={cn(
                  "inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
                  statusFilter === status
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <span>{INQUIRY_STATUS_META[status].label}</span>
                <span className="opacity-80">({count})</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Empty States */}
      {hasError ? (
        <Card>
          <CardContent className="p-6 text-sm text-muted-foreground" role="alert">
            We couldn’t load your inquiries. Refresh this page to try again.
          </CardContent>
        </Card>
      ) : unreadOnly && unreadCountUnavailable && filteredItems.length === 0 ? (
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-6 text-sm text-muted-foreground">
            <p role="status">Unread status is unavailable. Refresh this page or clear filters to view your inbox.</p>
            <Button type="button" variant="outline" size="sm" onClick={clearFilters}>Clear filters</Button>
          </CardContent>
        </Card>
      ) : filteredItems.length === 0 && filteredEmptyState ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 px-6 py-12 text-center" role="status">
            <h2 className="font-semibold">{filteredEmptyState.title}</h2>
            <p className="text-sm text-muted-foreground">{filteredEmptyState.description}</p>
            <Button type="button" variant="outline" size="sm" onClick={clearFilters}>
              {filteredEmptyState.action}
            </Button>
          </CardContent>
        </Card>
      ) : items.length === 0 ? (
        <EmptyStateCard
          data-testid="inquiries-empty-state"
          icon={<Inbox className="h-6 w-6" aria-hidden="true" />}
          title={
            viewerRole === "seeker"
              ? "No inquiries sent yet"
              : "No inquiries received yet"
          }
          description={
            viewerRole === "seeker"
              ? "Browse verified hostels, PGs, and student rooms, then send an inquiry to start chatting directly with an owner."
              : "Once seekers inquire about your approved listings, their inquiries and real-time conversations will appear here."
          }
          primaryAction={
            viewerRole === "seeker"
              ? { label: "Explore Stays", href: "/search" }
              : {
                  label: "My Properties",
                  href: "/owner/properties",
                  variant: "outline",
                }
          }
        />
      ) : (
        <div className="space-y-3" data-testid="inquiries-list">
          {filteredItems.map((item) => {
            const href = item.conversationId
              ? `${basePath}/${item.conversationId}?returnTo=${encodeURIComponent(currentReturn)}`
              : basePath;
            const counterpartyName =
              viewerRole === "seeker"
                ? item.counterparty?.hostDisplayName ??
                  item.counterparty?.displayName ??
                  "Property Owner"
                : item.counterparty?.displayName ?? "Stay Seeker";
            const seekerType =
              viewerRole === "owner"
                ? formatUserTypeLabel(item.counterparty?.userType ?? null)
                : null;

            return (
              <Link
                key={item.id}
                href={href}
                data-testid={`inquiry-card-${item.conversationId ?? item.id}`}
                className="group block rounded-2xl border border-border bg-card p-4 shadow-2xs transition-all hover:border-primary/40 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-5"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex min-w-0 items-start gap-3.5 sm:gap-4">
                    {/* Property Thumbnail */}
                    <div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-xl border border-border bg-secondary/60 sm:h-20 sm:w-24">
                      {item.property?.coverImageUrl ? (
                        <PropertyImageWithFallback
                          src={item.property.coverImageUrl}
                          alt={
                            item.property.coverImageAlt ??
                            item.property.title
                          }
                          sizes="96px"
                          className="object-cover"
                          fallback={
                            <div className="flex h-full w-full items-center justify-center text-primary/70">
                              <Building2
                                className="h-5 w-5"
                                aria-hidden="true"
                              />
                            </div>
                          }
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-primary/70">
                          <Building2 className="h-5 w-5" aria-hidden="true" />
                        </div>
                      )}
                    </div>

                    {/* Main Summary */}
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="truncate text-base font-bold text-foreground group-hover:text-primary">
                          {item.property?.title ?? "Accommodation Listing"}
                        </h2>
                        <InquiryStatusBadge status={item.status} />
                        {viewerRole === "owner" && item.status === "open" && (
                          <span
                            data-testid="inquiry-row-needs-reply"
                            className="inline-flex items-center rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900"
                          >
                            Awaiting your response
                          </span>
                        )}
                        {item.unreadCount > 0 && (
                          <span
                            data-testid="inquiry-row-unread"
                            className="inline-flex items-center rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-primary-foreground tabular-nums"
                          >
                            {item.unreadCount} unread
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        {item.property?.locality && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin
                              className="h-3.5 w-3.5 text-primary"
                              aria-hidden="true"
                            />
                            <span>{item.property.locality}</span>
                          </span>
                        )}

                        <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-primary/15 text-[10px] font-bold text-primary">
                            {counterpartyName.slice(0, 1).toUpperCase()}
                          </span>
                          <span>{counterpartyName}</span>
                          {viewerRole === "seeker" &&
                            item.counterparty?.isVerifiedOwner && (
                              <ShieldCheck
                                className="h-3.5 w-3.5 text-emerald-700"
                                aria-label="Verified Owner"
                              />
                            )}
                          {seekerType && (
                            <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-semibold text-secondary-foreground">
                              {seekerType}
                            </span>
                          )}
                        </span>

                        {item.roomOption && (
                          <span className="rounded bg-muted px-1.5 py-0.5 font-medium text-foreground">
                            {item.roomOption.label}
                          </span>
                        )}

                        <span className="inline-flex items-center gap-1">
                          <Users
                            className="h-3.5 w-3.5 text-primary"
                            aria-hidden="true"
                          />
                          <span>
                            {item.occupantCount}{" "}
                            {item.occupantCount === 1 ? "occupant" : "occupants"}
                          </span>
                        </span>

                        {item.preferredMoveInDate && (
                          <span className="inline-flex items-center gap-1">
                            <Calendar
                              className="h-3.5 w-3.5 text-primary"
                              aria-hidden="true"
                            />
                            <span>
                              Move-in:{" "}
                              <FormattedTimestamp
                                value={`${item.preferredMoveInDate}T00:00:00Z`}
                                mode="date"
                              />
                            </span>
                          </span>
                        )}
                      </div>

                      <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                        {item.initialMessage}
                      </p>
                    </div>
                  </div>

                  {/* Right Meta & Action */}
                  <div className="flex shrink-0 items-center justify-between gap-3 border-t border-border/60 pt-2 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                    <FormattedTimestamp
                      value={item.lastMessageAt}
                      className="text-xs font-medium text-muted-foreground tabular-nums"
                    />
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary group-hover:translate-x-0.5 transition-transform">
                      <span>Open Thread</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
