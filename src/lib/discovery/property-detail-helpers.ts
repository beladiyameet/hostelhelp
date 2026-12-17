import {
  buildDiscoverySearchUrl,
  parseDiscoverySearchParams,
  type RawSearchParams,
} from "@/lib/discovery/search-params";

export function getSafePropertySearchReturn(
  rawFrom: string | string[] | undefined
): string | null {
  const value = Array.isArray(rawFrom) ? rawFrom[0] : rawFrom;
  if (!value) return null;
  if (!value.startsWith("/search")) return null;
  if (value.startsWith("//") || value.includes("\\") || /%2f%2f/i.test(value)) {
    return null;
  }
  try {
    const url = new URL(value, "https://hostelhelp.local");
    if (url.origin !== "https://hostelhelp.local" || url.pathname !== "/search") {
      return null;
    }
    const raw: RawSearchParams = Object.fromEntries(url.searchParams.entries());
    return buildDiscoverySearchUrl(parseDiscoverySearchParams(raw));
  } catch {
    return null;
  }
}

export function getCanonicalPropertyUrl(propertyId: string): string {
  return `/properties/${propertyId}`;
}

export function getRoomOccupantCompatibilityMessage(
  room:
    | {
        label: string;
        availableBeds: number;
        sharingCapacity: number;
      }
    | null,
  occupantCount: number
): string | null {
  if (!room) return null;
  if (!Number.isInteger(occupantCount) || occupantCount < 1 || occupantCount > 12) {
    return "Occupant count must be a whole number between 1 and 12.";
  }
  const capacity = Math.min(room.availableBeds, room.sharingCapacity);
  return occupantCount <= capacity
    ? null
    : `${room.label} can accommodate up to ${capacity} occupant(s).`;
}

export function getStoredDepositLabel(securityDepositInr: number): string {
  return securityDepositInr === 0
    ? "₹0 stored deposit"
    : "Listed security deposit";
}
