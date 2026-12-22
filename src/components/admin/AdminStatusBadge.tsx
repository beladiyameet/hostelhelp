import {
  ADMIN_VERIFICATION_DECISIONS,
  type PropertyLifecycleStatus,
  type ReportReason,
  type ReportStatus,
  type UserAccountRole,
  type VerificationChecklistKey,
  type VerificationChecklistState,
  type VerificationDecision,
} from "@/lib/admin/constants";
import { cn } from "@/lib/utils";

const PROPERTY_STATUS_STYLES: Record<
  PropertyLifecycleStatus,
  { label: string; className: string }
> = {
  draft: {
    label: "Draft",
    className: "border-slate-200 bg-slate-100 text-slate-700",
  },
  pending: {
    label: "Pending Review",
    className: "border-amber-200 bg-amber-50 text-amber-800",
  },
  approved: {
    label: "Approved",
    className: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  rejected: {
    label: "Rejected",
    className: "border-red-200 bg-red-50 text-red-800",
  },
  suspended: {
    label: "Suspended",
    className: "border-rose-200 bg-rose-50 text-rose-900",
  },
};

const VERIFICATION_DECISION_STYLES: Record<
  VerificationDecision,
  { label: string; className: string }
> = {
  pending: {
    label: "Pending",
    className: "border-amber-200 bg-amber-50 text-amber-800",
  },
  approved: {
    label: "Approved",
    className: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  changes_requested: {
    label: "Changes Requested",
    className: "border-orange-200 bg-orange-50 text-orange-800",
  },
  rejected: {
    label: "Rejected",
    className: "border-red-200 bg-red-50 text-red-800",
  },
  suspended: {
    label: "Suspended",
    className: "border-rose-200 bg-rose-50 text-rose-900",
  },
};

const REPORT_STATUS_STYLES: Record<
  ReportStatus,
  { label: string; className: string }
> = {
  open: {
    label: "Open",
    className: "border-amber-200 bg-amber-50 text-amber-800",
  },
  under_review: {
    label: "Under Review",
    className: "border-sky-200 bg-sky-50 text-sky-800",
  },
  resolved: {
    label: "Resolved",
    className: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  dismissed: {
    label: "Dismissed",
    className: "border-slate-200 bg-slate-100 text-slate-700",
  },
};

const ROLE_LABELS: Record<UserAccountRole, string> = {
  admin: "Admin",
  owner: "Owner",
  seeker: "Seeker",
};

const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  fake_listing: "Fake Listing",
  wrong_pricing: "Wrong Pricing",
  already_occupied: "Already Occupied",
  inappropriate_content: "Inappropriate Content",
  safety_concern: "Safety Concern",
  other: "Other",
};

export function getVerificationDecisionLabel(decision: VerificationDecision): string {
  return VERIFICATION_DECISION_STYLES[decision]?.label ?? decision;
}

export function getReportReasonLabel(reason: ReportReason | string): string {
  return REPORT_REASON_LABELS[reason as ReportReason] ?? reason;
}

export function getUserRoleLabel(role: UserAccountRole | string): string {
  return ROLE_LABELS[role as UserAccountRole] ?? role;
}

export function AdminPropertyStatusBadge({
  status,
  isVerified,
  archivedAt,
}: {
  status: PropertyLifecycleStatus;
  isVerified?: boolean;
  archivedAt?: string | null;
}) {
  const meta = PROPERTY_STATUS_STYLES[status] ?? PROPERTY_STATUS_STYLES.draft;

  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <span
        className={cn(
          "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold",
          meta.className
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

export function AdminVerificationDecisionBadge({
  decision,
}: {
  decision: VerificationDecision;
}) {
  const meta =
    VERIFICATION_DECISION_STYLES[decision] ?? VERIFICATION_DECISION_STYLES.pending;
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        meta.className
      )}
    >
      {meta.label}
    </span>
  );
}

export function AdminReportStatusBadge({ status }: { status: ReportStatus }) {
  const meta = REPORT_STATUS_STYLES[status] ?? REPORT_STATUS_STYLES.open;
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        meta.className
      )}
    >
      {meta.label}
    </span>
  );
}

export function AdminUserRoleBadge({ role }: { role: UserAccountRole }) {
  const tone =
    role === "admin"
      ? "border-primary/30 bg-secondary text-secondary-foreground"
      : role === "owner"
        ? "border-border bg-warm-accent text-foreground"
        : "border-slate-200 bg-slate-100 text-slate-700";

  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        tone
      )}
    >
      {getUserRoleLabel(role)}
    </span>
  );
}

export function AdminAccountActiveBadge({ isActive }: { isActive: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        isActive
          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
          : "border-red-200 bg-red-50 text-red-800"
      )}
    >
      {isActive ? "Active" : "Suspended"}
    </span>
  );
}

export function isDecisionRequiringNotes(decision: string): boolean {
  return (
    (ADMIN_VERIFICATION_DECISIONS as readonly string[]).includes(decision) &&
    decision !== "approved"
  );
}

const CHECKLIST_KEY_META: Record<
  VerificationChecklistKey,
  { label: string; description: string }
> = {
  property_identity: {
    label: "Property Identity",
    description:
      "Listing name, property type, room inventory, and ownership evidence match.",
  },
  owner_identity: {
    label: "Owner Identity",
    description:
      "Submitting owner profile details and ID evidence are authentic and active.",
  },
  address: {
    label: "Address & Location",
    description:
      "City, locality, full street address, and nearby landmarks are valid.",
  },
  photos: {
    label: "Property Photos",
    description:
      "Uploaded images clearly depict the property with no misleading stock/watermarks.",
  },
  safety_review: {
    label: "Safety & Policy Review",
    description:
      "Gender policy, pricing transparency, amenities, and resident safety checks pass.",
  },
};

export function getChecklistKeyMeta(key: VerificationChecklistKey): {
  label: string;
  description: string;
} {
  return CHECKLIST_KEY_META[key];
}

export function AdminChecklistStateBadge({
  state,
}: {
  state: VerificationChecklistState | string;
}) {
  const tone =
    state === "passed"
      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
      : state === "failed"
        ? "border-red-200 bg-red-50 text-red-800"
        : "border-amber-200 bg-amber-50 text-amber-800";

  const label =
    state === "passed" ? "Passed" : state === "failed" ? "Failed" : "Pending";

  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold",
        tone
      )}
    >
      {label}
    </span>
  );
}
