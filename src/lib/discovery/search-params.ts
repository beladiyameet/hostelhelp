import { radius, viewMode, type MapView } from "@/lib/maps/validation";
import {
  DISCOVERY_SORT_OPTIONS,
  GENDER_POLICIES,
  PROPERTY_TYPES,
  ROOM_TYPES,
  type DiscoveryGenderPolicy,
  type DiscoveryPropertyType,
  type DiscoveryRoomType,
  type DiscoverySortOption,
} from "@/lib/discovery/constants";

export type RawSearchParams = Record<string, string | string[] | undefined>;

export interface DiscoverySearchFilters {
  city: string | null;
  college: string | null;
  locality: string | null;
  minRent: number | null;
  maxRent: number | null;
  propertyType: DiscoveryPropertyType | null;
  genderPolicy: DiscoveryGenderPolicy | null;
  roomType: DiscoveryRoomType | null;
  amenities: string[];
  sort: DiscoverySortOption;
  page: number;
  radiusKm?: 1 | 3 | 5 | null;
  view?: MapView;
}

const MAX_LOCALITY_LENGTH = 80;
export const MAX_RENT_INR = 500_000;
const MAX_PAGE_NUMBER = 1_000;

export type RentRangeValidationResult =
  | { ok: true; minRent: number | null; maxRent: number | null }
  | { ok: false; message: string };

/**
 * Validates user-entered Min/Max monthly rent bounds before submitting /search filters.
 */
export function validateDiscoveryRentRange(
  minRaw: string,
  maxRaw: string
): RentRangeValidationResult {
  const trimmedMin = minRaw.trim();
  const trimmedMax = maxRaw.trim();

  for (const [label, value] of [["Minimum", trimmedMin], ["Maximum", trimmedMax]]) {
    if (!value || /^\d+$/.test(value)) continue;
    if (/^-(?:\d+\.?\d*|\.\d+)$/.test(value)) {
      return { ok: false, message: label + " rent cannot be negative." };
    }
    if (/^(?:\d+\.\d*|\.\d+)$/.test(value)) {
      return { ok: false, message: label + " rent must be a whole number of rupees." };
    }
    return { ok: false, message: label + " rent must contain digits only." };
  }

  const parsedMin = trimmedMin ? Number.parseInt(trimmedMin, 10) : null;
  const parsedMax = trimmedMax ? Number.parseInt(trimmedMax, 10) : null;

  if (
    (parsedMin !== null && (!Number.isSafeInteger(parsedMin) || parsedMin > MAX_RENT_INR)) ||
    (parsedMax !== null && (!Number.isSafeInteger(parsedMax) || parsedMax > MAX_RENT_INR))
  ) {
    return {
      ok: false,
      message: "Rent budget cannot exceed ₹5,00,000 per month.",
    };
  }

  if (parsedMin !== null && parsedMax !== null && parsedMin > parsedMax) {
    return {
      ok: false,
      message: "Minimum rent cannot exceed maximum rent.",
    };
  }

  return { ok: true, minRent: parsedMin, maxRent: parsedMax };
}

function pickFirst(value: string | string[] | undefined): string | null {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const trimmed = item.trim();
      if (trimmed.length > 0) {
        return trimmed;
      }
    }
  }
  return null;
}

function parseSlugOrId(value: string | string[] | undefined): string | null {
  const raw = pickFirst(value);
  if (!raw) return null;
  const cleaned = raw.slice(0, 100);
  return /^[a-z0-9-]+$/i.test(cleaned) ? cleaned.toLowerCase() : null;
}

function parsePositiveRent(value: string | string[] | undefined): number | null {
  const raw = pickFirst(value);
  if (!raw || !/^\d+$/.test(raw)) return null;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isSafeInteger(parsed) || parsed < 0 || parsed > MAX_RENT_INR) {
    return null;
  }
  return parsed;
}

function parsePage(value: string | string[] | undefined): number {
  const raw = pickFirst(value);
  if (!raw || !/^\d+$/.test(raw)) return 1;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isSafeInteger(parsed) || parsed < 1) return 1;
  return Math.min(parsed, MAX_PAGE_NUMBER);
}

function parseEnum<T extends readonly string[]>(
  value: string | string[] | undefined,
  allowed: T
): T[number] | null {
  const raw = pickFirst(value);
  if (!raw) return null;
  const normalized = raw.toLowerCase();
  return (allowed as readonly string[]).includes(normalized)
    ? (normalized as T[number])
    : null;
}

function parseAmenities(value: string | string[] | undefined): string[] {
  if (!value) return [];
  const rawValues = Array.isArray(value) ? value : [value];
  const unique = new Set<string>();

  for (const entry of rawValues) {
    for (const part of entry.split(",")) {
      const trimmed = part.trim().toLowerCase();
      if (trimmed.length > 0 && /^[a-z0-9-]+$/.test(trimmed)) {
        unique.add(trimmed.slice(0, 80));
      }
    }
  }

  return Array.from(unique);
}

/**
 * Parses and validates URL query parameters for the public /search route.
 */
export function parseDiscoverySearchParams(
  raw: RawSearchParams
): DiscoverySearchFilters {
  let minRent = parsePositiveRent(raw.minRent);
  let maxRent = parsePositiveRent(raw.maxRent);

  if (minRent !== null && maxRent !== null && minRent > maxRent) {
    [minRent, maxRent] = [maxRent, minRent];
  }

  const rawLocality = pickFirst(raw.locality);
  const locality = rawLocality
    ? rawLocality.slice(0, MAX_LOCALITY_LENGTH).replace(/\s+/g, " ")
    : null;

  return {
    city: parseSlugOrId(raw.city),
    college: parseSlugOrId(raw.college),
    locality,
    minRent,
    maxRent,
    propertyType: parseEnum(raw.propertyType, PROPERTY_TYPES),
    genderPolicy: parseEnum(raw.genderPolicy, GENDER_POLICIES),
    roomType: parseEnum(raw.roomType, ROOM_TYPES),
    amenities: parseAmenities(raw.amenities),
    sort: parseEnum(raw.sort, DISCOVERY_SORT_OPTIONS) ?? "newest",
    page: parsePage(raw.page),
    ...(raw.radiusKm ? { radiusKm: radius(pickFirst(raw.radiusKm)) } : {}),
    ...(raw.view ? { view: viewMode(pickFirst(raw.view)) } : {}),
  };
}

/**
 * Serializes validated search filters into a clean /search URL query string.
 */
export function buildDiscoverySearchUrl(
  filters: Partial<DiscoverySearchFilters>,
  basePath = "/search"
): string {
  const params = new URLSearchParams();

  if (filters.city) params.set("city", filters.city);
  if (filters.college) params.set("college", filters.college);
  if (filters.locality) params.set("locality", filters.locality);
  if (filters.minRent !== null && filters.minRent !== undefined) {
    params.set("minRent", String(filters.minRent));
  }
  if (filters.maxRent !== null && filters.maxRent !== undefined) {
    params.set("maxRent", String(filters.maxRent));
  }
  if (filters.propertyType) params.set("propertyType", filters.propertyType);
  if (filters.genderPolicy) params.set("genderPolicy", filters.genderPolicy);
  if (filters.roomType) params.set("roomType", filters.roomType);
  if (filters.amenities && filters.amenities.length > 0) {
    params.set("amenities", filters.amenities.join(","));
  }
  if (filters.sort && filters.sort !== "newest") {
    params.set("sort", filters.sort);
  }
  if (filters.page && filters.page > 1) {
    params.set("page", String(filters.page));
  }

  if (filters.radiusKm && filters.college) params.set("radiusKm", String(filters.radiusKm));
  if (filters.view && filters.view !== "grid") params.set("view", filters.view);
  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

export function countActiveDiscoveryFilters(
  filters: DiscoverySearchFilters
): number {
  let count = 0;
  if (filters.city) count += 1;
  if (filters.college) count += 1;
  if (filters.locality) count += 1;
  if (filters.minRent !== null || filters.maxRent !== null) count += 1;
  if (filters.propertyType) count += 1;
  if (filters.genderPolicy) count += 1;
  if (filters.roomType) count += 1;
  count += filters.amenities.length;
  return count;
}

export function getTotalSearchPages(
  totalCount: number,
  pageSize: number
): number {
  return totalCount > 0 ? Math.ceil(totalCount / pageSize) : 0;
}

export function isSearchPageOutOfRange(
  page: number,
  totalPages: number,
  totalCount: number
): boolean {
  return totalCount > 0 && page > totalPages;
}

export function isOutOfRangeSearchPageError(
  error: { code?: string } | null | undefined
): boolean {
  return error?.code === "PGRST103";
}
