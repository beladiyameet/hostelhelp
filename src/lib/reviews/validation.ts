export const REVIEW_REPORT_CATEGORIES = {
  spam: "Spam",
  misleading: "Fake or misleading review",
  harassment: "Harassment",
  personal_information: "Personal information exposure",
  unrelated: "Unrelated content",
  incentivized: "Incentivized review",
  other: "Other",
} as const;

export const REVIEW_QUEUES = {
  pending: "Pending reviews",
  replies: "Pending replies",
  reports: "Reported reviews",
  all: "All reviews",
} as const;

export const REVIEW_PAGE_SIZE = 10;
export const REVIEW_PORTAL_PAGE_SIZE = 20;
export const MAX_REVIEW_PAGE = 1000;
export const STALE_MODERATION_MESSAGE =
  "This review or reply has changed since you opened it. Refresh and inspect the updated content before moderating.";

export function parseReviewRevision(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!/^[1-9][0-9]{0,18}$/.test(trimmed)) return null;
  try {
    const asBigInt = BigInt(trimmed);
    if (asBigInt < BigInt(1) || asBigInt > BigInt("9223372036854775807")) return null;
  } catch {
    return null;
  }
  return trimmed;
}

export type ReviewQueue = keyof typeof REVIEW_QUEUES;
export type ReviewStatus = "pending" | "published" | "rejected" | "hidden" | "withdrawn";
export type ReviewOperation = "submit" | "edit" | "withdraw" | "reply" | "report" | "moderate_review" | "moderate_reply" | "resolve_report";

export function isReviewOperation(value: unknown): value is ReviewOperation {
  return typeof value === "string" && [
    "submit", "edit", "withdraw", "reply", "report", "moderate_review", "moderate_reply", "resolve_report",
  ].includes(value);
}

export function readReviewPage(value: unknown) {
  if (typeof value !== "string" || !/^[0-9]{1,4}$/.test(value)) return 1;
  return Math.max(1, Math.min(MAX_REVIEW_PAGE, Number(value)));
}

export function readReviewQueue(value: unknown): ReviewQueue {
  if (typeof value === "string" && Object.hasOwn(REVIEW_QUEUES, value)) return value as ReviewQueue;
  return "pending";
}

export function parseReviewRating(value: FormDataEntryValue | null) {
  return typeof value === "string" && /^[1-5]$/.test(value) ? Number(value) : null;
}

export function validateReviewText(value: unknown, min: number, max: number) {
  if (typeof value !== "string" || /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/u.test(value) || /[\uD800-\uDFFF]/u.test(value)) return null;
  const body = value.replace(/^[\u0009-\u000D ]+|[\u0009-\u000D ]+$/g, "");
  const length = Array.from(body).length;
  if (!body.trim() || length < min || length > max) return null;
  return body;
}

export function getModerationOptions(status: ReviewStatus) {
  switch (status) {
    case "pending": return { approve: "Approve", reject: "Reject" };
    case "published": return { hide: "Hide" };
    case "hidden": return { restore: "Restore" };
    default: return {};
  }
}
