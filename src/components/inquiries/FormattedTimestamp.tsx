"use client";

import { useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
let clock = 0;
let timer: number;
function subscribe(fn:()=>void) {
  listeners.add(fn);
  if (listeners.size === 1) {
    clock = Date.now();
    timer = window.setInterval(()=>{clock=Date.now(); listeners.forEach(cb=>cb());},60000);
  }
  return ()=>{listeners.delete(fn); if (!listeners.size) clearInterval(timer);};
}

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
  const now = useSyncExternalStore(subscribe,()=>clock,()=>0);
  const exact = formatIstTimestamp(value,mode);
  const mins = Math.floor((now-Date.parse(value))/60000);
  const relative = mode==="datetime" && mins>=0 && mins<1440;
  return (
    <time dateTime={value} title={exact} aria-label={exact} className={className}>
      {relative ? mins<1 ? "Just now" : mins<60 ? mins+" min ago" : Math.floor(mins/60)+" hr ago" : exact}
    </time>
  );
}
