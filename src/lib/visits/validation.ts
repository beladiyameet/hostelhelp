export const VISIT_DURATION_MINUTES = 30;
export const VISIT_MIN_LEAD_HOURS = 2;
export const VISIT_MAX_DAYS_AHEAD = 30;
export const VISIT_MAX_ACTIVE_PER_SEEKER = 5;
export const VISIT_MAX_MESSAGE_LENGTH = 500;
export const VISIT_TIMEZONE = "Asia/Kolkata";
export const VISIT_FIRST_SLOT_MINUTES = 9 * 60; // 09:00 IST
export const VISIT_LAST_SLOT_MINUTES = 19 * 60 + 30; // 19:30 IST (ends 20:00 IST)

export const VISIT_STATUSES = [
  "requested",
  "alternative_proposed",
  "confirmed",
  "declined",
  "cancelled",
  "expired",
  "completed",
] as const;

export type VisitStatus = (typeof VISIT_STATUSES)[number];

export const VISIT_STATUS_LABELS: Record<VisitStatus, string> = {
  requested: "Requested",
  alternative_proposed: "Alternative proposed",
  confirmed: "Confirmed",
  declined: "Declined",
  cancelled: "Cancelled",
  expired: "Expired",
  completed: "Completed",
};

export const VISIT_ACTIONS = [
  "accept",
  "decline",
  "propose_alternative",
  "cancel",
  "complete",
] as const;

export type VisitAction = (typeof VISIT_ACTIONS)[number];

export function generateVisitTimeSlots(): Array<{ value: string; label: string }> {
  const slots: Array<{ value: string; label: string }> = [];
  for (let m = VISIT_FIRST_SLOT_MINUTES; m <= VISIT_LAST_SLOT_MINUTES; m += VISIT_DURATION_MINUTES) {
    const h24 = Math.floor(m / 60);
    const min = m % 60;
    const value = `${String(h24).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
    const period = h24 >= 12 ? "PM" : "AM";
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    const label = `${h12}:${String(min).padStart(2, "0")} ${period}`;
    slots.push({ value, label });
  }
  return slots;
}

/**
 * Converts a YYYY-MM-DD date and HH:MM time in Asia/Kolkata (+05:30) to an ISO UTC string.
 * Returns null if format or calendar date is invalid.
 */
export function parseIstSlotToUtcIso(dateStr: string, timeStr: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  if (!/^\d{2}:\d{2}$/.test(timeStr)) return null;

  const [y, mo, d] = dateStr.split("-").map(Number);
  const [h, mi] = timeStr.split(":").map(Number);
  const minutes = h * 60 + mi;
  if (minutes < VISIT_FIRST_SLOT_MINUTES || minutes > VISIT_LAST_SLOT_MINUTES) return null;
  if (mi !== 0 && mi !== 30) return null;

  const check = new Date(Date.UTC(y, mo - 1, d));
  if (
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() !== mo - 1 ||
    check.getUTCDate() !== d
  ) {
    return null;
  }

  const parsed = new Date(`${dateStr}T${timeStr}:00+05:30`);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

export function validateVisitSlotIso(
  utcIso: string,
  nowMs: number = Date.now()
): { valid: true; start: Date; end: Date } | { valid: false; error: string } {
  const start = new Date(utcIso);
  if (Number.isNaN(start.getTime())) {
    return { valid: false, error: "Invalid visit date or time." };
  }
  const minMs = nowMs + VISIT_MIN_LEAD_HOURS * 3600_000;
  const maxMs = nowMs + VISIT_MAX_DAYS_AHEAD * 86400_000;
  if (start.getTime() < minMs) {
    return { valid: false, error: "Visits must be scheduled at least 2 hours in advance." };
  }
  if (start.getTime() > maxMs) {
    return { valid: false, error: "Visits can be scheduled up to 30 days in advance." };
  }

  // Check IST operating hours and 30-min boundary (+05:30 offset = +330 mins)
  const istMs = start.getTime() + 330 * 60_000;
  const ist = new Date(istMs);
  if (ist.getUTCSeconds() !== 0 || ist.getUTCMilliseconds() !== 0) {
    return { valid: false, error: "Visit times must be on 30-minute intervals." };
  }
  const mins = ist.getUTCHours() * 60 + ist.getUTCMinutes();
  if (mins % 30 !== 0 || mins < VISIT_FIRST_SLOT_MINUTES || mins > VISIT_LAST_SLOT_MINUTES) {
    return {
      valid: false,
      error: "Visits are available between 9:00 AM and 8:00 PM IST (last slot 7:30 PM).",
    };
  }
  return { valid: true, start, end: new Date(start.getTime() + VISIT_DURATION_MINUTES * 60_000) };
}

export function formatIstSlot(utcIso: string): string {
  const date = new Date(utcIso);
  if (Number.isNaN(date.getTime())) return "Invalid time";
  return `${new Intl.DateTimeFormat("en-IN", {
    timeZone: VISIT_TIMEZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date)} IST`;
}

export function validateVisitMessage(raw: string | null | undefined): {
  valid: boolean;
  value: string | null;
  error: string | null;
} {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return { valid: true, value: null, error: null };
  if (trimmed.length > VISIT_MAX_MESSAGE_LENGTH) {
    return {
      valid: false,
      value: null,
      error: `Message must be ${VISIT_MAX_MESSAGE_LENGTH} characters or fewer.`,
    };
  }
  return { valid: true, value: trimmed, error: null };
}

export function getVisitDateBounds(nowMs: number = Date.now()): { minDate: string; maxDate: string } {
  const toIstDate = (ms: number) =>
    new Intl.DateTimeFormat("en-CA", {
      timeZone: VISIT_TIMEZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(ms));
  return {
    minDate: toIstDate(nowMs),
    maxDate: toIstDate(nowMs + VISIT_MAX_DAYS_AHEAD * 86400_000),
  };
}
