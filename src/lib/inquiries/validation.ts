import { UUID_PATTERN } from "@/lib/discovery/constants";
import {
  ACTIVE_INQUIRY_STATUSES,
  INQUIRY_STATUSES,
  MAX_MESSAGE_BODY_LENGTH,
  MAX_OCCUPANT_COUNT,
  MIN_INITIAL_MESSAGE_LENGTH,
  MIN_MESSAGE_BODY_LENGTH,
  MIN_OCCUPANT_COUNT,
  OWNER_ALLOWED_TRANSITIONS,
  SEEKER_ALLOWED_TRANSITIONS,
  type ActiveInquiryStatus,
  type InquiryErrorCode,
  type InquiryStatus,
} from "@/lib/inquiries/constants";

export interface CreateInquiryInput {
  propertyId: string;
  roomOptionId?: string | null;
  occupantCount: number | string;
  preferredMoveInDate?: string | null;
  initialMessage: string;
}

export interface ValidatedCreateInquiryInput {
  propertyId: string;
  roomOptionId: string | null;
  occupantCount: number;
  preferredMoveInDate: string | null;
  initialMessage: string;
}

export interface SendMessageInput {
  conversationId: string;
  body: string;
}

export interface ValidatedSendMessageInput {
  conversationId: string;
  body: string;
}

export interface UpdateInquiryStatusInput {
  inquiryId: string;
  status: InquiryStatus | string;
}

export interface ValidatedUpdateInquiryStatusInput {
  inquiryId: string;
  status: InquiryStatus;
}

export interface ValidationFailure {
  valid: false;
  message: string;
  fieldErrors: Record<string, string>;
}

export type ValidationOutcome<T> =
  | { valid: true; data: T }
  | ValidationFailure;

export function isValidUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value.trim());
}

export function isInquiryStatus(value: unknown): value is InquiryStatus {
  return (
    typeof value === "string" &&
    (INQUIRY_STATUSES as readonly string[]).includes(value)
  );
}

export function isActiveInquiryStatus(
  value: unknown
): value is ActiveInquiryStatus {
  return (
    typeof value === "string" &&
    (ACTIVE_INQUIRY_STATUSES as readonly string[]).includes(value)
  );
}

export function isValidIsoCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [yearStr, monthStr, dayStr] = value.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day)
  ) {
    return false;
  }

  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

function readRawField(
  raw: Record<string, unknown> | FormData,
  camelKey: string,
  snakeKey?: string
): unknown {
  if (raw instanceof FormData) {
    const camelVal = raw.get(camelKey);
    if (camelVal !== null) return camelVal;
    return snakeKey ? raw.get(snakeKey) : null;
  }
  if (camelKey in raw) return raw[camelKey];
  if (snakeKey && snakeKey in raw) return raw[snakeKey];
  return undefined;
}

export function normalizeInputRecord(
  raw: unknown
): Record<string, unknown> | FormData | null {
  if (raw instanceof FormData) return raw;
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  return null;
}

export function validateCreateInquiryInput(
  raw: CreateInquiryInput | FormData | unknown
): ValidationOutcome<ValidatedCreateInquiryInput> {
  const source = normalizeInputRecord(raw);
  if (!source) {
    return {
      valid: false,
      message: "Invalid inquiry submission payload.",
      fieldErrors: { form: "Invalid inquiry submission payload." },
    };
  }

  const fieldErrors: Record<string, string> = {};

  const rawPropertyId = readRawField(source, "propertyId", "property_id");
  const propertyId =
    typeof rawPropertyId === "string" ? rawPropertyId.trim() : "";
  if (!isValidUuid(propertyId)) {
    fieldErrors.propertyId = "Select a valid property listing.";
  }

  const rawRoomOptionId = readRawField(
    source,
    "roomOptionId",
    "room_option_id"
  );
  let roomOptionId: string | null = null;
  if (
    rawRoomOptionId !== undefined &&
    rawRoomOptionId !== null &&
    String(rawRoomOptionId).trim() !== ""
  ) {
    const candidate = String(rawRoomOptionId).trim();
    if (!isValidUuid(candidate)) {
      fieldErrors.roomOptionId = "Select a valid room option.";
    } else {
      roomOptionId = candidate;
    }
  }

  const rawOccupantCount = readRawField(
    source,
    "occupantCount",
    "occupant_count"
  );
  const occupantNum =
    typeof rawOccupantCount === "number"
      ? rawOccupantCount
      : Number(String(rawOccupantCount ?? "").trim());
  if (
    !Number.isInteger(occupantNum) ||
    occupantNum < MIN_OCCUPANT_COUNT ||
    occupantNum > MAX_OCCUPANT_COUNT
  ) {
    fieldErrors.occupantCount = `Occupant count must be a whole number between ${MIN_OCCUPANT_COUNT} and ${MAX_OCCUPANT_COUNT}.`;
  }

  const rawMoveInDate = readRawField(
    source,
    "preferredMoveInDate",
    "preferred_move_in_date"
  );
  let preferredMoveInDate: string | null = null;
  if (
    rawMoveInDate !== undefined &&
    rawMoveInDate !== null &&
    String(rawMoveInDate).trim() !== ""
  ) {
    const candidateDate = String(rawMoveInDate).trim();
    if (!isValidIsoCalendarDate(candidateDate)) {
      fieldErrors.preferredMoveInDate =
        "Preferred move-in date must be a valid YYYY-MM-DD calendar date.";
    } else {
      preferredMoveInDate = candidateDate;
    }
  }

  const rawInitialMessage = readRawField(
    source,
    "initialMessage",
    "initial_message"
  );
  const initialMessage =
    typeof rawInitialMessage === "string" ? rawInitialMessage.trim() : "";
  if (initialMessage.length < MIN_INITIAL_MESSAGE_LENGTH) {
    fieldErrors.initialMessage = `Initial message must be at least ${MIN_INITIAL_MESSAGE_LENGTH} characters.`;
  }

  if (Object.keys(fieldErrors).length > 0) {
    const firstMessage =
      Object.values(fieldErrors)[0] ?? "Please review the highlighted fields.";
    return { valid: false, message: firstMessage, fieldErrors };
  }

  return {
    valid: true,
    data: {
      propertyId,
      roomOptionId,
      occupantCount: occupantNum,
      preferredMoveInDate,
      initialMessage,
    },
  };
}

export function validateSendMessageInput(
  raw: SendMessageInput | FormData | unknown
): ValidationOutcome<ValidatedSendMessageInput> {
  const source = normalizeInputRecord(raw);
  if (!source) {
    return {
      valid: false,
      message: "Invalid message payload.",
      fieldErrors: { form: "Invalid message payload." },
    };
  }

  const fieldErrors: Record<string, string> = {};

  const rawConversationId = readRawField(
    source,
    "conversationId",
    "conversation_id"
  );
  const conversationId =
    typeof rawConversationId === "string" ? rawConversationId.trim() : "";
  if (!isValidUuid(conversationId)) {
    fieldErrors.conversationId = "A valid conversation is required.";
  }

  const rawBody = readRawField(source, "body");
  const body = typeof rawBody === "string" ? rawBody.trim() : "";
  if (body.length < MIN_MESSAGE_BODY_LENGTH) {
    fieldErrors.body = "Message cannot be empty.";
  } else if (body.length > MAX_MESSAGE_BODY_LENGTH) {
    fieldErrors.body = `Message cannot exceed ${MAX_MESSAGE_BODY_LENGTH} characters.`;
  }

  if (Object.keys(fieldErrors).length > 0) {
    const firstMessage =
      Object.values(fieldErrors)[0] ?? "Please enter a valid message.";
    return { valid: false, message: firstMessage, fieldErrors };
  }

  return {
    valid: true,
    data: { conversationId, body },
  };
}

export function validateUpdateInquiryStatusInput(
  raw: UpdateInquiryStatusInput | FormData | unknown
): ValidationOutcome<ValidatedUpdateInquiryStatusInput> {
  const source = normalizeInputRecord(raw);
  if (!source) {
    return {
      valid: false,
      message: "Invalid status update payload.",
      fieldErrors: { form: "Invalid status update payload." },
    };
  }

  const fieldErrors: Record<string, string> = {};

  const rawInquiryId = readRawField(source, "inquiryId", "inquiry_id");
  const inquiryId =
    typeof rawInquiryId === "string" ? rawInquiryId.trim() : "";
  if (!isValidUuid(inquiryId)) {
    fieldErrors.inquiryId = "A valid inquiry ID is required.";
  }

  const rawStatus = readRawField(source, "status");
  const statusCandidate =
    typeof rawStatus === "string" ? rawStatus.trim() : "";
  if (!isInquiryStatus(statusCandidate)) {
    fieldErrors.status = "Select a valid inquiry status.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    const firstMessage =
      Object.values(fieldErrors)[0] ?? "Invalid inquiry status update.";
    return { valid: false, message: firstMessage, fieldErrors };
  }

  return {
    valid: true,
    data: {
      inquiryId,
      status: statusCandidate as InquiryStatus,
    },
  };
}

export function validateConversationIdInput(
  raw: { conversationId?: string } | FormData | string | unknown
): ValidationOutcome<{ conversationId: string }> {
  let candidate = "";
  if (typeof raw === "string") {
    candidate = raw.trim();
  } else {
    const source = normalizeInputRecord(raw);
    if (source) {
      const value = readRawField(source, "conversationId", "conversation_id");
      if (typeof value === "string") {
        candidate = value.trim();
      }
    }
  }

  if (!isValidUuid(candidate)) {
    return {
      valid: false,
      message: "A valid conversation ID is required.",
      fieldErrors: { conversationId: "A valid conversation ID is required." },
    };
  }

  return {
    valid: true,
    data: { conversationId: candidate },
  };
}

export function getAllowedStatusTransitionsForRole(
  role: "seeker" | "owner",
  currentStatus: InquiryStatus
): readonly InquiryStatus[] {
  return role === "owner"
    ? OWNER_ALLOWED_TRANSITIONS[currentStatus]
    : SEEKER_ALLOWED_TRANSITIONS[currentStatus];
}

export function canRoleTransitionInquiryStatus(
  role: "seeker" | "owner",
  currentStatus: InquiryStatus,
  nextStatus: InquiryStatus
): boolean {
  return getAllowedStatusTransitionsForRole(role, currentStatus).includes(
    nextStatus
  );
}

export function getSafeInquiryInboxReturn(
  raw: string | string[] | undefined
): string {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (
    !value ||
    !value.startsWith("/dashboard/inquiries") ||
    value.startsWith("//") ||
    value.includes("\\")
  ) {
    return "/dashboard/inquiries";
  }
  try {
    const url = new URL(value, "https://hostelhelp.local");
    if (
      url.origin !== "https://hostelhelp.local" ||
      url.pathname !== "/dashboard/inquiries"
    ) {
      return "/dashboard/inquiries";
    }
    return `${url.pathname}${url.search}`;
  } catch {
    return "/dashboard/inquiries";
  }
}

export function resolveEffectiveRoomOptionId(
  contextRoomOptionId: string | null | undefined,
  localRoomOptionId: string
): string {
  return contextRoomOptionId !== undefined &&
    contextRoomOptionId !== null
    ? contextRoomOptionId
    : localRoomOptionId;
}

interface PostgrestErrorLike {
  code?: string | null;
  message?: string | null;
}

export function mapInquiryDbError(
  error: PostgrestErrorLike | null | undefined
): { code: InquiryErrorCode; message: string } {
  const sqlCode = error?.code ?? "";
  const rawMessage = error?.message ?? "";
  const msg = rawMessage.toLowerCase();

  if (
    sqlCode === "P0429" ||
    msg.includes("limit of 20 messages per minute") ||
    msg.includes("limit of 10 new property inquiries per hour") ||
    msg.includes("conversation_message_rate_limit") ||
    msg.includes("inquiry_create_rate_limit")
  ) {
    if (
      msg.includes("20 messages per minute") ||
      msg.includes("conversation_message_rate_limit")
    ) {
      const waitSecondsMatch = rawMessage.match(
        /try again in (about \d+ seconds?)/i
      );
      return {
        code: "RATE_LIMITED",
        message: waitSecondsMatch
          ? `You have reached the limit of 20 messages per minute. Please try again in ${waitSecondsMatch[1]}.`
          : "You have reached the limit of 20 messages per minute. Please wait a moment and try again.",
      };
    }

    if (
      msg.includes("10 new property inquiries per hour") ||
      msg.includes("inquiry_create_rate_limit")
    ) {
      const waitMinutesMatch = rawMessage.match(
        /try again in (about \d+ minutes?)/i
      );
      return {
        code: "RATE_LIMITED",
        message: waitMinutesMatch
          ? `You have reached the limit of 10 new property inquiries per hour. Please try again in ${waitMinutesMatch[1]}.`
          : "You have reached the limit of 10 new property inquiries per hour. Please wait a few minutes and try again.",
      };
    }

    return {
      code: "RATE_LIMITED",
      message:
        "You have sent too many requests in a short period. Please wait a moment and try again.",
    };
  }

  if (
    msg.includes("authentication required") ||
    msg.includes("jwt expired") ||
    msg.includes("not authenticated")
  ) {
    return {
      code: "AUTH_REQUIRED",
      message: "Please sign in to continue.",
    };
  }

  if (
    msg.includes("only active seeker accounts") ||
    msg.includes("matching seeker/owner role")
  ) {
    return {
      code: "FORBIDDEN_ROLE",
      message: "Your account role is not permitted to perform this action.",
    };
  }

  if (msg.includes("submit an inquiry for their own property")) {
    return {
      code: "INVALID_INPUT",
      message: "You cannot send an inquiry for your own listing.",
    };
  }

  if (
    msg.includes("referenced property does not exist") ||
    msg.includes("approved, available, non-archived properties")
  ) {
    return {
      code: "PROPERTY_UNAVAILABLE",
      message: "This listing is no longer available for new inquiries.",
    };
  }

  if (
    msg.includes("room option") ||
    msg.includes("accommodate") ||
    msg.includes("unavailable or archived")
  ) {
    return {
      code: "ROOM_UNAVAILABLE",
      message:
        "The selected room option is unavailable or cannot accommodate that occupant count.",
    };
  }

  if (sqlCode === "23505" || msg.includes("uq_inquiries_active_pair")) {
    return {
      code: "DUPLICATE_INQUIRY",
      message: "You already have an active inquiry for this listing.",
    };
  }

  if (
    msg.includes("closed or withdrawn inquiry")
  ) {
    return {
      code: "CONVERSATION_CLOSED",
      message: "This inquiry is closed or withdrawn and cannot accept new messages.",
    };
  }

  if (
    sqlCode === "P0002" ||
    msg.includes("conversation not found") ||
    msg.includes("only conversation participants") ||
    msg.includes("only inquiry participants") ||
    msg.includes("mark_conversation_messages_read")
  ) {
    return {
      code: "CONVERSATION_INACCESSIBLE",
      message: "This conversation could not be found or you do not have access.",
    };
  }

  if (
    msg.includes("invalid owner inquiry status transition") ||
    msg.includes("seekers may only withdraw") ||
    msg.includes("only inquiry status may be updated")
  ) {
    return {
      code: "INVALID_STATUS_TRANSITION",
      message: "That status change is not permitted for this inquiry.",
    };
  }

  if (
    msg.includes("message body must be between") ||
    msg.includes("chk_messages_body") ||
    msg.includes("messages are immutable")
  ) {
    return {
      code: "MESSAGE_REJECTED",
      message: "Message must be between 1 and 2000 characters.",
    };
  }

  if (sqlCode === "22023" || msg.includes("chk_inquiries_")) {
    return {
      code: "INVALID_INPUT",
      message: "One or more inquiry fields are invalid.",
    };
  }

  if (sqlCode === "42501") {
    return {
      code: "CONVERSATION_INACCESSIBLE",
      message: "You do not have permission to perform this action.",
    };
  }

  return {
    code: "SERVER_ERROR",
    message: "An unexpected error occurred while processing your request.",
  };
}
