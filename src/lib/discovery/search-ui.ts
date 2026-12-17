import type {
  DiscoveryGenderPolicy,
  DiscoveryPropertyType,
  DiscoveryRoomType,
} from "@/lib/discovery/constants";
import type { DiscoverySearchFilters } from "@/lib/discovery/search-params";

export const SEARCH_BUDGET_PRESETS = [
  { maxRent: 5_000, label: "Up to ₹5,000" },
  { maxRent: 8_000, label: "Up to ₹8,000" },
  { maxRent: 10_000, label: "Up to ₹10,000" },
  { maxRent: 15_000, label: "Up to ₹15,000" },
] as const;

export interface DiscoverySearchDraft {
  city: string;
  college: string;
  locality: string;
  minRent: string;
  maxRent: string;
  propertyType: DiscoveryPropertyType | "";
  genderPolicy: DiscoveryGenderPolicy | "";
  roomType: DiscoveryRoomType | "";
  amenities: string[];
}

export function createDiscoverySearchDraft(
  filters: DiscoverySearchFilters
): DiscoverySearchDraft {
  return {
    city: filters.city ?? "",
    college: filters.college ?? "",
    locality: filters.locality ?? "",
    minRent: filters.minRent !== null ? String(filters.minRent) : "",
    maxRent: filters.maxRent !== null ? String(filters.maxRent) : "",
    propertyType: filters.propertyType ?? "",
    genderPolicy: filters.genderPolicy ?? "",
    roomType: filters.roomType ?? "",
    amenities: [...filters.amenities],
  };
}

export function createEmptyDiscoverySearchDraft(): DiscoverySearchDraft {
  return {
    city: "",
    college: "",
    locality: "",
    minRent: "",
    maxRent: "",
    propertyType: "",
    genderPolicy: "",
    roomType: "",
    amenities: [],
  };
}

export function countDiscoverySearchDraftFilters(
  draft: DiscoverySearchDraft
): number {
  let count = 0;
  if (draft.city) count += 1;
  if (draft.college) count += 1;
  if (draft.locality.trim()) count += 1;
  if (draft.minRent.trim() || draft.maxRent.trim()) count += 1;
  if (draft.propertyType) count += 1;
  if (draft.genderPolicy) count += 1;
  if (draft.roomType) count += 1;
  count += draft.amenities.length;
  return count;
}

export function getActiveSearchBudgetPreset(
  minRent: string,
  maxRent: string
): number | null {
  const normalizedMin = minRent.trim();
  const normalizedMax = maxRent.trim();
  if (normalizedMin || !/^\d+$/.test(normalizedMax)) return null;

  const value = Number(normalizedMax);
  return SEARCH_BUDGET_PRESETS.some((preset) => preset.maxRent === value)
    ? value
    : null;
}
