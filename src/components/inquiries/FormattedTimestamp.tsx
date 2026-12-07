"use client";

const DATE_TIME_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

const DATE_ONLY_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "numeric",
  month: "short",
  year: "numeric",
});

export function formatIstTimestamp(
  value: string,
  mode: "datetime" | "date" = "datetime"
): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }
  return mode === "date"
    ? DATE_ONLY_FORMATTER.format(parsed)
    : DATE_TIME_FORMATTER.format(parsed);
}

interface FormattedTimestampProps {
  value: string;
  mode?: "datetime" | "date";
  className?: string;
}

/**
 * Deterministic timestamp display pinned to Asia/Kolkata so SSR and client
 * hydration always match cleanly without hydration warnings.
 */
export function FormattedTimestamp({
  value,
  mode = "datetime",
  className,
}: FormattedTimestampProps) {
  return (
    <time dateTime={value} className={className}>
      {formatIstTimestamp(value, mode)}
    </time>
  );
}
