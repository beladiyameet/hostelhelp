import { UUID_PATTERN } from "@/lib/discovery/constants";
import {
  MAX_SUPPORT_MESSAGE_LENGTH,
  MAX_SUPPORT_SUBJECT_LENGTH,
  MIN_SUPPORT_MESSAGE_LENGTH,
  MIN_SUPPORT_SUBJECT_LENGTH,
  SUPPORT_CATEGORIES,
  SUPPORT_TICKET_STATUSES,
  type SupportCategory,
  type SupportErrorCode,
  type SupportTicketStatus,
} from "@/lib/support/constants";

export interface CreateSupportTicketInput {
  category: SupportCategory | string;
  subject: string;
  message: string;
}

export interface ValidatedCreateSupportTicketInput {
  category: SupportCategory;
  subject: string;
  message: string;
}

export interface ReplySupportTicketInput {
  ticketId: string;
  body: string;
}

export interface ValidatedReplySupportTicketInput {
  ticketId: string;
  body: string;
}

export interface UpdateSupportStatusInput {
  ticketId: string;
  status: SupportTicketStatus | string;
}

export interface ValidatedUpdateSupportStatusInput {
  ticketId: string;
  status: SupportTicketStatus;
}

export type SupportValidationOutcome<T> =
  | { valid: true; data: T }
  | { valid: false; message: string; fieldErrors: Record<string, string> };

export function isValidSupportUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value.trim());
}

export function isSupportCategory(value: unknown): value is SupportCategory {
  return (
    typeof value === "string" &&
    (SUPPORT_CATEGORIES as readonly string[]).includes(value)
  );
}

export function isSupportTicketStatus(
  value: unknown
): value is SupportTicketStatus {
  return (
    typeof value === "string" &&
    (SUPPORT_TICKET_STATUSES as readonly string[]).includes(value)
  );
}

function readField(
  source: Record<string, unknown> | FormData,
  key: string
): string {
  const value = source instanceof FormData ? source.get(key) : source[key];
  return typeof value === "string" ? value.trim() : "";
}

function normalizeRecord(
  raw: unknown
): Record<string, unknown> | FormData | null {
  if (raw instanceof FormData) return raw;
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  return null;
}

/**
 * Validates new Contact Us support ticket submissions from Seekers and Owners.
 */
export function validateCreateSupportTicketInput(
  raw: CreateSupportTicketInput | FormData | unknown
): SupportValidationOutcome<ValidatedCreateSupportTicketInput> {
  const source = normalizeRecord(raw);
  if (!source) {
    return {
      valid: false,
      message: "Invalid support request payload.",
      fieldErrors: { form: "Invalid support request payload." },
    };
  }

  const fieldErrors: Record<string, string> = {};

  const rawCategory = readField(source, "category");
  if (!isSupportCategory(rawCategory)) {
    fieldErrors.category = "Select a valid support category.";
  }

  const subject = readField(source, "subject");
  if (
    subject.length < MIN_SUPPORT_SUBJECT_LENGTH ||
    subject.length > MAX_SUPPORT_SUBJECT_LENGTH
  ) {
    fieldErrors.subject = `Subject must be between ${MIN_SUPPORT_SUBJECT_LENGTH} and ${MAX_SUPPORT_SUBJECT_LENGTH} characters.`;
  }

  const message = readField(source, "message");
  if (
    message.length < MIN_SUPPORT_MESSAGE_LENGTH ||
    message.length > MAX_SUPPORT_MESSAGE_LENGTH
  ) {
    fieldErrors.message = `Message must be between ${MIN_SUPPORT_MESSAGE_LENGTH} and ${MAX_SUPPORT_MESSAGE_LENGTH} characters.`;
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      valid: false,
      message:
        Object.values(fieldErrors)[0] ??
        "Please review the highlighted support fields.",
      fieldErrors,
    };
  }

  return {
    valid: true,
    data: {
      category: rawCategory as SupportCategory,
      subject,
      message,
    },
  };
}

/**
 * Validates a reply message inside an existing support conversation.
 */
export function validateSupportReplyInput(
  raw: ReplySupportTicketInput | FormData | unknown
): SupportValidationOutcome<ValidatedReplySupportTicketInput> {
  const source = normalizeRecord(raw);
  if (!source) {
    return {
      valid: false,
      message: "Invalid reply payload.",
      fieldErrors: { form: "Invalid reply payload." },
    };
  }

  const fieldErrors: Record<string, string> = {};
  const ticketId = readField(source, "ticketId");
  if (!isValidSupportUuid(ticketId)) {
    fieldErrors.ticketId = "Invalid support ticket identifier.";
  }

  const body = readField(source, "body");
  if (
    body.length < MIN_SUPPORT_MESSAGE_LENGTH ||
    body.length > MAX_SUPPORT_MESSAGE_LENGTH
  ) {
    fieldErrors.body = `Reply must be between ${MIN_SUPPORT_MESSAGE_LENGTH} and ${MAX_SUPPORT_MESSAGE_LENGTH} characters.`;
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      valid: false,
      message:
        Object.values(fieldErrors)[0] ?? "Please enter a valid support reply.",
      fieldErrors,
    };
  }

  return {
    valid: true,
    data: {
      ticketId: ticketId.toLowerCase(),
      body,
    },
  };
}

/**
 * Validates an Admin status update against open, in_progress, and resolved.
 */
export function validateUpdateSupportStatusInput(
  raw: UpdateSupportStatusInput | FormData | unknown
): SupportValidationOutcome<ValidatedUpdateSupportStatusInput> {
  const source = normalizeRecord(raw);
  if (!source) {
    return {
      valid: false,
      message: "Invalid status update payload.",
      fieldErrors: { form: "Invalid status update payload." },
    };
  }

  const fieldErrors: Record<string, string> = {};
  const ticketId = readField(source, "ticketId");
  if (!isValidSupportUuid(ticketId)) {
    fieldErrors.ticketId = "Invalid support ticket identifier.";
  }

  const rawStatus = readField(source, "status");
  if (!isSupportTicketStatus(rawStatus)) {
    fieldErrors.status = "Select a valid support status.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      valid: false,
      message:
        Object.values(fieldErrors)[0] ?? "Please provide a valid status update.",
      fieldErrors,
    };
  }

  return {
    valid: true,
    data: {
      ticketId: ticketId.toLowerCase(),
      status: rawStatus as SupportTicketStatus,
    },
  };
}

/**
 * Maps PostgreSQL/PostgREST errors from support operations into safe user errors.
 */
export function mapSupportDbError(error: {
  code?: string;
  message?: string;
}): { code: SupportErrorCode; message: string } {
  const dbCode = error.code ?? "";
  const lower = (error.message ?? "").toLowerCase();

  if (
    dbCode === "P0429" ||
    lower.includes("limit of 5 new support requests") ||
    lower.includes("limit of 15 support replies") ||
    lower.includes("support_ticket_rate_limit") ||
    lower.includes("support_reply_rate_limit")
  ) {
    const waitMatch = (error.message ?? "").match(
      /try again in (about \d+ minutes?)/i
    );
    if (
      lower.includes("15 support replies") ||
      lower.includes("support_reply_rate_limit")
    ) {
      return {
        code: "RATE_LIMITED",
        message: waitMatch
          ? `You have reached the limit of 15 support replies in 10 minutes. Please try again in ${waitMatch[1]}.`
          : "You have reached the limit of 15 support replies in 10 minutes. Please wait a few minutes and try again.",
      };
    }

    if (
      lower.includes("5 new support requests") ||
      lower.includes("support_ticket_rate_limit")
    ) {
      return {
        code: "RATE_LIMITED",
        message: waitMatch
          ? `You have reached the limit of 5 new support requests in 10 minutes. Please try again in ${waitMatch[1]}.`
          : "You have reached the limit of 5 new support requests in 10 minutes. Please wait a few minutes and try again.",
      };
    }

    return {
      code: "RATE_LIMITED",
      message:
        "You have made too many support requests in a short period. Please wait a few minutes and try again.",
    };
  }

  if (dbCode === "P0002" || lower.includes("not found")) {
    return {
      code: "TICKET_NOT_FOUND",
      message: "This support ticket could not be found.",
    };
  }

  if (dbCode === "42501") {
    return {
      code: "FORBIDDEN_ROLE",
      message:
        "Your account does not have permission to perform this support action.",
    };
  }

  if (dbCode === "22023" || dbCode === "23514") {
    return {
      code: "INVALID_INPUT",
      message: "Please check your support input and try again.",
    };
  }

  return {
    code: "SERVER_ERROR",
    message: "Unable to complete your support request right now. Please try again.",
  };
}
