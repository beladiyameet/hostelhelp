"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Info,
  XCircle,
} from "lucide-react";
import { reviewPropertyVerificationAction } from "@/app/admin/actions";
import {
  AdminChecklistStateBadge,
  AdminVerificationDecisionBadge,
  getChecklistKeyMeta,
  getVerificationDecisionLabel,
  isDecisionRequiringNotes,
} from "@/components/admin/AdminStatusBadge";
import { ConfirmActionDialog } from "@/components/admin/ConfirmActionDialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  ADMIN_VERIFICATION_DECISIONS,
  MAX_REVIEW_NOTES_LENGTH,
  VERIFICATION_CHECKLIST_KEYS,
  type AdminVerificationDecision,
  type VerificationChecklistKey,
  type VerificationChecklistState,
} from "@/lib/admin/constants";
import type { AdminVerificationRecordDetail } from "@/lib/admin/data";
import { validateReviewVerificationInput } from "@/lib/admin/validation";
import { cn } from "@/lib/utils";

interface VerificationReviewWorkspaceProps {
  propertyId: string;
  propertyTitle: string;
  propertyUpdatedAt: string;
  latestRecord: AdminVerificationRecordDetail | null;
  readOnly?: boolean;
}

function buildInitialChecklist(
  record: AdminVerificationRecordDetail | null
): Record<VerificationChecklistKey, VerificationChecklistState> {
  const initial = {} as Record<
    VerificationChecklistKey,
    VerificationChecklistState
  >;
  for (const key of VERIFICATION_CHECKLIST_KEYS) {
    const raw = record?.checklist?.[key];
    initial[key] =
      raw === "passed" || raw === "failed" || raw === "pending"
        ? raw
        : "pending";
  }
  return initial;
}

function getPermittedDecisions(
  currentDecision: AdminVerificationRecordDetail["decision"]
): AdminVerificationDecision[] {
  switch (currentDecision) {
    case "pending":
      return ["approved", "rejected", "changes_requested", "suspended"];
    case "approved":
      return ["changes_requested", "rejected", "suspended"];
    case "changes_requested":
      return ["approved", "rejected", "suspended"];
    case "suspended":
      return ["approved", "rejected", "changes_requested"];
    case "rejected":
    default:
      return [];
  }
}

const DECISION_UI_META: Record<
  AdminVerificationDecision,
  {
    label: string;
    hint: string;
    tone: "primary" | "destructive";
  }
> = {
  approved: {
    label: "Approve Listing",
    hint: "Marks listing approved and verified; sets published date if ready.",
    tone: "primary",
  },
  rejected: {
    label: "Reject Submission",
    hint: "Rejects listing with mandatory notes; owner must submit a fresh record.",
    tone: "destructive",
  },
  changes_requested: {
    label: "Request Changes",
    hint: "Returns listing to rejected/editable state so owner can update & resubmit.",
    tone: "destructive",
  },
  suspended: {
    label: "Suspend Listing",
    hint: "Suspends the listing immediately from public visibility with review notes.",
    tone: "destructive",
  },
};

const REVIEW_NOTE_TEMPLATES = [
  "Evidence does not match the submitted property details.",
  "Please upload clearer ownership or registration evidence.",
  "Room inventory or availability details need correction.",
];

/**
 * Interactive five-key checklist editor and verification decision submission panel.
 */
export function VerificationReviewWorkspace({
  propertyId,
  propertyTitle,
  propertyUpdatedAt,
  latestRecord,
  readOnly = false,
}: VerificationReviewWorkspaceProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [checklist, setChecklist] = useState<
    Record<VerificationChecklistKey, VerificationChecklistState>
  >(() => buildInitialChecklist(latestRecord));
  const [selectedDecision, setSelectedDecision] = useState<
    AdminVerificationDecision | ""
  >("");
  const [reviewNotes, setReviewNotes] = useState(
    () => latestRecord?.reviewNotes ?? ""
  );
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const checklistCounts = useMemo(() => {
    let passed = 0;
    let failed = 0;
    let pending = 0;
    for (const key of VERIFICATION_CHECKLIST_KEYS) {
      if (checklist[key] === "passed") passed += 1;
      else if (checklist[key] === "failed") failed += 1;
      else pending += 1;
    }
    return { passed, failed, pending };
  }, [checklist]);

  if (!latestRecord) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="h-4 w-4 text-primary" aria-hidden="true" />
            <h2 className="text-base font-bold text-foreground">
              Verification Checklist &amp; Decision
            </h2>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-xl border border-dashed border-border bg-muted/30 p-5 text-sm text-muted-foreground">
            This property does not have a verification submission record yet.
            An owner must submit the listing for verification before an admin
            review decision can be recorded.
          </div>
        </CardContent>
      </Card>
    );
  }

  const permittedDecisions = getPermittedDecisions(latestRecord.decision);
  const isLocked = readOnly || permittedDecisions.length === 0;
  const isStaleForApproval =
    new Date(latestRecord.createdAt).getTime() <
    new Date(propertyUpdatedAt).getTime();

  const notesRequired = selectedDecision
    ? isDecisionRequiringNotes(selectedDecision)
    : false;

  const setChecklistValue = (
    key: VerificationChecklistKey,
    value: "passed" | "failed"
  ) => {
    setChecklist((prev) => ({ ...prev, [key]: value }));
    setErrorBanner(null);
    setSuccessMessage(null);
    setFieldErrors((prev) => {
      if (!prev.checklist) return prev;
      const next = { ...prev };
      delete next.checklist;
      return next;
    });
  };

  const handlePrepareSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isLocked || isPending) return;

    setErrorBanner(null);
    setSuccessMessage(null);

    const validation = validateReviewVerificationInput({
      verificationId: latestRecord.id,
      propertyId,
      decision: selectedDecision,
      reviewNotes,
      checklist,
    });

    if (!validation.valid) {
      setFieldErrors(validation.fieldErrors);
      setErrorBanner(validation.message);
      return;
    }

    setFieldErrors({});
    setConfirmOpen(true);
  };

  const handleConfirmedSubmit = () => {
    if (isLocked || isPending || !selectedDecision) return;

    startTransition(async () => {
      const result = await reviewPropertyVerificationAction({
        expectedDecision: latestRecord.decision,
        verificationId: latestRecord.id,
        propertyId,
        decision: selectedDecision,
        reviewNotes,
        checklist,
      });

      setConfirmOpen(false);

      if (!result.ok) {
        setErrorBanner(result.error.message);
        setFieldErrors(result.error.fieldErrors ?? {});
        return;
      }

      setFieldErrors({});
      setErrorBanner(null);
      setSelectedDecision("");
      setSuccessMessage(
        `Saved verification decision "${getVerificationDecisionLabel(result.data.decision)}". Listing status is now "${result.data.propertyStatus}".`
      );
      router.refresh();
    });
  };

  return (
    <>
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="h-4 w-4 text-primary" aria-hidden="true" />
              <h2 className="text-base font-bold text-foreground">
                Verification Checklist &amp; Decision
              </h2>
            </div>
            <AdminVerificationDecisionBadge decision={latestRecord.decision} />
          </div>
          <p className="text-xs text-muted-foreground">
            Review all five required criteria before submitting a verification
            decision.
          </p>
        </CardHeader>

        <CardContent className="space-y-5">
          {successMessage ? (
            <div
              role="status"
              aria-live="polite"
              className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900"
            >
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
                aria-hidden="true"
              />
              <span>{successMessage}</span>
            </div>
          ) : null}

          {errorBanner ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-900"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-red-700"
                aria-hidden="true"
              />
              <span>{errorBanner}</span>
            </div>
          ) : null}

          {isStaleForApproval && permittedDecisions.includes("approved") ? (
            <div
              role="note"
              className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900"
            >
              <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                The property record was modified after this verification request
                was created. Database rules prevent direct approval on stale
                submissions; choose <strong>Request Changes</strong> or{" "}
                <strong>Reject</strong> so the owner submits an updated review
                record.
              </span>
            </div>
          ) : null}

          {isLocked ? (
            <div className="rounded-xl border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
              {readOnly
                ? "This is a historical verification submission. It is read-only and cannot authorize a current moderation decision."
                : "This verification submission is marked Rejected and cannot transition further. The property owner must update the listing and submit a new verification record."}
            </div>
          ) : null}

          <form onSubmit={handlePrepareSubmit} className="space-y-5" noValidate>
            {/* Five-Key Verification Checklist */}
            <fieldset disabled={isLocked || isPending} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <legend className="text-sm font-bold text-foreground">
                  Five-Point Verification Checklist
                </legend>
                <span className="text-xs font-medium text-muted-foreground">
                  {checklistCounts.passed} passed &middot;{" "}
                  {checklistCounts.failed} failed &middot;{" "}
                  {checklistCounts.pending} pending
                </span>
              </div>

              {fieldErrors.checklist ? (
                <p role="alert" className="text-xs font-semibold text-red-700">
                  {fieldErrors.checklist}
                </p>
              ) : null}

              <div className="space-y-2.5">
                {VERIFICATION_CHECKLIST_KEYS.map((key) => {
                  const meta = getChecklistKeyMeta(key);
                  const state = checklist[key];

                  return (
                    <div
                      key={key}
                      className={cn(
                        "flex flex-col justify-between gap-3 rounded-xl border p-3.5 sm:flex-row sm:items-center",
                        state === "passed"
                          ? "border-emerald-200 bg-emerald-50/35"
                          : state === "failed"
                            ? "border-red-200 bg-red-50/35"
                            : "border-border bg-background/60"
                      )}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-foreground">
                            {meta.label}
                          </span>
                          <AdminChecklistStateBadge state={state} />
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {meta.description}
                        </p>
                      </div>

                      <div
                        role="group"
                        aria-label={`${meta.label} checklist status`}
                        className="flex shrink-0 items-center gap-2"
                      >
                        <button
                          type="button"
                          onClick={() => setChecklistValue(key, "passed")}
                          aria-pressed={state === "passed"}
                          disabled={isLocked || isPending}
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50",
                            state === "passed"
                              ? "border-emerald-700 bg-emerald-700 text-white"
                              : "border-border bg-card text-foreground hover:bg-emerald-50"
                          )}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Pass</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setChecklistValue(key, "failed")}
                          aria-pressed={state === "failed"}
                          disabled={isLocked || isPending}
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50",
                            state === "failed"
                              ? "border-red-700 bg-red-700 text-white"
                              : "border-border bg-card text-foreground hover:bg-red-50"
                          )}
                        >
                          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Fail</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </fieldset>

            {!isLocked ? (
              <>
                {/* Decision Selection */}
                <fieldset disabled={isPending} className="space-y-2.5">
                  <legend className="text-sm font-bold text-foreground">
                    Select Moderation Decision
                  </legend>
                  {fieldErrors.decision ? (
                    <p role="alert" className="text-xs font-semibold text-red-700">
                      {fieldErrors.decision}
                    </p>
                  ) : null}

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {ADMIN_VERIFICATION_DECISIONS.filter((d) =>
                      permittedDecisions.includes(d)
                    ).map((decision) => {
                      const ui = DECISION_UI_META[decision];
                      const active = selectedDecision === decision;

                      return (
                        <button
                          key={decision}
                          type="button"
                          onClick={() => {
                            setSelectedDecision(decision);
                            setErrorBanner(null);
                            setFieldErrors({});
                          }}
                          aria-pressed={active}
                          className={cn(
                            "rounded-xl border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            active
                              ? decision === "approved"
                                ? "border-primary bg-secondary text-secondary-foreground ring-1 ring-primary"
                                : "border-red-700 bg-red-50 text-red-950 ring-1 ring-red-700"
                              : "border-border bg-background/60 hover:bg-muted/60"
                          )}
                        >
                          <p className="text-sm font-bold">{ui.label}</p>
                          <p className="mt-0.5 text-xs opacity-80">{ui.hint}</p>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                {/* Moderation / Rejection Reason Notes */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="verification-review-notes"
                      className="text-sm font-bold text-foreground"
                    >
                      Moderation Notes{" "}
                      {notesRequired ? (
                        <span className="text-xs font-semibold text-red-700">
                          (Required, min 5 chars)
                        </span>
                      ) : (
                        <span className="text-xs font-normal text-muted-foreground">
                          (Optional for approval)
                        </span>
                      )}
                    </label>
                    <span className="text-xs text-muted-foreground">
                      {reviewNotes.length} / {MAX_REVIEW_NOTES_LENGTH}
                    </span>
                  </div>

                  <textarea
                    id="verification-review-notes"
                    name="reviewNotes"
                    rows={4}
                    maxLength={MAX_REVIEW_NOTES_LENGTH}
                    value={reviewNotes}
                    disabled={isPending}
                    onChange={(event) => {
                      setReviewNotes(event.target.value);
                      setErrorBanner(null);
                      setFieldErrors((prev) => {
                        if (!prev.reviewNotes) return prev;
                        const next = { ...prev };
                        delete next.reviewNotes;
                        return next;
                      });
                    }}
                    placeholder={
                      notesRequired
                        ? "Explain what failed or needs correction so the property owner knows how to fix it..."
                        : "Optional verification notes recorded with this review..."
                    }
                    className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {REVIEW_NOTE_TEMPLATES.map((template) => (
                      <button
                        key={template}
                        type="button"
                        onClick={() => {
                          setReviewNotes(previous => previous.trim() ? previous + "\n" + template : template);
                          setErrorBanner(null);
                          setFieldErrors((prev) => {
                            if (!prev.reviewNotes) return prev;
                            const next = { ...prev };
                            delete next.reviewNotes;
                            return next;
                          });
                        }}
                        className="rounded-lg border border-border bg-background px-2.5 py-1 text-[11px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        {template}
                      </button>
                    ))}
                  </div>

                  {fieldErrors.reviewNotes ? (
                    <p role="alert" className="text-xs font-semibold text-red-700">
                      {fieldErrors.reviewNotes}
                    </p>
                  ) : null}
                </div>

                <Button
                  type="submit"
                  className="w-full"
                  disabled={isPending || !selectedDecision}
                  aria-busy={isPending}
                >
                  {isPending ? (
                    <>
                      <Clock className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Submitting Decision...</span>
                    </>
                  ) : (
                    <span>Review &amp; Confirm Decision</span>
                  )}
                </Button>
              </>
            ) : null}
          </form>
        </CardContent>
      </Card>

      <ConfirmActionDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmedSubmit}
        isPending={isPending}
        tone={
          selectedDecision === "approved" ? "primary" : "destructive"
        }
        title={
          selectedDecision
            ? `Confirm ${DECISION_UI_META[selectedDecision].label}`
            : "Confirm Decision"
        }
        description={
          selectedDecision === "approved"
            ? `Approve "${propertyTitle}" and mark all 5 checklist criteria passed? Approved listings with available rooms become visible to Seekers.`
            : `Record decision "${selectedDecision ? getVerificationDecisionLabel(selectedDecision) : ""}" for "${propertyTitle}" with your moderation notes?`
        }
        confirmLabel={
          selectedDecision
            ? DECISION_UI_META[selectedDecision].label
            : "Confirm"
        }
      >
        {reviewNotes.trim() ? (
          <div className="rounded-xl border border-border bg-muted/40 p-3 text-xs text-foreground">
            <span className="font-semibold text-muted-foreground">
              Review Notes:
            </span>{" "}
            {reviewNotes.trim()}
          </div>
        ) : null}
      </ConfirmActionDialog>
    </>
  );
}
