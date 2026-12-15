export const INQUIRY_STATUSES = [
  "open",
  "responded",
  "visit_scheduled",
  "closed",
  "withdrawn",
] as const;

export type InquiryStatus = (typeof INQUIRY_STATUSES)[number];

export const ACTIVE_INQUIRY_STATUSES = [
  "open",
  "responded",
  "visit_scheduled",
] as const;

export type ActiveInquiryStatus = (typeof ACTIVE_INQUIRY_STATUSES)[number];

export const TERMINAL_INQUIRY_STATUSES = ["closed", "withdrawn"] as const;

export type TerminalInquiryStatus = (typeof TERMINAL_INQUIRY_STATUSES)[number];

export const INQUIRY_STATUS_META: Record<
  InquiryStatus,
  { label: string; description: string; isActive: boolean }
> = {
  open: {
    label: "Open",
    description: "Inquiry submitted and awaiting owner response.",
    isActive: true,
  },
  responded: {
    label: "Responded",
    description: "Owner has replied and the conversation is active.",
    isActive: true,
  },
  visit_scheduled: {
    label: "Visit Scheduled",
    description: "Property visit or walkthrough is arranged.",
    isActive: true,
  },
  closed: {
    label: "Closed",
    description: "Conversation closed by the property owner.",
    isActive: false,
  },
  withdrawn: {
    label: "Withdrawn",
    description: "Inquiry withdrawn by the seeker.",
    isActive: false,
  },
};

export const OWNER_ALLOWED_TRANSITIONS: Record<
  InquiryStatus,
  readonly InquiryStatus[]
> = {
  open: ["responded", "visit_scheduled", "closed"],
  responded: ["visit_scheduled", "closed"],
  visit_scheduled: ["closed"],
  closed: [],
  withdrawn: [],
};

export const SEEKER_ALLOWED_TRANSITIONS: Record<
  InquiryStatus,
  readonly InquiryStatus[]
> = {
  open: ["withdrawn"],
  responded: ["withdrawn"],
  visit_scheduled: ["withdrawn"],
  closed: [],
  withdrawn: [],
};

export const MIN_INITIAL_MESSAGE_LENGTH = 10;
export const MIN_OCCUPANT_COUNT = 1;
export const MAX_OCCUPANT_COUNT = 12;

export const MIN_MESSAGE_BODY_LENGTH = 1;
export const MAX_MESSAGE_BODY_LENGTH = 2000;

export const DEFAULT_INQUIRY_LIST_LIMIT = 50;
export const MAX_INQUIRY_LIST_LIMIT = 100;

export const DEFAULT_MESSAGES_PAGE_SIZE = 50;
export const MAX_MESSAGES_PAGE_SIZE = 100;

export const INQUIRY_CREATE_RATE_LIMIT_MAX = 10;
export const INQUIRY_CREATE_RATE_LIMIT_WINDOW_MINUTES = 60;
export const CONVERSATION_MESSAGE_RATE_LIMIT_MAX = 20;
export const CONVERSATION_MESSAGE_RATE_LIMIT_WINDOW_SECONDS = 60;

export type InquiryErrorCode =
  | "AUTH_REQUIRED"
  | "FORBIDDEN_ROLE"
  | "INVALID_INPUT"
  | "PROPERTY_UNAVAILABLE"
  | "ROOM_UNAVAILABLE"
  | "DUPLICATE_INQUIRY"
  | "CONVERSATION_INACCESSIBLE"
  | "CONVERSATION_CLOSED"
  | "MESSAGE_REJECTED"
  | "INVALID_STATUS_TRANSITION"
  | "RATE_LIMITED"
  | "SERVER_ERROR";

export interface InquiryActionError {
  code: InquiryErrorCode;
  message: string;
  fieldErrors?: Record<string, string>;
}

export type InquiryActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: InquiryActionError };
