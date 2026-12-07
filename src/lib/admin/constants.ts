export const ADMIN_VERIFICATION_DECISIONS = [
  "approved",
  "rejected",
  "changes_requested",
  "suspended",
] as const;

export type AdminVerificationDecision =
  (typeof ADMIN_VERIFICATION_DECISIONS)[number];

export const ALL_VERIFICATION_DECISIONS = [
  "pending",
  ...ADMIN_VERIFICATION_DECISIONS,
] as const;

export type VerificationDecision =
  (typeof ALL_VERIFICATION_DECISIONS)[number];

export const VERIFICATION_CHECKLIST_KEYS = [
  "property_identity",
  "owner_identity",
  "address",
  "photos",
  "safety_review",
] as const;

export type VerificationChecklistKey =
  (typeof VERIFICATION_CHECKLIST_KEYS)[number];

export const VERIFICATION_CHECKLIST_STATES = [
  "pending",
  "passed",
  "failed",
] as const;

export type VerificationChecklistState =
  (typeof VERIFICATION_CHECKLIST_STATES)[number];

export type VerificationChecklistMap = Record<
  VerificationChecklistKey,
  VerificationChecklistState
>;

export const PROPERTY_LIFECYCLE_STATUSES = [
  "draft",
  "pending",
  "approved",
  "rejected",
  "suspended",
] as const;

export type PropertyLifecycleStatus =
  (typeof PROPERTY_LIFECYCLE_STATUSES)[number];

export const USER_ACCOUNT_ROLES = ["seeker", "owner", "admin"] as const;

export type UserAccountRole = (typeof USER_ACCOUNT_ROLES)[number];

export const REPORT_STATUSES = [
  "open",
  "under_review",
  "resolved",
  "dismissed",
] as const;

export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const REPORT_MODERATION_TARGET_STATUSES = [
  "under_review",
  "resolved",
  "dismissed",
] as const;

export type ReportModerationTargetStatus =
  (typeof REPORT_MODERATION_TARGET_STATUSES)[number];

export const REPORT_REASONS = [
  "fake_listing",
  "wrong_pricing",
  "already_occupied",
  "inappropriate_content",
  "safety_concern",
  "other",
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number];

export const ADMIN_AMENITY_CATEGORIES = [
  "room",
  "food",
  "study",
  "safety",
  "utility",
  "general",
] as const;

export type AdminAmenityCategory = (typeof ADMIN_AMENITY_CATEGORIES)[number];

export const DEFAULT_ADMIN_PAGE_SIZE = 20;
export const MAX_ADMIN_PAGE_SIZE = 50;
export const ADMIN_SIGNED_MEDIA_TTL_SECONDS = 300;
export const MAX_REVIEW_NOTES_LENGTH = 2000;

export const AUTH_PERMANENT_BAN_DURATION = "876000h";

/**
 * Moderation notification types planned for a later notifications phase.
 * Notifications remain deferred in Phase 3.8B (no INSERT grants or triggers added).
 */
export const DEFERRED_MODERATION_NOTIFICATION_EVENTS = [
  "listing_approved",
  "listing_rejected",
  "listing_suspended",
  "report_update",
] as const;

export type AdminErrorCode =
  | "AUTH_REQUIRED"
  | "FORBIDDEN"
  | "INVALID_INPUT"
  | "NOT_FOUND"
  | "STALE_SUBMISSION"
  | "INVALID_TRANSITION"
  | "PREREQUISITE_FAILED"
  | "SELF_MODIFICATION_FORBIDDEN"
  | "LAST_ADMIN_PROTECTED"
  | "PARTIAL_FAILURE"
  | "CONFLICT"
  | "SERVER_ERROR";

export interface AdminActionError {
  code: AdminErrorCode;
  message: string;
  fieldErrors?: Record<string, string>;
  partialData?: Record<string, unknown>;
}

export type AdminActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: AdminActionError };
