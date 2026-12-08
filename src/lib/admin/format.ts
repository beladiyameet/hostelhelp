const IST_DATE_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "2-digit",
  month: "short",
  year: "numeric",
});

const IST_DATE_TIME_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

const INR_FORMATTER = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export function formatAdminDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return IST_DATE_FORMATTER.format(date);
}

export function formatAdminDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return IST_DATE_TIME_FORMATTER.format(date);
}

export function formatInr(amount: number | null | undefined): string {
  if (typeof amount !== "number" || !Number.isFinite(amount)) return "—";
  return INR_FORMATTER.format(amount);
}

export function humanizeEnumLabel(value: string | null | undefined): string {
  if (!value) return "—";
  return value
    .split("_")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function sanitizeAdminReturnPath(
  raw: string | undefined,
  fallback: string
): string {
  if (raw && raw.startsWith("/admin/") && !raw.startsWith("//")) {
    return raw;
  }
  return fallback;
}

/**
 * Computes consistent Admin sidebar badge counts from platform overview statistics.
 */
export function getAdminSidebarBadges(stats: {
  pendingVerificationCount: number;
  reports: {
    openCount: number;
    underReviewCount: number;
  };
}): {
  pendingVerifications: number;
  openReports: number;
} {
  return {
    pendingVerifications: stats.pendingVerificationCount,
    openReports: stats.reports.openCount + stats.reports.underReviewCount,
  };
}
