export const NEARBY_RADIUS_METERS = 2000;
export const NEARBY_MAX_RESULTS_PER_CATEGORY = 5;

export const NEARBY_CATEGORIES = [
  "bus_stop",
  "railway_station",
  "hospital",
  "pharmacy",
  "grocery",
  "restaurant",
  "atm",
] as const;

export type NearbyCategory = (typeof NEARBY_CATEGORIES)[number];

export const NEARBY_CATEGORY_LABELS: Record<NearbyCategory, string> = {
  bus_stop: "Bus stops",
  railway_station: "Railway stations",
  hospital: "Hospitals",
  pharmacy: "Pharmacies",
  grocery: "Grocery stores",
  restaurant: "Restaurants",
  atm: "ATMs",
};

export const TRAVEL_MODES = ["walk", "bicycle", "drive"] as const;
export type TravelMode = (typeof TRAVEL_MODES)[number];

export const TRAVEL_MODE_LABELS: Record<TravelMode, string> = {
  walk: "Walking",
  bicycle: "Cycling",
  drive: "Driving",
};

export function isAllowedNearbyCategory(value: unknown): value is NearbyCategory {
  return typeof value === "string" && (NEARBY_CATEGORIES as readonly string[]).includes(value);
}

export function isAllowedTravelMode(value: unknown): value is TravelMode {
  return typeof value === "string" && (TRAVEL_MODES as readonly string[]).includes(value);
}

export interface NearbyPlaceItem {
  name: string;
  category: NearbyCategory;
  distanceMeters: number;
}

export interface LocationIntelResult<T> {
  status: "ready" | "unavailable" | "error";
  reason?: "provider_not_enabled" | "location_not_public" | "invalid_input";
  data?: T;
}

/**
 * Zero-budget server gate: external nearby/routing calls remain disabled unless
 * explicitly enabled with a server-side Geoapify key and confirmed free-tier quota guard.
 */
export function isLocationIntelProviderEnabled(): boolean {
  return (
    typeof process !== "undefined" &&
    process.env.GEOAPIFY_PLACES_ENABLED === "true" &&
    Boolean(process.env.GEOAPIFY_API_KEY?.trim())
  );
}
