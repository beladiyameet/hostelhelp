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

const ADMIN_RETURN_PATH_BASE = "https://hostelhelp.local";

/**
 * Allows only safe internal Admin return targets (`/admin` or `/admin/...`),
 * blocking external origins, protocol-relative paths, backslashes,
 * control characters, and path traversal outside `/admin`.
 */
export function sanitizeAdminReturnPath(
  raw: string | undefined,
  fallback: string
): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();

  if (
    !trimmed ||
    trimmed.includes("\\") ||
    /[\u0000-\u001f\u007f]/.test(trimmed) ||
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//")
  ) {
    return fallback;
  }

  try {
    const parsed = new URL(trimmed, ADMIN_RETURN_PATH_BASE);
    if (parsed.origin !== ADMIN_RETURN_PATH_BASE) {
      return fallback;
    }
    if (
      parsed.pathname !== "/admin" &&
      !parsed.pathname.startsWith("/admin/")
    ) {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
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
  support?: {
    openCount: number;
    inProgressCount: number;
  };
  failedSections?: string[];
}): {
  pendingVerifications: number;
  openReports: number;
  openSupport?: number;
} {
  const result: {
    pendingVerifications: number;
    openReports: number;
    openSupport?: number;
  } = {
    pendingVerifications: stats.failedSections?.includes(
      "pendingVerification"
    )
      ? 0
      : stats.pendingVerificationCount,
    openReports: stats.failedSections?.includes("reports")
      ? 0
      : stats.reports.openCount + stats.reports.underReviewCount,
  };

  if (
    stats.support &&
    !stats.failedSections?.includes("support")
  ) {
    result.openSupport =
      stats.support.openCount + stats.support.inProgressCount;
  }

  return result;
}

export function formatAdminWaitingTime(iso: string): string {
  const timestamp = Date.parse(iso);
  if (!Number.isFinite(timestamp)) return "Waiting time unavailable";
  const days = Math.max(0, Math.floor((Date.now() - timestamp) / 86400000));
  if (days === 0) return "Waiting less than one day";
  return "Waiting " + days + (days === 1 ? " day" : " days");
}
