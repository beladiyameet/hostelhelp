export const LISTING_REPORT_REASONS = [
  "fake_listing",
  "wrong_pricing",
  "already_occupied",
  "inappropriate_content",
  "safety_concern",
  "other",
] as const;

export type ListingReportReason = (typeof LISTING_REPORT_REASONS)[number];

export const REPORT_REASON_OPTIONS: readonly {
  value: ListingReportReason;
  label: string;
  description: string;
}[] = [
  {
    value: "fake_listing",
    label: "Fake or Misleading Listing",
    description: "Listing photos, location, or host details appear fake or fraudulent.",
  },
  {
    value: "wrong_pricing",
    label: "Incorrect Rent or Deposit",
    description: "Quoted monthly rent or security deposit differs from reality.",
  },
  {
    value: "already_occupied",
    label: "No Beds Actually Available",
    description: "Property shows open beds but is completely full.",
  },
  {
    value: "inappropriate_content",
    label: "Inappropriate Content",
    description: "Listing text or photographs contain offensive or spam content.",
  },
  {
    value: "safety_concern",
    label: "Safety or Hygiene Concern",
    description: "Serious resident safety, security, or habitability concern.",
  },
  {
    value: "other",
    label: "Other Issue",
    description: "Any other policy violation or listing accuracy issue.",
  },
] as const;

export const REPORT_DETAILS_MIN_LENGTH = 10;
export const REPORT_DETAILS_MAX_LENGTH = 2000;

export const LISTING_REPORT_RATE_LIMIT_MAX = 5;
export const LISTING_REPORT_RATE_LIMIT_WINDOW_MINUTES = 60;

export type ReportSubmissionErrorCode =
  | "AUTH_REQUIRED"
  | "FORBIDDEN"
  | "INVALID_INPUT"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "SERVER_ERROR";

export interface ReportSubmissionError {
  code: ReportSubmissionErrorCode;
  message: string;
  fieldErrors?: Record<string, string>;
}

export type ReportSubmissionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: ReportSubmissionError };

export interface SubmitListingReportResult {
  reportId: string;
  propertyId: string;
  reason: ListingReportReason;
  status: "open";
  createdAt: string;
}

export interface ActivePropertyReportSummary {
  id: string;
  propertyId: string;
  reason: ListingReportReason;
  status: "open" | "under_review";
  createdAt: string;
}
