import {
  SUPPORT_CATEGORY_META,
  SUPPORT_STATUS_META,
  type SupportCategory,
  type SupportSenderRole,
  type SupportTicketStatus,
} from "@/lib/support/constants";
import { cn } from "@/lib/utils";

const STATUS_STYLE_MAP: Record<SupportTicketStatus, string> = {
  open: "border-amber-200 bg-amber-50 text-amber-800",
  in_progress: "border-sky-200 bg-sky-50 text-sky-800",
  resolved: "border-emerald-200 bg-emerald-50 text-emerald-800",
};

export function SupportStatusBadge({
  status,
  className,
}: {
  status: SupportTicketStatus;
  className?: string;
}) {
  const meta = SUPPORT_STATUS_META[status];
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        STATUS_STYLE_MAP[status],
        className
      )}
    >
      {meta.label}
    </span>
  );
}

export function SupportCategoryBadge({
  category,
  className,
}: {
  category: SupportCategory;
  className?: string;
}) {
  const meta = SUPPORT_CATEGORY_META[category];
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border border-border bg-muted/60 px-2.5 py-0.5 text-xs font-medium text-foreground",
        className
      )}
    >
      {meta.label}
    </span>
  );
}

export function SupportSenderRoleBadge({
  role,
  className,
}: {
  role: SupportSenderRole;
  className?: string;
}) {
  const label = role === "owner" ? "Property Owner" : "Stay Seeker";
  const tone =
    role === "owner"
      ? "border-border bg-warm-accent text-foreground"
      : "border-stone-200 bg-stone-100 text-stone-800";

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        tone,
        className
      )}
    >
      {label}
    </span>
  );
}
