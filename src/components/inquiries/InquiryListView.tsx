"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  Calendar,
  Compass,
  Inbox,
  MapPin,
  MessageSquare,
  ShieldCheck,
  Users,
} from "lucide-react";
import { PropertyImageWithFallback } from "@/components/discovery/PropertyImageWithFallback";
import { FormattedTimestamp } from "@/components/inquiries/FormattedTimestamp";
import { InquiryStatusBadge } from "@/components/inquiries/InquiryStatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  INQUIRY_STATUSES,
  INQUIRY_STATUS_META,
  type InquiryStatus,
} from "@/lib/inquiries/constants";
import type { InquiryListItem } from "@/lib/inquiries/data";
import { cn } from "@/lib/utils";

interface InquiryListViewProps {
  viewerRole: "seeker" | "owner";
  items: InquiryListItem[];
  totalUnread: number;
  pendingResponseCount?: number;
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
}: InquiryListViewProps) {
  const [statusFilter, setStatusFilter] = useState<"all" | InquiryStatus>("all");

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

  const filteredItems = useMemo(() => {
    if (statusFilter === "all") return items;
    return items.filter((item) => item.status === statusFilter);
  }, [items, statusFilter]);

  const basePath =
    viewerRole === "seeker" ? "/dashboard/inquiries" : "/owner/inquiries";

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
          {totalUnread > 0 && (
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
            onClick={() => setStatusFilter("all")}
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
                onClick={() => setStatusFilter(status)}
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
      {items.length === 0 ? (
        <Card data-testid="inquiries-empty-state">
          <CardContent className="flex flex-col items-center justify-center gap-4 px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary text-primary">
              <Inbox className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="max-w-md space-y-1.5">
              <h2 className="text-lg font-bold text-foreground">
                {viewerRole === "seeker"
                  ? "No inquiries sent yet"
                  : "No inquiries received yet"}
              </h2>
              <p className="text-sm text-muted-foreground">
                {viewerRole === "seeker"
                  ? "Browse verified hostels, PGs, and student rooms, then send an inquiry to start chatting directly with an owner."
                  : "Once seekers inquire about your approved listings, their inquiries and real-time conversations will appear here."}
              </p>
            </div>
            {viewerRole === "seeker" ? (
              <Button asChild>
                <Link href="/search">
                  <Compass className="h-4 w-4" aria-hidden="true" />
                  <span>Explore Stays</span>
                </Link>
              </Button>
            ) : (
              <Button asChild variant="outline">
                <Link href="/owner/properties">
                  <Building2 className="h-4 w-4" aria-hidden="true" />
                  <span>View My Properties</span>
                </Link>
              </Button>
            )}
          </CardContent>
        </Card>
      ) : filteredItems.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
            <p className="text-sm font-medium text-muted-foreground">
              No inquiries found with status &ldquo;
              {INQUIRY_STATUS_META[statusFilter as InquiryStatus].label}&rdquo;.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setStatusFilter("all")}
            >
              Show All Inquiries
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3" data-testid="inquiries-list">
          {filteredItems.map((item) => {
            const href = item.conversationId
              ? `${basePath}/${item.conversationId}`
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
