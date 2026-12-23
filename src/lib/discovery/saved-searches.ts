export const MAX_SAVED_SEARCHES = 20;
export const MAX_SAVED_SEARCH_NAME_LENGTH = 60;

export const ALLOWED_SAVED_SEARCH_KEYS = [
  "city",
  "college",
  "radiusKm",
  "minRent",
  "maxRent",
  "propertyType",
  "genderPolicy",
  "roomType",
  "amenities",
  "sort",
  "q",
] as const;

export type SavedSearchFilterKey = (typeof ALLOWED_SAVED_SEARCH_KEYS)[number];
export type SavedSearchFilters = Partial<Record<SavedSearchFilterKey, string | number | string[]>>;

const ALLOWED_RADIUS = new Set([1, 3, 5]);
const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,80}$/;

/**
 * Validates and strips saved-search filters strictly against supported discovery
 * parameters. Rejects private coordinates, arbitrary URLs, tokens, and unknown keys.
 */
export function sanitizeSavedSearchFilters(raw: unknown): SavedSearchFilters | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const input = raw as Record<string, unknown>;
  const clean: SavedSearchFilters = {};

  for (const key of ALLOWED_SAVED_SEARCH_KEYS) {
    const val = input[key];
    if (val === undefined || val === null || val === "") continue;

    if (key === "radiusKm") {
      const n = Number(val);
      if (ALLOWED_RADIUS.has(n)) clean.radiusKm = n;
      continue;
    }

    if (key === "minRent" || key === "maxRent") {
      const n = Number(val);
      if (Number.isInteger(n) && n >= 0 && n <= 1_000_000) clean[key] = n;
      continue;
    }

    if (key === "amenities") {
      if (Array.isArray(val)) {
        const list = val
          .filter((item): item is string => typeof item === "string" && SLUG_RE.test(item.trim()))
          .map((item) => item.trim())
          .slice(0, 20);
        if (list.length > 0) clean.amenities = Array.from(new Set(list));
      }
      continue;
    }

    if (typeof val === "string") {
      const trimmed = val.trim();
      if (!trimmed) continue;
      if (key === "q") {
        clean.q = trimmed.slice(0, 80);
      } else if (SLUG_RE.test(trimmed) || key === "sort" || key === "propertyType" || key === "genderPolicy" || key === "roomType") {
        clean[key] = trimmed.slice(0, 80);
      }
    }
  }

  return clean;
}

export function validateSavedSearchName(raw: unknown):
  | { valid: true; name: string }
  | { valid: false; message: string } {
  const name = typeof raw === "string" ? raw.trim() : "";
  if (name.length < 1 || name.length > MAX_SAVED_SEARCH_NAME_LENGTH) {
    return {
      valid: false,
      message: `Search name must be between 1 and ${MAX_SAVED_SEARCH_NAME_LENGTH} characters.`,
    };
  }
  return { valid: true, name };
}

export function buildSavedSearchHref(filters: SavedSearchFilters): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) {
      if (value.length > 0) params.set(key, value.join(","));
    } else {
      params.set(key, String(value));
    }
  }
  const qs = params.toString();
  return qs ? `/search?${qs}` : "/search";
}
