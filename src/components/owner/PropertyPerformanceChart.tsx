"use client";

import { useState } from "react";
import type { DailyCountPoint, DailyViewPoint } from "@/lib/analytics/data";
import {
  computeIntegerYTicks,
  formatChartAxisDate,
  formatChartFullDate,
  selectAxisTickIndices,
} from "@/lib/analytics/chart-format";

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
  const [selection, setSelection] = useState<{ scope: string; index: number } | null>(null);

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

  // Scope resets stale tooltip state automatically when metric, window, or data range changes.
  const firstKey = displaySeries?.[0]?.date ?? "";
  const lastKey = displaySeries?.[displaySeries.length - 1]?.date ?? "";
  const selectionScope = `${metric}:${days}:${compact ? "c" : "f"}:${firstKey}:${lastKey}`;
  const activeIndex =
    selection && selection.scope === selectionScope ? selection.index : null;

  const total = displaySeries ? displaySeries.reduce((s, p) => s + p.value, 0) : 0;
  const peak = displaySeries ? displaySeries.reduce((m, p) => Math.max(m, p.value), 0) : 0;
  const yTicks = computeIntegerYTicks(peak);
  const yMax = yTicks[yTicks.length - 1] ?? 1;

  const width = 640;
  const height = compact ? 148 : 228;
  const padLeft = 36;
  const padRight = 22;
  const padTop = 18;
  const padBottom = 30;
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

  const desktopMaxLabels = compact
    ? Math.min(5, points.length)
    : points.length <= 7
      ? 7
      : 6;
  const mobileMaxLabels = Math.min(3, points.length);
  const desktopLabelSet = new Set(selectAxisTickIndices(points.length, desktopMaxLabels));
  const mobileLabelSet = new Set(selectAxisTickIndices(points.length, mobileMaxLabels));

  const hitColumnWidth =
    points.length <= 1 ? innerW : innerW / Math.max(1, points.length - 1);

  const tooltipLeftPct = activePoint
    ? Math.min(82, Math.max(18, (activePoint.x / width) * 100))
    : 50;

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
                  setSelection(null);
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
            : `${compact ? `Last ${displaySeries.length}d · ` : ""}${total} ${pluralizeUnit(meta.unit, total)} · peak ${peak}/day`}
        </span>
      </div>

      {displaySeries === null ? (
        <div
          className={
            compact
              ? "flex min-h-[164px] items-center justify-center rounded-xl border border-dashed border-amber-300 bg-amber-50/70 px-4 py-6 text-center text-xs text-amber-950"
              : "flex min-h-[244px] items-center justify-center rounded-xl border border-dashed border-amber-300 bg-amber-50/70 px-4 py-6 text-center text-xs text-amber-950"
          }
        >
          Daily {meta.shortLabel.toLowerCase()} series activates after Migration 31 is applied.
          Listing views and aggregate KPIs remain available.
        </div>
      ) : total === 0 ? (
        <div
          className={
            compact
              ? "flex min-h-[164px] flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/25 px-4 py-6 text-center"
              : "flex min-h-[244px] flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/25 px-4 py-6 text-center"
          }
        >
          <p className="text-sm font-medium text-foreground">
            No {meta.shortLabel.toLowerCase()} recorded in this window
          </p>
          <p className="mt-1 max-w-md text-xs text-muted-foreground">
            {metric === "views"
              ? trackingStartedDate
                ? `View tracking active since ${formatChartFullDate(trackingStartedDate)}. Owner and admin previews are excluded.`
                : "View tracking has not recorded any eligible public visits yet. No historical views are fabricated."
              : metric === "inquiries"
                ? `No new inquiries created during the last ${compact ? Math.min(days, 14) : days} days (IST).`
                : `No confirmed or completed visits created during the last ${compact ? Math.min(days, 14) : days} days (IST).`}
          </p>
        </div>
      ) : (
        <div
          className={
            compact
              ? "relative min-h-[164px] rounded-xl border border-border/70 bg-muted/15 px-2 pb-2 pt-3 sm:px-3"
              : "relative min-h-[244px] rounded-xl border border-border/70 bg-muted/15 px-2 pb-2 pt-3 sm:px-3"
          }
          onMouseLeave={() => setSelection(null)}
        >
          {activePoint ? (
            <div
              role="status"
              aria-live="polite"
              style={{ left: `${tooltipLeftPct}%` }}
              className="pointer-events-none absolute top-2 z-10 -translate-x-1/2 whitespace-nowrap rounded-lg border border-border bg-card px-2.5 py-1 text-xs shadow-sm"
            >
              <span className="font-semibold text-foreground">
                {formatChartFullDate(activePoint.date)}
              </span>
              <span className="mx-1.5 text-muted-foreground">·</span>
              <span className="tabular-nums text-foreground">
                {activePoint.value} {pluralizeUnit(meta.unit, activePoint.value)}
              </span>
            </div>
          ) : (
            <div className="mb-1 text-[11px] text-muted-foreground">
              Hover, focus, or tap any day to inspect values.
            </div>
          )}

          <div className={activePoint ? "pt-6" : ""}>
            <svg
              viewBox={`0 0 ${width} ${height}`}
              role="img"
              aria-label={`Property Performance line graph for ${meta.label}: ${total} total over ${displaySeries.length} days`}
              className="h-auto w-full select-none overflow-visible"
            >
              {/* Horizontal gridlines & unique integer Y-axis ticks */}
              {yTicks.map((val) => {
                const y = padTop + innerH - (val / yMax) * innerH;
                return (
                  <g key={val}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={width - padRight}
                      y2={y}
                      stroke="currentColor"
                      strokeOpacity={val === 0 ? 0.2 : 0.1}
                      strokeDasharray={val === 0 ? undefined : "3 3"}
                    />
                    <text
                      x={padLeft - 8}
                      y={y + 3.5}
                      textAnchor="end"
                      fontSize={10.5}
                      fill="currentColor"
                      fillOpacity={0.68}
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

              {/* Vertical guide line on active point */}
              {activePoint ? (
                <line
                  x1={activePoint.x}
                  y1={padTop}
                  x2={activePoint.x}
                  y2={padTop + innerH}
                  stroke={meta.stroke}
                  strokeOpacity={0.45}
                  strokeWidth={1.25}
                  strokeDasharray="3 3"
                />
              ) : null}

              {/* Full-height invisible pointer hit strips (works on zero-count days too) */}
              {points.map((pt) => {
                const rectX = Math.max(padLeft, pt.x - hitColumnWidth / 2);
                const rectW = Math.min(width - padRight - rectX, hitColumnWidth);
                return (
                  <rect
                    key={`hit-${pt.date}`}
                    x={rectX}
                    y={padTop}
                    width={Math.max(4, rectW)}
                    height={innerH}
                    fill="transparent"
                    className="cursor-pointer"
                    onMouseEnter={() => setSelection({ scope: selectionScope, index: pt.idx })}
                    onClick={() =>
                      setSelection(
                        activeIndex === pt.idx ? null : { scope: selectionScope, index: pt.idx }
                      )
                    }
                  />
                );
              })}

              {/* Visible & keyboard-focusable data points */}
              {points.map((pt) => {
                const isActive = activeIndex === pt.idx;
                return (
                  <circle
                    key={pt.date}
                    cx={pt.x}
                    cy={pt.y}
                    r={isActive ? 5.25 : pt.value > 0 ? 3.25 : 2}
                    fill={isActive || pt.value > 0 ? meta.stroke : "#ffffff"}
                    stroke={meta.stroke}
                    strokeWidth={isActive ? 2 : 1.5}
                    tabIndex={0}
                    role="button"
                    aria-label={`${formatChartFullDate(pt.date)}: ${pt.value} ${pluralizeUnit(meta.unit, pt.value)}`}
                    onMouseEnter={() => setSelection({ scope: selectionScope, index: pt.idx })}
                    onFocus={() => setSelection({ scope: selectionScope, index: pt.idx })}
                    onBlur={() => setSelection(null)}
                    onClick={() =>
                      setSelection(
                        activeIndex === pt.idx ? null : { scope: selectionScope, index: pt.idx }
                      )
                    }
                    className="cursor-pointer outline-none motion-safe:transition-[r]"
                  />
                );
              })}

              {/* Responsive X-axis labels (desktop vs mobile density, never overlapping) */}
              {points.map((pt) => {
                const showDesktop = desktopLabelSet.has(pt.idx);
                const showMobile = mobileLabelSet.has(pt.idx);
                if (!showDesktop && !showMobile) return null;
                const visibilityClass =
                  showMobile && showDesktop
                    ? ""
                    : showDesktop
                      ? "hidden sm:inline"
                      : "sm:hidden";
                const anchor =
                  points.length <= 1
                    ? "middle"
                    : pt.idx === 0
                      ? "start"
                      : pt.idx === points.length - 1
                        ? "end"
                        : "middle";
                return (
                  <text
                    key={`lbl-${pt.date}`}
                    x={pt.x}
                    y={height - 8}
                    textAnchor={anchor}
                    fontSize={10.5}
                    fill="currentColor"
                    fillOpacity={0.7}
                    className={visibilityClass}
                  >
                    {formatChartAxisDate(pt.date)}
                  </text>
                );
              })}
            </svg>
          </div>
        </div>
      )}

      {!compact && displaySeries !== null ? (
        <details>
          <summary className="cursor-pointer text-xs font-semibold text-primary hover:underline">
            View daily {meta.shortLabel.toLowerCase()} table
          </summary>
          <div className="mt-2 max-h-56 overflow-auto rounded-xl border border-border">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-muted/90 text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-semibold">Date (IST)</th>
                  <th className="px-3 py-2 text-right font-semibold">{meta.label}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {displaySeries.map((pt) => (
                  <tr key={pt.date}>
                    <td className="px-3 py-1.5 whitespace-nowrap">
                      {formatChartFullDate(pt.date)}
                    </td>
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
