"use client";

import { useState } from "react";
import type { DailyCountPoint, DailyViewPoint } from "@/lib/analytics/data";

export type PerformanceMetric = "views" | "inquiries" | "visits";

interface PropertyPerformanceChartProps {
  dailyViews: DailyViewPoint[];
  dailyInquiries?: DailyCountPoint[];
  dailyVisits?: DailyCountPoint[];
  trackingStartedDate: string | null;
  days: number;
  compact?: boolean;
  defaultMetric?: PerformanceMetric;
}

const METRIC_META: Record<
  PerformanceMetric,
  { label: string; shortLabel: string; stroke: string; fill: string; unit: string }
> = {
  views: {
    label: "Listing views",
    shortLabel: "Views",
    stroke: "#345570",
    fill: "rgba(52, 85, 112, 0.12)",
    unit: "view",
  },
  inquiries: {
    label: "Inquiries",
    shortLabel: "Inquiries",
    stroke: "#51447c",
    fill: "rgba(81, 68, 124, 0.12)",
    unit: "inquiry",
  },
  visits: {
    label: "Visits (confirmed/completed)",
    shortLabel: "Visits",
    stroke: "#286050",
    fill: "rgba(40, 96, 80, 0.12)",
    unit: "visit",
  },
};

function formatShortDate(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
    return isoDate;
  }
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

function pluralizeUnit(unit: string, count: number): string {
  if (count === 1) return unit;
  if (unit === "inquiry") return "inquiries";
  return `${unit}s`;
}

export function PropertyPerformanceChart({
  dailyViews,
  dailyInquiries,
  dailyVisits,
  trackingStartedDate,
  days,
  compact = false,
  defaultMetric,
}: PropertyPerformanceChartProps) {
  const hasViews = dailyViews.some((p) => p.views > 0);
  const hasInquiries = Boolean(dailyInquiries && dailyInquiries.some((p) => p.count > 0));
  const hasVisits = Boolean(dailyVisits && dailyVisits.some((p) => p.count > 0));

  const initialMetric: PerformanceMetric =
    defaultMetric ??
    (hasViews ? "views" : hasInquiries ? "inquiries" : hasVisits ? "visits" : "views");

  const [metric, setMetric] = useState<PerformanceMetric>(initialMetric);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const series: Array<{ date: string; value: number }> | null =
    metric === "views"
      ? dailyViews.map((p) => ({ date: p.date, value: p.views }))
      : metric === "inquiries"
        ? dailyInquiries
          ? dailyInquiries.map((p) => ({ date: p.date, value: p.count }))
          : null
        : dailyVisits
          ? dailyVisits.map((p) => ({ date: p.date, value: p.count }))
          : null;

  const meta = METRIC_META[metric];
  const displaySeries = series
    ? compact
      ? series.slice(-14)
      : series
    : null;
  const total = displaySeries ? displaySeries.reduce((s, p) => s + p.value, 0) : 0;
  const peak = displaySeries ? displaySeries.reduce((m, p) => Math.max(m, p.value), 0) : 0;
  const yMax = Math.max(1, peak);

  const width = 640;
  const height = compact ? 130 : 210;
  const padLeft = 36;
  const padRight = 14;
  const padTop = 14;
  const padBottom = 26;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const points = (displaySeries ?? []).map((pt, idx, arr) => {
    const x =
      arr.length <= 1
        ? padLeft + innerW / 2
        : padLeft + (idx / (arr.length - 1)) * innerW;
    const y = padTop + innerH - (pt.value / yMax) * innerH;
    return { ...pt, x, y, idx };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(" ");
  const areaPath =
    points.length > 0
      ? `${linePath} L${points[points.length - 1].x.toFixed(1)},${(padTop + innerH).toFixed(1)} L${points[0].x.toFixed(1)},${(padTop + innerH).toFixed(1)} Z`
      : "";

  const activePoint =
    activeIndex !== null && points[activeIndex] ? points[activeIndex] : null;
  const labelStep =
    points.length <= 7 ? 1 : points.length <= 14 ? 3 : points.length <= 30 ? 5 : 15;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Property Performance metric"
          className="inline-flex flex-wrap rounded-xl border border-border bg-background p-0.5 text-xs font-semibold"
        >
          {(["views", "inquiries", "visits"] as const).map((key) => {
            const isSelected = metric === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => {
                  setMetric(key);
                  setActiveIndex(null);
                }}
                className={
                  isSelected
                    ? "rounded-lg bg-primary px-2.5 py-1 text-primary-foreground shadow-xs"
                    : "rounded-lg px-2.5 py-1 text-foreground/75 hover:bg-muted"
                }
              >
                {METRIC_META[key].shortLabel}
              </button>
            );
          })}
        </div>

        <span className="text-xs text-muted-foreground tabular-nums">
          {displaySeries === null
            ? "Migration 31 pending"
            : `${total} ${pluralizeUnit(meta.unit, total)} · peak ${peak}/day`}
        </span>
      </div>

      {displaySeries === null ? (
        <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50/70 px-4 py-6 text-center text-xs text-amber-950">
          Daily {meta.shortLabel.toLowerCase()} series activates after Migration 31 is applied.
          Listing views and aggregate KPIs remain available.
        </div>
      ) : total === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-muted/25 px-4 py-6 text-center">
          <p className="text-sm font-medium text-foreground">
            No {meta.shortLabel.toLowerCase()} recorded in this window
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {metric === "views"
              ? trackingStartedDate
                ? `View tracking active since ${formatShortDate(trackingStartedDate)}. Owner and admin previews are excluded.`
                : "View tracking has not recorded any eligible public visits yet. No historical views are fabricated."
              : metric === "inquiries"
                ? `No new inquiries created during the last ${compact ? Math.min(days, 14) : days} days (IST).`
                : `No confirmed or completed visits created during the last ${compact ? Math.min(days, 14) : days} days (IST).`}
          </p>
        </div>
      ) : (
        <div className="relative rounded-xl border border-border/70 bg-muted/15 p-2 sm:p-3">
          {activePoint ? (
            <div
              role="status"
              aria-live="polite"
              className="mb-1.5 inline-flex items-center gap-2 rounded-lg border border-border bg-card px-2.5 py-1 text-xs shadow-xs"
            >
              <span className="font-semibold text-foreground">
                {formatShortDate(activePoint.date)}
              </span>
              <span className="tabular-nums text-muted-foreground">
                {activePoint.value} {pluralizeUnit(meta.unit, activePoint.value)}
              </span>
            </div>
          ) : (
            <div className="mb-1.5 text-[11px] text-muted-foreground">
              Hover, focus, or tap a data point to inspect daily values.
            </div>
          )}

          <svg
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label={`Property Performance line graph for ${meta.label}: ${total} total over ${displaySeries.length} days`}
            className="h-auto w-full overflow-visible"
          >
            {/* Horizontal gridlines */}
            {[0, 0.5, 1].map((ratio) => {
              const y = padTop + innerH - ratio * innerH;
              const val = Math.round(ratio * yMax);
              return (
                <g key={ratio}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={width - padRight}
                    y2={y}
                    stroke="currentColor"
                    strokeOpacity={0.12}
                    strokeDasharray={ratio === 0 ? undefined : "3 3"}
                  />
                  <text
                    x={padLeft - 6}
                    y={y + 4}
                    textAnchor="end"
                    fontSize={10}
                    fill="currentColor"
                    fillOpacity={0.65}
                  >
                    {val}
                  </text>
                </g>
              );
            })}

            {/* Area fill & line */}
            {areaPath ? <path d={areaPath} fill={meta.fill} /> : null}
            {linePath ? (
              <path
                d={linePath}
                fill="none"
                stroke={meta.stroke}
                strokeWidth={2.25}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ) : null}

            {/* Interactive data points */}
            {points.map((pt) => {
              const isActive = activeIndex === pt.idx;
              return (
                <g key={pt.date}>
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isActive ? 5 : pt.value > 0 ? 3.25 : 2}
                    fill={isActive || pt.value > 0 ? meta.stroke : "#ffffff"}
                    stroke={meta.stroke}
                    strokeWidth={1.5}
                    tabIndex={0}
                    role="button"
                    aria-label={`${formatShortDate(pt.date)}: ${pt.value} ${pluralizeUnit(meta.unit, pt.value)}`}
                    onMouseEnter={() => setActiveIndex(pt.idx)}
                    onMouseLeave={() => setActiveIndex(null)}
                    onFocus={() => setActiveIndex(pt.idx)}
                    onBlur={() => setActiveIndex(null)}
                    onClick={() => setActiveIndex(isActive ? null : pt.idx)}
                    className="cursor-pointer outline-none motion-safe:transition-[r]"
                  />
                </g>
              );
            })}

            {/* X-axis date labels */}
            {points.map((pt) =>
              pt.idx % labelStep === 0 || pt.idx === points.length - 1 ? (
                <text
                  key={`lbl-${pt.date}`}
                  x={pt.x}
                  y={height - 6}
                  textAnchor={
                    pt.idx === 0
                      ? "start"
                      : pt.idx === points.length - 1
                        ? "end"
                        : "middle"
                  }
                  fontSize={10}
                  fill="currentColor"
                  fillOpacity={0.65}
                >
                  {formatShortDate(pt.date)}
                </text>
              ) : null
            )}
          </svg>
        </div>
      )}

      {!compact && displaySeries !== null ? (
        <details>
          <summary className="cursor-pointer text-xs font-semibold text-primary hover:underline">
            View daily {meta.shortLabel.toLowerCase()} table
          </summary>
          <div className="mt-2 max-h-56 overflow-auto rounded-xl border border-border">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-muted/80 text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-semibold">Date (IST)</th>
                  <th className="px-3 py-2 text-right font-semibold">{meta.label}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {displaySeries.map((pt) => (
                  <tr key={pt.date}>
                    <td className="px-3 py-1.5">{formatShortDate(pt.date)}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{pt.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      ) : null}
    </div>
  );
}
