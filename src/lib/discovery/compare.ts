import { ids } from "@/lib/discovery/tools";
import { point, type Point } from "@/lib/maps/validation";

const COLLEGE_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const EARTH_RADIUS_KM = 6371.0088;

export interface ParsedCompareParams {
  ids: string[];
  college: string | null;
  diffOnly: boolean;
}

export function parseCompareParams(raw: {
  ids?: string | string[];
  college?: string | string[];
  diff?: string | string[];
}): ParsedCompareParams {
  const rawIds =
    typeof raw.ids === "string"
      ? raw.ids.slice(0, 512).split(",")
      : Array.isArray(raw.ids)
        ? raw.ids.flatMap((v) => v.slice(0, 512).split(","))
        : [];
  const selectedIds = ids(rawIds, 3);
  const rawCollege = typeof raw.college === "string" ? raw.college.trim().toLowerCase() : "";
  const college =
    rawCollege && rawCollege.length <= 100 && COLLEGE_SLUG_PATTERN.test(rawCollege)
      ? rawCollege
      : null;
  const diffOnly = raw.diff === "1" || raw.diff === "true";
  return { ids: selectedIds, college, diffOnly };
}

export function straightLineKm(from: Point | null, to: Point | null): number | null {
  if (!from || !to) return null;
  const a = point(from.lat, from.lng);
  const b = point(to.lat, to.lng);
  if (!a || !b) return null;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
  const km = EARTH_RADIUS_KM * c;
  return Number.isFinite(km) ? km : null;
}

export function formatStraightLineDistance(km: number | null): string {
  if (km == null || !Number.isFinite(km) || km < 0) return "Unavailable";
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toFixed(km < 10 ? 1 : 0)} km`;
}

/**
 * Returns the minimum numeric value ONLY when >= 2 comparable finite values
 * exist and they are not all identical. Distinguishes 0 from null/undefined.
 */
export function findLowestComparable(values: (number | null | undefined)[]): number | null {
  const valid = values.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  if (valid.length < 2) return null;
  const min = Math.min(...valid);
  const max = Math.max(...valid);
  return min === max ? null : min;
}

/**
 * Returns the maximum numeric value ONLY when >= 2 comparable finite values
 * exist and they are not all identical. Distinguishes 0 from null/undefined.
 */
export function findHighestComparable(values: (number | null | undefined)[]): number | null {
  const valid = values.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  if (valid.length < 2) return null;
  const min = Math.min(...valid);
  const max = Math.max(...valid);
  return min === max ? null : max;
}

export function hasValueDifferences(values: (string | number | boolean | null | undefined)[]): boolean {
  const normalized = values.map((v) => (v == null ? "__NULL__" : String(v)));
  return new Set(normalized).size > 1;
}

export function buildComparePath(
  propertyIds: string[],
  options: { college?: string | null; diffOnly?: boolean } = {}
): string {
  const cleanIds = ids(propertyIds, 3);
  const qs = new URLSearchParams();
  if (cleanIds.length) qs.set("ids", cleanIds.join(","));
  if (options.college && COLLEGE_SLUG_PATTERN.test(options.college)) {
    qs.set("college", options.college);
  }
  if (options.diffOnly) qs.set("diff", "1");
  const query = qs.toString();
  return query ? `/compare?${query}` : "/compare";
}

export function buildCanonicalCompareUrl(
  origin: string,
  propertyIds: string[],
  college?: string | null
): string {
  const path = buildComparePath(propertyIds, { college });
  try {
    const parsed = new URL(origin.trim());
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return path;
    return `${parsed.origin}${path}`;
  } catch {
    return path;
  }
}
