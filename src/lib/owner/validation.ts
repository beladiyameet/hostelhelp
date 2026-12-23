export type DbPropertyType = "hostel" | "pg" | "private_room" | "shared_room";
export type DbGenderPolicy = "boys" | "girls" | "co_ed";
export type DbPropertyStatus =
  | "draft"
  | "pending"
  | "approved"
  | "rejected"
  | "suspended";
export type DbRoomType =
  | "single"
  | "twin_sharing"
  | "triple_sharing"
  | "quad_sharing"
  | "dormitory"
  | "private_studio";
export type DbVerificationDecision =
  | "pending"
  | "approved"
  | "rejected"
  | "changes_requested"
  | "suspended";
export type DbAmenityCategory =
  | "room"
  | "food"
  | "study"
  | "safety"
  | "utility"
  | "general";

export const PROPERTY_TYPE_OPTIONS: readonly {
  value: DbPropertyType;
  label: string;
}[] = [
  { value: "hostel", label: "Hostel" },
  { value: "pg", label: "PG Accommodation" },
  { value: "private_room", label: "Private Room" },
  { value: "shared_room", label: "Shared Room" },
] as const;

export const GENDER_POLICY_OPTIONS: readonly {
  value: DbGenderPolicy;
  label: string;
}[] = [
  { value: "boys", label: "Boys" },
  { value: "girls", label: "Girls" },
  { value: "co_ed", label: "Co-ed" },
] as const;

export const ROOM_TYPE_OPTIONS: readonly {
  value: DbRoomType;
  label: string;
  defaultCapacity: number;
}[] = [
  { value: "single", label: "Single Occupancy", defaultCapacity: 1 },
  { value: "twin_sharing", label: "Twin Sharing (2-Bed)", defaultCapacity: 2 },
  {
    value: "triple_sharing",
    label: "Triple Sharing (3-Bed)",
    defaultCapacity: 3,
  },
  { value: "quad_sharing", label: "Quad Sharing (4-Bed)", defaultCapacity: 4 },
  { value: "dormitory", label: "Dormitory", defaultCapacity: 6 },
  { value: "private_studio", label: "Private Studio", defaultCapacity: 1 },
] as const;

export const PROPERTY_STATUS_META: Record<
  DbPropertyStatus,
  { label: string; toneClass: string; description: string }
> = {
  draft: {
    label: "Draft",
    toneClass: "border-slate-200 bg-slate-100 text-slate-800",
    description:
      "Incomplete or unpublished listing. Complete all steps and submit for admin verification.",
  },
  pending: {
    label: "Pending Verification",
    toneClass: "border-amber-200 bg-amber-50 text-amber-900",
    description:
      "Submitted for admin review. Listing details, material room specs, amenities, and images are frozen until reviewed.",
  },
  approved: {
    label: "Approved",
    toneClass: "border-emerald-200 bg-emerald-50 text-emerald-900",
    description:
      "Verified and eligible to appear publicly. Total and available bed inventory remain editable live; material edits require moving back to Draft.",
  },
  rejected: {
    label: "Rejected",
    toneClass: "border-red-200 bg-red-50 text-red-900",
    description:
      "Returned during moderation review. Address reviewer feedback, update details, and resubmit.",
  },
  suspended: {
    label: "Suspended",
    toneClass: "border-red-300 bg-red-100 text-red-950",
    description:
      "Temporarily suspended by moderation. Contact HostelHelp support; owner edits are locked.",
  },
};

export const AMENITY_CATEGORY_LABELS: Record<DbAmenityCategory, string> = {
  room: "Room Comfort",
  food: "Food & Water",
  study: "Study Environment",
  safety: "Safety & Security",
  utility: "Utilities & Services",
  general: "Common Spaces",
};

export const MAX_PROPERTY_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MiB (matches storage.buckets.property-images)
export const ALLOWED_PROPERTY_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const MAX_VERIFICATION_EVIDENCE_BYTES = 10 * 1024 * 1024; // 10 MiB (matches verification-evidence)
export const ALLOWED_VERIFICATION_EVIDENCE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "application/pdf",
] as const;

export function getPropertyTypeLabel(value: string): string {
  return (
    PROPERTY_TYPE_OPTIONS.find((item) => item.value === value)?.label ?? value
  );
}

export function getGenderPolicyLabel(value: string): string {
  return (
    GENDER_POLICY_OPTIONS.find((item) => item.value === value)?.label ?? value
  );
}

export function getRoomTypeLabel(value: string): string {
  return ROOM_TYPE_OPTIONS.find((item) => item.value === value)?.label ?? value;
}

export function slugifyTitle(title: string): string {
  const base = title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${base || "property"}-${suffix}`;
}

export function sanitizeStorageFileName(fileName: string): string {
  const dotIdx = fileName.lastIndexOf(".");
  const ext =
    dotIdx > -1
      ? fileName
          .slice(dotIdx)
          .toLowerCase()
          .replace(/[^.a-z0-9]/g, "")
      : "";
  const stem = (dotIdx > -1 ? fileName.slice(0, dotIdx) : fileName)
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  const unique = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  return `${unique}-${stem || "file"}${ext}`;
}

export function isValidUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value
  );
}

export function getSafeOwnerPropertiesReturn(
  raw: string | string[] | undefined
): string {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (
    !value ||
    !value.startsWith("/owner/properties") ||
    value.startsWith("//") ||
    value.includes("\\")
  ) {
    return "/owner/properties";
  }
  try {
    const url = new URL(value, "https://hostelhelp.local");
    if (
      url.origin !== "https://hostelhelp.local" ||
      url.pathname !== "/owner/properties"
    ) {
      return "/owner/properties";
    }
    return `${url.pathname}${url.search}`;
  } catch {
    return "/owner/properties";
  }
}

export type OwnerAvailabilityFilter = "all" | "available" | "low" | "full";

export function matchesOwnerAvailability(
  property: {
    inventoryKnown: boolean;
    status: DbPropertyStatus;
    is_available: boolean;
    archived_at: string | null;
    publicAvailableBeds: number;
  },
  filter: OwnerAvailabilityFilter
): boolean {
  if (filter === "all") return true;
  if (!property.inventoryKnown || property.status !== "approved" ||
    !property.is_available || property.archived_at !== null) return false;

  const beds = property.publicAvailableBeds;
  if (filter === "available") return beds > 0;
  if (filter === "low") return beds >= 1 && beds <= 2;
  return beds === 0;
}
