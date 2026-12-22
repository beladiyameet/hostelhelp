import { UUID_PATTERN } from "@/lib/discovery/constants";
import {
  ADMIN_AMENITY_CATEGORIES,
  ADMIN_VERIFICATION_DECISIONS,
  DEFAULT_ADMIN_PAGE_SIZE,
  MAX_ADMIN_PAGE_SIZE,
  MAX_REVIEW_NOTES_LENGTH,
  PROPERTY_LIFECYCLE_STATUSES,
  REPORT_MODERATION_TARGET_STATUSES,
  REPORT_STATUSES,
  USER_ACCOUNT_ROLES,
  VERIFICATION_CHECKLIST_KEYS,
  VERIFICATION_CHECKLIST_STATES,
  type AdminAmenityCategory,
  type AdminErrorCode,
  type AdminVerificationDecision,
  type PropertyLifecycleStatus,
  type ReportModerationTargetStatus,
  type ReportStatus,
  type UserAccountRole,
  type VerificationChecklistKey,
  type VerificationChecklistState,
} from "@/lib/admin/constants";

export interface ReviewVerificationInput {
  verificationId: string;
  propertyId: string;
  decision: AdminVerificationDecision | string;
  reviewNotes?: string | null;
  checklist?: Partial<Record<VerificationChecklistKey, string>> | null;
}

export interface ValidatedReviewVerificationInput {
  verificationId: string;
  propertyId: string;
  decision: AdminVerificationDecision;
  reviewNotes: string | null;
  checklist: Record<VerificationChecklistKey, VerificationChecklistState>;
}

export interface CityMutationInput {
  id?: string | null;
  name: string;
  slug: string;
  state: string;
  tagline?: string | null;
  isLaunchCity?: boolean;
  isActive?: boolean;
  displayOrder?: number | string;
}

export interface CollegeMutationInput {
  id?: string | null;
  cityId: string;
  name: string;
  shortName?: string | null;
  slug: string;
  locality: string;
  latitude?: number | string | null;
  longitude?: number | string | null;
  verifyLocation?: boolean;
  isActive?: boolean;
}

export interface AmenityMutationInput {
  id?: string | null;
  name: string;
  slug: string;
  category: AdminAmenityCategory | string;
  iconName?: string | null;
  isActive?: boolean;
}

export interface ValidationFailure {
  valid: false;
  message: string;
  fieldErrors: Record<string, string>;
}

export type ValidationResult<T> = { valid: true; data: T } | ValidationFailure;

export function isValidUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value.trim());
}

export function resolveSelectedVerificationId(
  recordIds: readonly string[],
  requested?: string
): string | null {
  if (!requested) return recordIds[0] ?? null;
  if (!isValidUuid(requested)) return null;
  const normalized = requested.trim();
  return recordIds.includes(normalized) ? normalized : null;
}

export function normalizePagination(options?: {
  page?: number;
  pageSize?: number;
}): { page: number; pageSize: number; from: number; to: number } {
  const rawPage = options?.page ?? 1;
  const rawSize = options?.pageSize ?? DEFAULT_ADMIN_PAGE_SIZE;

  const page =
    Number.isFinite(rawPage) && rawPage >= 1 ? Math.trunc(rawPage) : 1;
  const pageSize =
    Number.isFinite(rawSize) && rawSize >= 1
      ? Math.min(Math.trunc(rawSize), MAX_ADMIN_PAGE_SIZE)
      : DEFAULT_ADMIN_PAGE_SIZE;

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  return { page, pageSize, from, to };
}

const SAFE_STORAGE_FILE_REGEX = /^[A-Za-z0-9][A-Za-z0-9._-]{0,199}$/;

/**
 * Validates that a Storage object path stays strictly scoped to `{ownerId}/{propertyId}/{filename}`
 * without path traversal, query parameters, or cross-property references.
 */
export function isScopedPropertyStoragePath(
  storagePath: unknown,
  expectedOwnerId: string,
  expectedPropertyId: string
): storagePath is string {
  if (typeof storagePath !== "string") return false;
  const trimmed = storagePath.trim();
  if (
    !trimmed ||
    trimmed.startsWith("/") ||
    trimmed.includes("\\") ||
    trimmed.includes("..") ||
    trimmed.includes("?") ||
    trimmed.includes("#")
  ) {
    return false;
  }

  const segments = trimmed.split("/");
  if (segments.length !== 3) return false;
  const [ownerSeg, propSeg, fileSeg] = segments;

  if (!isValidUuid(expectedOwnerId) || !isValidUuid(expectedPropertyId)) {
    return false;
  }
  if (
    ownerSeg.toLowerCase() !== expectedOwnerId.trim().toLowerCase() ||
    propSeg.toLowerCase() !== expectedPropertyId.trim().toLowerCase()
  ) {
    return false;
  }

  return SAFE_STORAGE_FILE_REGEX.test(fileSeg);
}

export function sanitizeAdminSearchTerm(value: string | null | undefined): string {
  if (!value) return "";
  return value
    .replaceAll("\\", "")
    .replaceAll("%", "")
    .replaceAll("_", "")
    .replaceAll(",", " ")
    .replaceAll("(", " ")
    .replaceAll(")", " ")
    .replaceAll("*", "")
    .trim()
    .slice(0, 80);
}

export function isPropertyLifecycleStatus(
  value: unknown
): value is PropertyLifecycleStatus {
  return (
    typeof value === "string" &&
    (PROPERTY_LIFECYCLE_STATUSES as readonly string[]).includes(value)
  );
}

export function isUserAccountRole(value: unknown): value is UserAccountRole {
  return (
    typeof value === "string" &&
    (USER_ACCOUNT_ROLES as readonly string[]).includes(value)
  );
}

export function isReportStatus(value: unknown): value is ReportStatus {
  return (
    typeof value === "string" &&
    (REPORT_STATUSES as readonly string[]).includes(value)
  );
}

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function validateReviewVerificationInput(
  raw: ReviewVerificationInput | unknown
): ValidationResult<ValidatedReviewVerificationInput> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {
      valid: false,
      message: "Invalid verification review payload.",
      fieldErrors: { form: "Invalid verification review payload." },
    };
  }

  const input = raw as Record<string, unknown>;
  const fieldErrors: Record<string, string> = {};

  const verificationId =
    typeof input.verificationId === "string" ? input.verificationId.trim() : "";
  if (!isValidUuid(verificationId)) {
    fieldErrors.verificationId = "A valid verification record ID is required.";
  }

  const propertyId =
    typeof input.propertyId === "string" ? input.propertyId.trim() : "";
  if (!isValidUuid(propertyId)) {
    fieldErrors.propertyId = "A valid property ID is required.";
  }

  const decision =
    typeof input.decision === "string" ? input.decision.trim() : "";
  if (!(ADMIN_VERIFICATION_DECISIONS as readonly string[]).includes(decision)) {
    fieldErrors.decision = "Select a valid verification review decision.";
  }

  const reviewNotesRaw =
    typeof input.reviewNotes === "string" ? input.reviewNotes.trim() : "";
  const reviewNotes = reviewNotesRaw.length > 0 ? reviewNotesRaw : null;

  if (reviewNotes && reviewNotes.length > MAX_REVIEW_NOTES_LENGTH) {
    fieldErrors.reviewNotes = `Review notes cannot exceed ${MAX_REVIEW_NOTES_LENGTH} characters.`;
  } else if (
    (decision === "rejected" ||
      decision === "changes_requested" ||
      decision === "suspended") &&
    (!reviewNotes || reviewNotes.length < 5)
  ) {
    fieldErrors.reviewNotes =
      "Provide clear moderation notes (at least 5 characters) when rejecting, requesting changes, or suspending.";
  }

  let validatedChecklist: Record<
    VerificationChecklistKey,
    VerificationChecklistState
  > | null = null;
  if (
    input.checklist === undefined ||
    input.checklist === null ||
    typeof input.checklist !== "object" ||
    Array.isArray(input.checklist)
  ) {
    fieldErrors.checklist =
      "Complete the five-item verification checklist before submitting a decision.";
  } else {
    const rawEntries = Object.entries(
      input.checklist as Record<string, unknown>
    );
    const candidate = {} as Record<
      VerificationChecklistKey,
      VerificationChecklistState
    >;

    for (const [k, v] of rawEntries) {
      if (!(VERIFICATION_CHECKLIST_KEYS as readonly string[]).includes(k)) {
        fieldErrors.checklist = `Invalid checklist key "${k}".`;
        break;
      }
      if (
        typeof v !== "string" ||
        !(VERIFICATION_CHECKLIST_STATES as readonly string[]).includes(v)
      ) {
        fieldErrors.checklist = `Invalid checklist status for "${k}".`;
        break;
      }
      candidate[k as VerificationChecklistKey] =
        v as VerificationChecklistState;
    }

    if (!fieldErrors.checklist) {
      const missingKeys = VERIFICATION_CHECKLIST_KEYS.filter(
        (key) => !(key in candidate)
      );
      const pendingKeys = VERIFICATION_CHECKLIST_KEYS.filter(
        (key) => candidate[key] === "pending"
      );
      const failedKeys = VERIFICATION_CHECKLIST_KEYS.filter(
        (key) => candidate[key] === "failed"
      );

      if (missingKeys.length > 0) {
        fieldErrors.checklist =
          "All five verification checklist items must be included.";
      } else if (pendingKeys.length > 0) {
        fieldErrors.checklist =
          "Mark every checklist item as Passed or Failed before submitting a decision.";
      } else if (decision === "approved" && failedKeys.length > 0) {
        fieldErrors.checklist =
          "All five checklist items must be Passed before approving a listing.";
      } else {
        validatedChecklist = candidate;
      }
    }
  }

  if (Object.keys(fieldErrors).length > 0 || !validatedChecklist) {
    return {
      valid: false,
      message: Object.values(fieldErrors)[0] ?? "Invalid review submission.",
      fieldErrors,
    };
  }

  return {
    valid: true,
    data: {
      verificationId,
      propertyId,
      decision: decision as AdminVerificationDecision,
      reviewNotes,
      checklist: validatedChecklist,
    },
  };
}

export function validateReportUpdateInput(raw: {
  reportId: string;
  status: string;
  resolutionNotes?: string | null;
}): ValidationResult<{
  reportId: string;
  status: ReportModerationTargetStatus;
  resolutionNotes: string | null;
}> {
  const fieldErrors: Record<string, string> = {};
  const reportId =
    typeof raw?.reportId === "string" ? raw.reportId.trim() : "";
  if (!isValidUuid(reportId)) {
    fieldErrors.reportId = "A valid report ID is required.";
  }

  const status = typeof raw?.status === "string" ? raw.status.trim() : "";
  if (!(REPORT_MODERATION_TARGET_STATUSES as readonly string[]).includes(status)) {
    fieldErrors.status =
      "Report status must transition to under_review, resolved, or dismissed.";
  }

  const notes =
    typeof raw?.resolutionNotes === "string"
      ? raw.resolutionNotes.trim()
      : "";
  if (status === "resolved" || status === "dismissed") {
    if (notes.length < 5) {
      fieldErrors.resolutionNotes =
        "Moderation notes are required (at least 5 characters) when resolving or dismissing a report.";
    }
  }
  if (notes.length > MAX_REVIEW_NOTES_LENGTH) {
    fieldErrors.resolutionNotes = `Resolution notes cannot exceed ${MAX_REVIEW_NOTES_LENGTH} characters.`;
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      valid: false,
      message: Object.values(fieldErrors)[0] ?? "Invalid report update.",
      fieldErrors,
    };
  }

  return {
    valid: true,
    data: {
      reportId,
      status: status as ReportModerationTargetStatus,
      resolutionNotes: notes.length > 0 ? notes : null,
    },
  };
}

export function validateCityMutationInput(raw: CityMutationInput): ValidationResult<{
  id: string | null;
  name: string;
  slug: string;
  state: string;
  tagline: string | null;
  isLaunchCity: boolean;
  isActive: boolean;
  displayOrder: number;
}> {
  const fieldErrors: Record<string, string> = {};

  const id =
    typeof raw.id === "string" && raw.id.trim() !== "" ? raw.id.trim() : null;
  if (id !== null && !isValidUuid(id)) {
    fieldErrors.id = "Invalid city ID.";
  }

  const name = typeof raw.name === "string" ? raw.name.trim() : "";
  if (name.length < 2 || name.length > 80) {
    fieldErrors.name = "City name must be between 2 and 80 characters.";
  }

  const slug =
    typeof raw.slug === "string" ? raw.slug.trim().toLowerCase() : "";
  if (!SLUG_REGEX.test(slug) || slug.length < 2 || slug.length > 80) {
    fieldErrors.slug = "Slug must contain lowercase letters, numbers, and hyphens only.";
  }

  const state = typeof raw.state === "string" ? raw.state.trim() : "";
  if (state.length < 2 || state.length > 80) {
    fieldErrors.state = "State must be between 2 and 80 characters.";
  }

  const taglineRaw =
    typeof raw.tagline === "string" ? raw.tagline.trim() : "";
  const tagline = taglineRaw.length > 0 ? taglineRaw : null;

  const displayOrder =
    raw.displayOrder !== undefined && raw.displayOrder !== ""
      ? Number(raw.displayOrder)
      : 0;
  if (!Number.isInteger(displayOrder) || displayOrder < 0) {
    fieldErrors.displayOrder = "Display order must be a non-negative integer.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      valid: false,
      message: Object.values(fieldErrors)[0] ?? "Invalid city details.",
      fieldErrors,
    };
  }

  return {
    valid: true,
    data: {
      id,
      name,
      slug,
      state,
      tagline,
      isLaunchCity: Boolean(raw.isLaunchCity),
      isActive: raw.isActive ?? true,
      displayOrder,
    },
  };
}

export function validateCollegeMutationInput(
  raw: CollegeMutationInput
): ValidationResult<{
  id: string | null;
  cityId: string;
  name: string;
  shortName: string | null;
  slug: string;
  locality: string;
  latitude: number | null;
  longitude: number | null;
  isActive: boolean;
}> {
  const fieldErrors: Record<string, string> = {};

  const id =
    typeof raw.id === "string" && raw.id.trim() !== "" ? raw.id.trim() : null;
  if (id !== null && !isValidUuid(id)) {
    fieldErrors.id = "Invalid college ID.";
  }

  const cityId = typeof raw.cityId === "string" ? raw.cityId.trim() : "";
  if (!isValidUuid(cityId)) {
    fieldErrors.cityId = "A valid city ID is required.";
  }

  const name = typeof raw.name === "string" ? raw.name.trim() : "";
  if (name.length < 2 || name.length > 140) {
    fieldErrors.name = "College name must be between 2 and 140 characters.";
  }

  const shortNameRaw =
    typeof raw.shortName === "string" ? raw.shortName.trim() : "";
  const shortName = shortNameRaw.length > 0 ? shortNameRaw : null;

  const slug =
    typeof raw.slug === "string" ? raw.slug.trim().toLowerCase() : "";
  if (!SLUG_REGEX.test(slug) || slug.length < 2 || slug.length > 120) {
    fieldErrors.slug = "Slug must contain lowercase letters, numbers, and hyphens only.";
  }

  const locality = typeof raw.locality === "string" ? raw.locality.trim() : "";
  if (locality.length < 2 || locality.length > 120) {
    fieldErrors.locality = "Locality must be between 2 and 120 characters.";
  }

  const hasLat =
    raw.latitude !== undefined &&
    raw.latitude !== null &&
    String(raw.latitude).trim() !== "";
  const hasLng =
    raw.longitude !== undefined &&
    raw.longitude !== null &&
    String(raw.longitude).trim() !== "";

  let latitude: number | null = null;
  let longitude: number | null = null;
  if (hasLat !== hasLng) {
    fieldErrors.latitude = "Provide both latitude and longitude together.";
  } else if (hasLat && hasLng) {
    latitude = Number(raw.latitude);
    longitude = Number(raw.longitude);
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
      fieldErrors.latitude = "Latitude must be between -90 and 90.";
    }
    if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      fieldErrors.longitude = "Longitude must be between -180 and 180.";
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      valid: false,
      message: Object.values(fieldErrors)[0] ?? "Invalid college details.",
      fieldErrors,
    };
  }

  return {
    valid: true,
    data: {
      id,
      cityId,
      name,
      shortName,
      slug,
      locality,
      latitude,
      longitude,
      isActive: raw.isActive ?? true,
    },
  };
}

export function validateAmenityMutationInput(
  raw: AmenityMutationInput
): ValidationResult<{
  id: string | null;
  name: string;
  slug: string;
  category: AdminAmenityCategory;
  iconName: string | null;
  isActive: boolean;
}> {
  const fieldErrors: Record<string, string> = {};

  const id =
    typeof raw.id === "string" && raw.id.trim() !== "" ? raw.id.trim() : null;
  if (id !== null && !isValidUuid(id)) {
    fieldErrors.id = "Invalid amenity ID.";
  }

  const name = typeof raw.name === "string" ? raw.name.trim() : "";
  if (name.length < 2 || name.length > 80) {
    fieldErrors.name = "Amenity name must be between 2 and 80 characters.";
  }

  const slug =
    typeof raw.slug === "string" ? raw.slug.trim().toLowerCase() : "";
  if (!SLUG_REGEX.test(slug) || slug.length < 2 || slug.length > 80) {
    fieldErrors.slug = "Slug must contain lowercase letters, numbers, and hyphens only.";
  }

  const category =
    typeof raw.category === "string" ? raw.category.trim() : "";
  if (!(ADMIN_AMENITY_CATEGORIES as readonly string[]).includes(category)) {
    fieldErrors.category = "Select a valid amenity category.";
  }

  const iconNameRaw =
    typeof raw.iconName === "string" ? raw.iconName.trim() : "";
  const iconName = iconNameRaw.length > 0 ? iconNameRaw : null;

  if (Object.keys(fieldErrors).length > 0) {
    return {
      valid: false,
      message: Object.values(fieldErrors)[0] ?? "Invalid amenity details.",
      fieldErrors,
    };
  }

  return {
    valid: true,
    data: {
      id,
      name,
      slug,
      category: category as AdminAmenityCategory,
      iconName,
      isActive: raw.isActive ?? true,
    },
  };
}

interface DbErrorLike {
  code?: string | null;
  message?: string | null;
}

export function mapAdminDbError(error: DbErrorLike | null | undefined): {
  code: AdminErrorCode;
  message: string;
} {
  const sqlCode = error?.code ?? "";
  const msg = (error?.message ?? "").toLowerCase();

  if (msg.includes("active administrator authorization is required")) {
    return {
      code: "FORBIDDEN",
      message: "Active administrator privileges are required.",
    };
  }

  if (msg.includes("cannot suspend or change the active status of their own account")) {
    return {
      code: "SELF_MODIFICATION_FORBIDDEN",
      message: "You cannot suspend or deactivate your own administrator account.",
    };
  }

  if (msg.includes("last active administrator")) {
    return {
      code: "LAST_ADMIN_PROTECTED",
      message: "Cannot suspend the last active administrator account.",
    };
  }

  if (msg.includes("before subsequent property updates") || msg.includes("stale")) {
    return {
      code: "STALE_SUBMISSION",
      message:
        "This submission is stale because the property was updated afterwards. Request changes so the owner submits a fresh review.",
    };
  }

  if (
    msg.includes("at least one property image") ||
    msg.includes("at least one active (non-archived) room option") ||
    msg.includes("archived properties cannot be approved")
  ) {
    return {
      code: "PREREQUISITE_FAILED",
      message:
        "Property cannot be approved unless it is unarchived and has at least 1 photo and 1 active room option.",
    };
  }

  if (
    msg.includes("invalid verification decision transition") ||
    msg.includes("cannot revert to pending") ||
    msg.includes("rejected verification records cannot transition") ||
    msg.includes("already has decision") ||
    msg.includes("cannot revert to open status")
  ) {
    return {
      code: "INVALID_TRANSITION",
      message: "That status or decision transition is not permitted for the current record.",
    };
  }

  if (sqlCode === "P0002" || msg.includes("not found")) {
    return {
      code: "NOT_FOUND",
      message: "The requested record was not found.",
    };
  }

  if (sqlCode === "23505") {
    return {
      code: "CONFLICT",
      message: "A record with that unique name or slug already exists.",
    };
  }

  if (sqlCode === "22023" || sqlCode === "23514" || sqlCode === "23503") {
    return {
      code: "INVALID_INPUT",
      message: "One or more submitted fields failed database validation.",
    };
  }

  if (sqlCode === "42501") {
    return {
      code: "FORBIDDEN",
      message: "You do not have permission to perform this administrative operation.",
    };
  }

  return {
    code: "SERVER_ERROR",
    message: "An unexpected database error occurred while processing the admin operation.",
  };
}
