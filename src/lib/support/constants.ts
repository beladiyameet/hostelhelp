export const SUPPORT_CATEGORIES = [
  "general",
  "account",
  "listing_help",
  "verification_question",
  "technical_issue",
  "other",
] as const;

export type SupportCategory = (typeof SUPPORT_CATEGORIES)[number];

export const SUPPORT_CATEGORY_META: Record<
  SupportCategory,
  { label: string; description: string; audienceHint?: "owner" | "all" }
> = {
  general: {
    label: "General Question",
    description: "Questions about using HostelHelp across Gujarat.",
    audienceHint: "all",
  },
  account: {
    label: "Account & Login",
    description: "Password resets, profile updates, or account access help.",
    audienceHint: "all",
  },
  listing_help: {
    label: "Listing Help",
    description: "Creating, editing, pricing, or managing room options and availability.",
    audienceHint: "owner",
  },
  verification_question: {
    label: "Verification Question",
    description: "Property review checklist, evidence upload, or approval status.",
    audienceHint: "owner",
  },
  technical_issue: {
    label: "Technical Issue",
    description: "Bug reports, loading errors, or unexpected behavior.",
    audienceHint: "all",
  },
  other: {
    label: "Other",
    description: "Any other platform support inquiry.",
    audienceHint: "all",
  },
};

export const SUPPORT_TICKET_STATUSES = [
  "open",
  "in_progress",
  "resolved",
] as const;

export type SupportTicketStatus = (typeof SUPPORT_TICKET_STATUSES)[number];

export const SUPPORT_STATUS_META: Record<
  SupportTicketStatus,
  { label: string; description: string }
> = {
  open: {
    label: "Open",
    description: "Submitted and awaiting support review.",
  },
  in_progress: {
    label: "In Progress",
    description: "Currently being reviewed by the HostelHelp team.",
  },
  resolved: {
    label: "Resolved",
    description: "Marked resolved by support. Replying will reopen the ticket.",
  },
};

export type SupportSenderRole = "seeker" | "owner";
export type SupportMessageRole = "seeker" | "owner" | "admin";

export const MIN_SUPPORT_SUBJECT_LENGTH = 5;
export const MAX_SUPPORT_SUBJECT_LENGTH = 160;
export const MIN_SUPPORT_MESSAGE_LENGTH = 1;
export const MAX_SUPPORT_MESSAGE_LENGTH = 2000;

export const DEFAULT_SUPPORT_PAGE_SIZE = 15;
export const MAX_SUPPORT_PAGE_SIZE = 50;

export const SUPPORT_TICKET_RATE_LIMIT_MAX = 5;
export const SUPPORT_TICKET_RATE_LIMIT_WINDOW_MINUTES = 10;
export const SUPPORT_REPLY_RATE_LIMIT_MAX = 15;
export const SUPPORT_REPLY_RATE_LIMIT_WINDOW_MINUTES = 10;

export type SupportErrorCode =
  | "AUTH_REQUIRED"
  | "FORBIDDEN_ROLE"
  | "INVALID_INPUT"
  | "TICKET_NOT_FOUND"
  | "RATE_LIMITED"
  | "SERVER_ERROR";

export interface SupportActionError {
  code: SupportErrorCode;
  message: string;
  fieldErrors?: Record<string, string>;
}

export type SupportActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: SupportActionError };
