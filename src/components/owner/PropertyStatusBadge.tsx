import { cn } from "@/lib/utils";
import {
  PROPERTY_STATUS_META,
  type DbPropertyStatus,
} from "@/lib/owner/validation";

interface PropertyStatusBadgeProps {
  status: DbPropertyStatus;
  archivedAt?: string | null;
  isVerified?: boolean;
}

/**
 * Renders status and archive/verified chips matching PostgreSQL property states.
 */
export function PropertyStatusBadge({
  status,
  archivedAt,
  isVerified,
}: PropertyStatusBadgeProps) {
  const meta = PROPERTY_STATUS_META[status] ?? PROPERTY_STATUS_META.draft;

  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <span
        className={cn(
          "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold",
          meta.toneClass
        )}
      >
        {meta.label}
      </span>
      {isVerified && status === "approved" ? (
        <span className="inline-flex items-center rounded-full border border-emerald-300 bg-emerald-100/80 px-2 py-0.5 text-[11px] font-semibold text-emerald-900">
          Verified
        </span>
      ) : null}
      {archivedAt ? (
        <span className="inline-flex items-center rounded-full border border-border bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
          Archived
        </span>
      ) : null}
    </span>
  );
}
