export const ANALYTICS_DAY_WINDOWS = [7, 30, 90] as const;
export type AnalyticsDayWindow = (typeof ANALYTICS_DAY_WINDOWS)[number];

export type AvailabilityState = "available" | "low" | "none";

export function parseAnalyticsDays(raw: unknown): AnalyticsDayWindow {
  const num = Number(raw);
  if (num === 7 || num === 30 || num === 90) return num;
  return 30;
}

export function isValidVisitorToken(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{16,128}$/.test(value);
}

export function classifyAvailabilityState(availableBeds: number): AvailabilityState {
  if (!Number.isFinite(availableBeds) || availableBeds <= 0) return "none";
  if (availableBeds <= 2) return "low";
  return "available";
}

export function formatAvailabilityLabel(state: AvailabilityState): string {
  switch (state) {
    case "none":
      return "No availability";
    case "low":
      return "Low availability";
    case "available":
      return "Available";
  }
}

export function computeAvailabilityPercent(
  availableBeds: number,
  totalBeds: number
): number | null {
  if (!Number.isFinite(totalBeds) || totalBeds <= 0 || !Number.isFinite(availableBeds)) {
    return null;
  }
  return Math.max(0, Math.min(100, Math.round((availableBeds / totalBeds) * 100)));
}

export function computeInquiryConversionPercent(
  convertedInquiries: number,
  inquiryCohort: number
): number | null {
  if (!Number.isFinite(inquiryCohort) || inquiryCohort <= 0) return null;
  if (!Number.isFinite(convertedInquiries) || convertedInquiries < 0) return null;
  return Math.max(0, Math.min(100, Math.round((convertedInquiries / inquiryCohort) * 100)));
}

export interface CompletenessInput {
  propertyId: string;
  hasDescription: boolean;
  activeRooms: number;
  photoCount: number;
  amenityCount: number;
  hasVerifiedPin: boolean;
  isVerified: boolean;
}

export interface CompletenessResult {
  score: number;
  missingRequired: string[];
  missingRecommended: string[];
}

export function computeListingCompleteness(input: CompletenessInput): CompletenessResult {
  const checks: Array<{ ok: boolean; weight: number; label: string; required: boolean }> = [
    { ok: input.hasDescription, weight: 20, label: "Add a detailed property description", required: true },
    { ok: input.activeRooms > 0, weight: 25, label: "Add at least one active room option", required: true },
    { ok: input.photoCount > 0, weight: 20, label: "Upload at least one property photo", required: true },
    { ok: input.amenityCount >= 3, weight: 15, label: "Select at least 3 amenities", required: false },
    { ok: input.hasVerifiedPin, weight: 10, label: "Pin and verify exact map location", required: false },
    { ok: input.isVerified, weight: 10, label: "Complete admin verification", required: false },
  ];

  let score = 0;
  const missingRequired: string[] = [];
  const missingRecommended: string[] = [];

  for (const c of checks) {
    if (c.ok) score += c.weight;
    else if (c.required) missingRequired.push(c.label);
    else missingRecommended.push(c.label);
  }

  return { score, missingRequired, missingRecommended };
}
