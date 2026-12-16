import { Badge } from "@/components/ui/badge";
import {
  INQUIRY_STATUS_META,
  type InquiryStatus,
} from "@/lib/inquiries/constants";
import { cn } from "@/lib/utils";

const STATUS_STYLE_MAP: Record<InquiryStatus, string> = {
  open: "border-amber-200 bg-amber-50 text-amber-900",
  responded: "border-emerald-200 bg-emerald-50 text-emerald-900",
  visit_scheduled: "border-border bg-info text-info-foreground",
  closed: "border-slate-200 bg-slate-100 text-slate-700",
  withdrawn: "border-red-200 bg-red-50 text-red-800",
};

interface InquiryStatusBadgeProps {
  status: InquiryStatus;
  className?: string;
}

export function InquiryStatusBadge({
  status,
  className,
}: InquiryStatusBadgeProps) {
  const meta = INQUIRY_STATUS_META[status];
  return (
    <Badge
      variant="outline"
      data-testid="inquiry-status-badge"
      data-status={status}
      className={cn("font-semibold", STATUS_STYLE_MAP[status], className)}
    >
      {meta.label}
    </Badge>
  );
}
