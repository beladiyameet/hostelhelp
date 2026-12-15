import {
  LISTING_REPORT_REASONS,
  REPORT_DETAILS_MAX_LENGTH,
  REPORT_DETAILS_MIN_LENGTH,
  type ListingReportReason,
  type ReportSubmissionErrorCode,
} from "./constants";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface SubmitListingReportInput {
  propertyId: string;
  reason: string;
  details: string;
}

export interface ValidatedSubmitReportInput {
  propertyId: string;
  reason: ListingReportReason;
  details: string;
}

export type ReportValidationResult<T> =
  | { valid: true; data: T }
  | { valid: false; message: string; fieldErrors: Record<string, string> };

export function isValidReportUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_REGEX.test(value.trim());
}

export function isValidListingReportReason(
  value: unknown
): value is ListingReportReason {
  return (
    typeof value === "string" &&
    (LISTING_REPORT_REASONS as readonly string[]).includes(value)
  );
}

export function validateSubmitReportInput(
  raw: SubmitListingReportInput | unknown
): ReportValidationResult<ValidatedSubmitReportInput> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {
      valid: false,
      message: "Invalid report payload.",
      fieldErrors: { form: "Invalid report payload." },
    };
  }

  const input = raw as Record<string, unknown>;
  const fieldErrors: Record<string, string> = {};

  const propertyId =
    typeof input.propertyId === "string" ? input.propertyId.trim() : "";
  if (!isValidReportUuid(propertyId)) {
    fieldErrors.propertyId = "A valid listing ID is required.";
  }

  const reason = typeof input.reason === "string" ? input.reason.trim() : "";
  if (!isValidListingReportReason(reason)) {
    fieldErrors.reason = "Select a valid report category.";
  }

  const details = typeof input.details === "string" ? input.details.trim() : "";
  if (details.length < REPORT_DETAILS_MIN_LENGTH) {
    fieldErrors.details = `Please provide at least ${REPORT_DETAILS_MIN_LENGTH} characters describing the issue.`;
  } else if (details.length > REPORT_DETAILS_MAX_LENGTH) {
    fieldErrors.details = `Report description cannot exceed ${REPORT_DETAILS_MAX_LENGTH} characters.`;
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      valid: false,
      message:
        Object.values(fieldErrors)[0] ?? "Please review the report form.",
      fieldErrors,
    };
  }

  return {
    valid: true,
    data: {
      propertyId,
      reason: reason as ListingReportReason,
      details,
    },
  };
}

export function mapReportSubmissionDbError(error: {
  code?: string | null;
  message?: string | null;
} | null | undefined): {
  code: ReportSubmissionErrorCode;
  message: string;
} {
  const sqlCode = error?.code ?? "";
  const rawMessage = error?.message ?? "";
  const msg = rawMessage.toLowerCase();

  if (
    sqlCode === "P0429" ||
    msg.includes("limit of 5 new listing reports per hour") ||
    msg.includes("listing_report_rate_limit")
  ) {
    const waitMinutesMatch = rawMessage.match(
      /try again in (about \d+ minutes?)/i
    );
    return {
      code: "RATE_LIMITED",
      message: waitMinutesMatch
        ? `You have reached the limit of 5 new listing reports per hour. Please try again in ${waitMinutesMatch[1]}.`
        : "You have reached the limit of 5 new listing reports per hour. Please wait a few minutes and try again.",
    };
  }

  if (sqlCode === "23505" || msg.includes("uq_reports_open_user_property")) {
    return {
      code: "CONFLICT",
      message:
        "You already have an active report under review for this listing.",
    };
  }

  if (
    sqlCode === "42501" ||
    msg.includes("active, non-retired seeker or owner account required") ||
    msg.includes("row-level security")
  ) {
    return {
      code: "FORBIDDEN",
      message:
        "Your account is not permitted to submit a report for this listing.",
    };
  }

  if (sqlCode === "23503") {
    return {
      code: "NOT_FOUND",
      message: "This property listing could not be found.",
    };
  }

  if (sqlCode === "23514" || sqlCode === "22023") {
    return {
      code: "INVALID_INPUT",
      message: "Submitted report details did not pass validation.",
    };
  }

  return {
    code: "SERVER_ERROR",
    message: "Unable to submit your report right now. Please try again.",
  };
}
