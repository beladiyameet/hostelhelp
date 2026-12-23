import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BedDouble,
  Building2,
  CalendarCheck,
  CheckCircle2,
  Eye,
  Heart,
  MessageSquare,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type {
  OwnerAnalyticsPayload,
  OwnerAnalyticsStatus,
} from "@/lib/analytics/data";
import {
  ANALYTICS_DAY_WINDOWS,
  computeAvailabilityPercent,
  computeInquiryConversionPercent,
  computeListingCompleteness,
  formatAvailabilityLabel,
  type AnalyticsDayWindow,
  type AvailabilityState,
} from "@/lib/analytics/validation";

interface OwnerAnalyticsViewProps {
  status: OwnerAnalyticsStatus;
  data?: OwnerAnalyticsPayload;
  selectedDays: AnalyticsDayWindow;
  selectedPropertyId: string | null;
}

function buildFilterHref(days: AnalyticsDayWindow, propertyId: string | null): string {
  const params = new URLSearchParams();
  params.set("days", String(days));
  if (propertyId) params.set("property", propertyId);
  return `/owner/analytics?${params.toString()}`;
}

function getAvailabilityBadgeClass(state: AvailabilityState): string {
  switch (state) {
    case "none":
      return "bg-[#fdecea] text-[#8a2c24] border-[#f5c6c2]";
    case "low":
      return "bg-[#fbf1de] text-[#80560d] border-[#efd6a3]";
    case "available":
      return "bg-[#e6f1ed] text-[#286050] border-[#bedcd2]";
  }
}

function formatShortDate(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
    return isoDate;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(dt);
}

export function OwnerAnalyticsView({
  status,
  data,
  selectedDays,
  selectedPropertyId,
}: OwnerAnalyticsViewProps) {
  if (status === "unavailable") {
    return (
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              href="/owner"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              Back to dashboard
            </Link>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              Property Performance
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Listing views, inquiries, visits, bed capacity, and completeness insights.
            </p>
          </div>
        </div>
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950"
        >
          <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-semibold">Analytics database migration pending</p>
            <p className="text-amber-900/90">
              Property performance analytics requires the Phase 4.6 database migration
              before live views and metrics can be displayed. Your existing listings,
              inquiries, visits, and reviews remain unaffected.
            </p>
          </div>
        </div>
      </section>
    );
  }

  if (status === "error" || !data) {
    return (
      <section className="space-y-4">
        <div>
          <Link
            href="/owner"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            Back to dashboard
          </Link>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Property Performance
          </h1>
        </div>
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-900"
        >
          <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <p>
            Performance metrics could not be loaded right now. Please refresh to try again.
          </p>
        </div>
      </section>
    );
  }

  const allProperties = data.properties;
  const scopedProperties = selectedPropertyId
    ? allProperties.filter((p) => p.propertyId === selectedPropertyId)
    : allProperties;

  const totalBeds = scopedProperties.reduce((sum, p) => sum + p.totalBeds, 0);
  const availableBeds = scopedProperties.reduce((sum, p) => sum + p.availableBeds, 0);
  const unavailableBeds = scopedProperties.reduce((sum, p) => sum + p.unavailableBeds, 0);
  const availabilityPercent = computeAvailabilityPercent(availableBeds, totalBeds);
  const conversionPercent = computeInquiryConversionPercent(
    data.totals.convertedInquiries,
    data.totals.inquiryCohort
  );
  const maxDailyViews = data.dailyViews.reduce((m, d) => Math.max(m, d.views), 0);

  const labelStep =
    data.dailyViews.length <= 7
      ? 1
      : data.dailyViews.length <= 30
        ? 5
        : 15;

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-primary/15 bg-gradient-to-br from-[#ebf1f7] via-[#f7f9fc] to-[#eeedf7] p-4 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <Link
              href="/owner"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              Back to dashboard
            </Link>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              Property Performance
            </h1>
            <p className="mt-1 text-sm text-foreground/75">
              IST daily window: {formatShortDate(data.startDate)} – {formatShortDate(data.endDate)}
              {data.trackingStartedDate
                ? ` · View tracking since ${formatShortDate(data.trackingStartedDate)}`
                : " · No recorded views yet"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <nav aria-label="Analytics time range" className="inline-flex rounded-xl border border-border bg-card p-1">
              {ANALYTICS_DAY_WINDOWS.map((windowDays) => {
                const isActive = selectedDays === windowDays;
                return (
                  <Link
                    key={windowDays}
                    href={buildFilterHref(windowDays, selectedPropertyId)}
                    aria-current={isActive ? "page" : undefined}
                    className={
                      isActive
                        ? "rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground shadow-xs"
                        : "rounded-lg px-3 py-1.5 text-xs font-semibold text-foreground/80 hover:bg-muted"
                    }
                  >
                    {windowDays} days
                  </Link>
                );
              })}
            </nav>

            {allProperties.length > 1 ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <Link
                  href={buildFilterHref(selectedDays, null)}
                  className={
                    !selectedPropertyId
                      ? "rounded-xl border border-primary/40 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary"
                      : "rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground/80 hover:bg-muted"
                  }
                >
                  All listings
                </Link>
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {selectedPropertyId && scopedProperties.length === 1 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-primary/20 bg-primary/5 px-4 py-3 text-sm">
          <span>
            Filtered to <strong>{scopedProperties[0].title}</strong> ({scopedProperties[0].locality})
          </span>
          <Link
            href={buildFilterHref(selectedDays, null)}
            className="text-xs font-semibold text-primary hover:underline"
          >
            Show all properties
          </Link>
        </div>
      ) : null}

      <section
        aria-label="Key performance metrics"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5"
      >
        <article className="rounded-2xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
            <span className="flex size-8 items-center justify-center rounded-xl bg-[#eaf0f7] text-[#345570]">
              <Eye className="size-4" aria-hidden="true" />
            </span>
            Listing views
          </div>
          <p className="mt-3 text-2xl font-bold tabular-nums">{data.totals.views}</p>
          <p className="mt-1 text-xs text-muted-foreground">Deduplicated, {selectedDays}d</p>
        </article>

        <article className="rounded-2xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
            <span className="flex size-8 items-center justify-center rounded-xl bg-[#f7e9ee] text-[#8a3552]">
              <Heart className="size-4" aria-hidden="true" />
            </span>
            Current saves
          </div>
          <p className="mt-3 text-2xl font-bold tabular-nums">{data.totals.favourites}</p>
          <p className="mt-1 text-xs text-muted-foreground">Active seeker favourites</p>
        </article>

        <article className="rounded-2xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
            <span className="flex size-8 items-center justify-center rounded-xl bg-[#eeedf8] text-[#51447c]">
              <MessageSquare className="size-4" aria-hidden="true" />
            </span>
            Inquiries
          </div>
          <p className="mt-3 text-2xl font-bold tabular-nums">{data.totals.inquiries}</p>
          <p className="mt-1 text-xs text-muted-foreground">Received in {selectedDays}d</p>
        </article>

        <article className="rounded-2xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
            <span className="flex size-8 items-center justify-center rounded-xl bg-[#e6f1ed] text-[#286050]">
              <CalendarCheck className="size-4" aria-hidden="true" />
            </span>
            Visits
          </div>
          <p className="mt-3 text-2xl font-bold tabular-nums">{data.totals.visits}</p>
          <p className="mt-1 text-xs text-muted-foreground">Confirmed or completed</p>
        </article>

        <article className="rounded-2xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
            <span className="flex size-8 items-center justify-center rounded-xl bg-[#fbf1de] text-[#80560d]">
              <TrendingUp className="size-4" aria-hidden="true" />
            </span>
            Inquiry → visit
          </div>
          <p className="mt-3 text-2xl font-bold tabular-nums">
            {conversionPercent === null ? "—" : `${conversionPercent}%`}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {data.totals.inquiryCohort === 0
              ? "No inquiries in window"
              : `${data.totals.convertedInquiries} of ${data.totals.inquiryCohort} cohort`}
          </p>
        </article>
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="min-w-0 rounded-2xl border border-border bg-card p-5 shadow-xs lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="size-5 text-primary" aria-hidden="true" />
              <h2 className="text-lg font-bold text-foreground">Daily listing views</h2>
            </div>
            <span className="text-xs text-muted-foreground">
              Peak: {maxDailyViews} {maxDailyViews === 1 ? "view" : "views"}/day
            </span>
          </div>

          {maxDailyViews === 0 ? (
            <div className="mt-6 flex h-44 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/30 px-4 text-center">
              <p className="text-sm font-medium text-foreground">No listing views recorded in this window</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Views from logged-out seekers and other students are counted once every 30 minutes per session.
                Owner and administrator previews are excluded.
              </p>
            </div>
          ) : (
            <div className="mt-5">
              <div
                role="img"
                aria-label={`Daily listing views bar chart showing ${data.totals.views} total views over ${selectedDays} days`}
                className="flex h-44 items-end gap-1 rounded-xl border border-border/60 bg-muted/20 px-2 pb-2 pt-4"
              >
                {data.dailyViews.map((point) => {
                  const pct =
                    maxDailyViews > 0
                      ? Math.max(point.views > 0 ? 6 : 0, Math.round((point.views / maxDailyViews) * 100))
                      : 0;
                  return (
                    <div
                      key={point.date}
                      title={`${formatShortDate(point.date)}: ${point.views} ${point.views === 1 ? "view" : "views"}`}
                      className="flex h-full flex-1 flex-col items-center justify-end"
                    >
                      <div
                        className={
                          point.views > 0
                            ? "w-full max-w-6 rounded-t-md bg-primary/85 transition-colors hover:bg-primary"
                            : "h-px w-full bg-border/60"
                        }
                        style={point.views > 0 ? { height: `${pct}%` } : undefined}
                      />
                    </div>
                  );
                })}
              </div>
              <div className="mt-2 flex justify-between px-1 text-[11px] text-muted-foreground">
                {data.dailyViews.map((point, idx) =>
                  idx % labelStep === 0 || idx === data.dailyViews.length - 1 ? (
                    <span key={point.date}>{formatShortDate(point.date)}</span>
                  ) : null
                )}
              </div>
            </div>
          )}

          <details className="mt-4">
            <summary className="cursor-pointer text-xs font-semibold text-primary hover:underline">
              View daily data table
            </summary>
            <div className="mt-2 max-h-56 overflow-auto rounded-xl border border-border">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-muted/80 text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Date (IST)</th>
                    <th className="px-3 py-2 text-right font-semibold">Views</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.dailyViews.map((point) => (
                    <tr key={point.date}>
                      <td className="px-3 py-1.5">{formatShortDate(point.date)}</td>
                      <td className="px-3 py-1.5 text-right tabular-nums">{point.views}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </div>

        <div className="min-w-0 rounded-2xl border border-border bg-card p-5 shadow-xs lg:col-span-4">
          <div className="flex items-center gap-2">
            <BedDouble className="size-5 text-primary" aria-hidden="true" />
            <h2 className="text-lg font-bold text-foreground">Bed capacity</h2>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Current active room inventory across {scopedProperties.length}{" "}
            {scopedProperties.length === 1 ? "listing" : "listings"}.
          </p>

          <dl className="mt-5 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-muted/40 p-3">
              <dt className="text-[11px] font-medium text-muted-foreground">Total</dt>
              <dd className="mt-1 text-xl font-bold tabular-nums">{totalBeds}</dd>
            </div>
            <div className="rounded-xl bg-[#e6f1ed] p-3 text-[#286050]">
              <dt className="text-[11px] font-medium">Available</dt>
              <dd className="mt-1 text-xl font-bold tabular-nums">{availableBeds}</dd>
            </div>
            <div className="rounded-xl bg-muted/40 p-3">
              <dt className="text-[11px] font-medium text-muted-foreground">Unavailable</dt>
              <dd className="mt-1 text-xl font-bold tabular-nums">{unavailableBeds}</dd>
            </div>
          </dl>

          <div className="mt-5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-foreground">Available share</span>
              <span className="font-semibold tabular-nums text-foreground">
                {availabilityPercent === null ? "—" : `${availabilityPercent}%`}
              </span>
            </div>
            <div
              role="progressbar"
              aria-valuenow={availabilityPercent ?? 0}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Share of beds currently available"
              className="h-2.5 overflow-hidden rounded-full bg-muted"
            >
              <div
                className="h-full rounded-full bg-[#2f7a62] transition-all"
                style={{ width: `${availabilityPercent ?? 0}%` }}
              />
            </div>
          </div>

          <p className="mt-4 text-xs text-muted-foreground">
            Note: Conversion tracks the distinct share of inquiries received during this window
            from seekers who also booked a confirmed or completed visit.
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-card p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Building2 className="size-5 text-primary" aria-hidden="true" />
            <h2 className="text-lg font-bold text-foreground">Property comparison</h2>
          </div>
          <span className="text-xs text-muted-foreground">
            {allProperties.length} {allProperties.length === 1 ? "property" : "properties"}
          </span>
        </div>

        {allProperties.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-border p-6 text-center">
            <p className="text-sm font-medium text-foreground">No properties yet</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Add a property to start tracking views, inquiries, and room availability.
            </p>
            <Button asChild size="sm" className="mt-3">
              <Link href="/owner/properties/new">Add property</Link>
            </Button>
          </div>
        ) : (
          <>
            <div className="mt-4 hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border text-xs text-muted-foreground">
                  <tr>
                    <th className="py-2.5 pr-4 font-semibold">Property</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Views</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Saves</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Inquiries</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Visits</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Beds</th>
                    <th className="px-3 py-2.5 font-semibold">Availability</th>
                    <th className="py-2.5 pl-3 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {allProperties.map((prop) => {
                    const isSelected = selectedPropertyId === prop.propertyId;
                    return (
                      <tr
                        key={prop.propertyId}
                        className={isSelected ? "bg-primary/5" : "hover:bg-muted/30"}
                      >
                        <td className="py-3 pr-4">
                          <Link
                            href={buildFilterHref(selectedDays, prop.propertyId)}
                            className="font-semibold text-foreground hover:text-primary hover:underline"
                          >
                            {prop.title}
                          </Link>
                          <p className="text-xs text-muted-foreground">{prop.locality}</p>
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums">{prop.views}</td>
                        <td className="px-3 py-3 text-right tabular-nums">{prop.favourites}</td>
                        <td className="px-3 py-3 text-right tabular-nums">{prop.inquiries}</td>
                        <td className="px-3 py-3 text-right tabular-nums">{prop.visits}</td>
                        <td className="px-3 py-3 text-right tabular-nums">
                          {prop.availableBeds}/{prop.totalBeds}
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={
                              "inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold " +
                              getAvailabilityBadgeClass(prop.availabilityState)
                            }
                          >
                            {formatAvailabilityLabel(prop.availabilityState)}
                          </span>
                        </td>
                        <td className="py-3 pl-3 text-right">
                          <Link
                            href={`/owner/properties/${prop.propertyId}`}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                          >
                            Manage
                            <ArrowRight className="size-3.5" aria-hidden="true" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="mt-4 space-y-3 md:hidden">
              {allProperties.map((prop) => (
                <article
                  key={prop.propertyId}
                  className="rounded-xl border border-border bg-background p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        href={buildFilterHref(selectedDays, prop.propertyId)}
                        className="font-semibold text-foreground hover:text-primary"
                      >
                        {prop.title}
                      </Link>
                      <p className="text-xs text-muted-foreground">{prop.locality}</p>
                    </div>
                    <span
                      className={
                        "shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold " +
                        getAvailabilityBadgeClass(prop.availabilityState)
                      }
                    >
                      {formatAvailabilityLabel(prop.availabilityState)}
                    </span>
                  </div>
                  <dl className="mt-3 grid grid-cols-4 gap-2 text-center text-xs">
                    <div className="rounded-lg bg-muted/50 p-2">
                      <dt className="text-muted-foreground">Views</dt>
                      <dd className="font-bold tabular-nums">{prop.views}</dd>
                    </div>
                    <div className="rounded-lg bg-muted/50 p-2">
                      <dt className="text-muted-foreground">Saves</dt>
                      <dd className="font-bold tabular-nums">{prop.favourites}</dd>
                    </div>
                    <div className="rounded-lg bg-muted/50 p-2">
                      <dt className="text-muted-foreground">Inq.</dt>
                      <dd className="font-bold tabular-nums">{prop.inquiries}</dd>
                    </div>
                    <div className="rounded-lg bg-muted/50 p-2">
                      <dt className="text-muted-foreground">Beds</dt>
                      <dd className="font-bold tabular-nums">{prop.availableBeds}/{prop.totalBeds}</dd>
                    </div>
                  </dl>
                  <div className="mt-3 text-right">
                    <Link
                      href={`/owner/properties/${prop.propertyId}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                    >
                      Manage listing
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </section>

      {scopedProperties.length > 0 ? (
        <section className="rounded-2xl border border-border bg-card p-5 shadow-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="size-5 text-primary" aria-hidden="true" />
            <h2 className="text-lg font-bold text-foreground">Listing completeness</h2>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Higher completeness helps students evaluate your property faster.
          </p>

          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {scopedProperties.map((prop) => {
              const completeness = computeListingCompleteness({
                propertyId: prop.propertyId,
                hasDescription: prop.hasDescription,
                activeRooms: prop.activeRooms,
                photoCount: prop.photoCount,
                amenityCount: prop.amenityCount,
                hasVerifiedPin: prop.hasVerifiedPin,
                isVerified: prop.isVerified,
              });
              const missing = [
                ...completeness.missingRequired,
                ...completeness.missingRecommended,
              ];
              return (
                <article
                  key={prop.propertyId}
                  className="rounded-xl border border-border bg-background p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="min-w-0 truncate text-sm font-bold text-foreground">
                      {prop.title}
                    </h3>
                    <span className="shrink-0 text-sm font-bold tabular-nums text-primary">
                      {completeness.score}%
                    </span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{ width: `${completeness.score}%` }}
                    />
                  </div>
                  {missing.length === 0 ? (
                    <p className="mt-2.5 text-xs font-medium text-[#286050]">
                      All required and recommended items are complete.
                    </p>
                  ) : (
                    <ul className="mt-2.5 space-y-1 text-xs text-muted-foreground">
                      {missing.map((item) => (
                        <li key={item}>• {item}</li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-3">
                    <Link
                      href={`/owner/properties/${prop.propertyId}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                    >
                      Improve listing
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ) : null}
    </div>
  );
}
