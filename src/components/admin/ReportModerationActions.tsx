"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { updateReportStatusAction } from "@/app/admin/actions";
import { ConfirmActionDialog } from "@/components/admin/ConfirmActionDialog";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  MAX_REVIEW_NOTES_LENGTH,
  type ReportModerationTargetStatus,
  type ReportStatus,
} from "@/lib/admin/constants";

interface ReportModerationActionsProps {
  reportId: string;
  currentStatus: ReportStatus;
  existingNotes: string | null;
  reviewerDisplayName: string | null;
}

interface ActionFeedback {
  type: "success" | "error";
  message: string;
}

function isNotesRequiredForTarget(target: ReportModerationTargetStatus): boolean {
  return target === "resolved" || target === "dismissed";
}

const REPORT_REASON_TEMPLATES = [
  "Evidence reviewed; the reported concern was not substantiated.",
  "The listing details were corrected after review.",
  "The report requires further owner or property evidence before closure.",
];

export function ReportModerationActions({
  reportId,
  currentStatus,
  existingNotes,
  reviewerDisplayName,
}: ReportModerationActionsProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [pendingTarget, setPendingTarget] =
    useState<ReportModerationTargetStatus | null>(null);
  const [notes, setNotes] = useState(existingNotes ?? "");
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<ActionFeedback | null>(null);

  const isTerminal =
    currentStatus === "resolved" || currentStatus === "dismissed";

  const validTargets: ReportModerationTargetStatus[] =
    currentStatus === "open"
      ? ["under_review", "resolved", "dismissed"]
      : currentStatus === "under_review"
        ? ["resolved", "dismissed"]
        : [];

  const openDialog = (target: ReportModerationTargetStatus) => {
    setDialogError(null);
    setFeedback(null);
    setNotes(existingNotes ?? "");
    setPendingTarget(target);
  };

  const closeDialog = () => {
    if (isPending) return;
    setPendingTarget(null);
    setDialogError(null);
  };

  const handleConfirm = () => {
    if (!pendingTarget || isPending) return;

    const trimmedNotes = notes.trim();
    if (isNotesRequiredForTarget(pendingTarget) && trimmedNotes.length < 5) {
      setDialogError(
        "Moderation notes are required (at least 5 characters) when resolving or dismissing a report."
      );
      return;
    }

    if (trimmedNotes.length > MAX_REVIEW_NOTES_LENGTH) {
      setDialogError(
        `Moderation notes must not exceed ${MAX_REVIEW_NOTES_LENGTH} characters.`
      );
      return;
    }

    const activeTarget = pendingTarget;
    setDialogError(null);
    setFeedback(null);

    startTransition(async () => {
      const result = await updateReportStatusAction({
        reportId,
        expectedStatus: currentStatus,
        status: activeTarget,
        resolutionNotes: trimmedNotes.length > 0 ? trimmedNotes : null,
      });

      if (!result.ok) {
        const errMessage =
          result.error.fieldErrors?.resolutionNotes ??
          result.error.fieldErrors?.status ??
          result.error.message;
        setDialogError(errMessage);
        setFeedback({ type: "error", message: errMessage });
        return;
      }

      const successLabels: Record<ReportModerationTargetStatus, string> = {
        under_review: "Report moved to Under Review.",
        resolved: "Report marked as Resolved.",
        dismissed: "Report marked as Dismissed.",
      };

      setPendingTarget(null);
      setFeedback({
        type: "success",
        message: successLabels[activeTarget],
      });
      router.refresh();
    });
  };

  const dialogConfig: Record<
    ReportModerationTargetStatus,
    {
      title: string;
      description: string;
      confirmLabel: string;
      tone: "primary" | "destructive";
    }
  > = {
    under_review: {
      title: "Move report to Under Review?",
      description:
        "Marks this listing report as actively under investigation by an administrator.",
      confirmLabel: "Mark Under Review",
      tone: "primary",
    },
    resolved: {
      title: "Resolve this listing report?",
      description:
        "Records that administrative review is complete and resolution notes have been logged. Resolved reports cannot revert to open.",
      confirmLabel: "Confirm Resolution",
      tone: "primary",
    },
    dismissed: {
      title: "Dismiss this listing report?",
      description:
        "Closes this report as unsubstantiated or invalid after review. Dismissed reports cannot revert to open.",
      confirmLabel: "Dismiss Report",
      tone: "destructive",
    },
  };

  const activeConfig = pendingTarget ? dialogConfig[pendingTarget] : null;

  return (
    <Card>
      <CardHeader className="pb-3">
        <h2 className="font-display text-lg font-semibold text-foreground">
          Report Moderation
        </h2>
        <p className="text-sm text-muted-foreground">
          {isTerminal
            ? "This report has reached a final moderation outcome."
            : "Update investigation progress or record a final moderation decision."}
        </p>
      </CardHeader>

      <CardContent className="space-y-4">
        {feedback ? (
          <div
            role={feedback.type === "error" ? "alert" : "status"}
            aria-live={feedback.type === "error" ? "assertive" : "polite"}
            className={
              feedback.type === "success"
                ? "flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900"
                : "flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
            }
          >
            {feedback.type === "success" ? (
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
            ) : (
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
            )}
            <span>{feedback.message}</span>
          </div>
        ) : null}

        {isTerminal ? (
          <div className="rounded-xl border border-border bg-muted/40 p-4 text-xs text-muted-foreground">
            <p className="flex items-center gap-1.5 font-semibold text-foreground">
              <ShieldCheck
                className="h-4 w-4 text-primary"
                aria-hidden="true"
              />
              <span>
                Finalized as{" "}
                {currentStatus === "resolved" ? "Resolved" : "Dismissed"}
              </span>
            </p>
            <p className="mt-1">
              {reviewerDisplayName
                ? `Reviewed by ${reviewerDisplayName}. `
                : ""}
              Moderated reports retain an immutable audit trail and cannot
              revert to open status.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {validTargets.includes("under_review") ? (
              <Button
                type="button"
                variant="outline"
                className="w-full justify-start"
                disabled={isPending}
                onClick={() => openDialog("under_review")}
              >
                <Clock className="h-4 w-4" aria-hidden="true" />
                <span>Mark Under Review</span>
              </Button>
            ) : null}

            {validTargets.includes("resolved") ? (
              <Button
                type="button"
                variant="default"
                className="w-full justify-start"
                disabled={isPending}
                onClick={() => openDialog("resolved")}
              >
                <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                <span>Resolve Report</span>
              </Button>
            ) : null}

            {validTargets.includes("dismissed") ? (
              <Button
                type="button"
                variant="outline"
                className="w-full justify-start border-red-300 text-red-700 hover:bg-red-50 hover:text-red-800"
                disabled={isPending}
                onClick={() => openDialog("dismissed")}
              >
                <XCircle className="h-4 w-4" aria-hidden="true" />
                <span>Dismiss Report</span>
              </Button>
            ) : null}
          </div>
        )}

        <p className="rounded-xl border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
          Report status updates only record report investigation and closure.
          Any property suspension must be performed explicitly from the property
          moderation page.
        </p>
      </CardContent>

      {activeConfig && pendingTarget ? (
        <ConfirmActionDialog
          open={Boolean(pendingTarget)}
          onClose={closeDialog}
          onConfirm={handleConfirm}
          title={activeConfig.title}
          description={activeConfig.description}
          confirmLabel={activeConfig.confirmLabel}
          tone={activeConfig.tone}
          isPending={isPending}
        >
          <div className="space-y-3">
            <div className="space-y-1.5">
              <label
                htmlFor="report-moderation-notes"
                className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                {isNotesRequiredForTarget(pendingTarget)
                  ? "Moderation Notes (Required)"
                  : "Investigation Notes (Optional)"}
              </label>
              <textarea
                id="report-moderation-notes"
                value={notes}
                onChange={(e) => {
                  setNotes(e.target.value);
                  if (dialogError) setDialogError(null);
                }}
                rows={4}
                maxLength={MAX_REVIEW_NOTES_LENGTH}
                placeholder={
                  isNotesRequiredForTarget(pendingTarget)
                    ? "Summarize findings and the justification for this decision (min 5 characters)..."
                    : "Optional notes while investigating this report..."
                }
                className="w-full rounded-xl border border-input bg-card px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <div className="flex flex-wrap gap-1.5">
                {REPORT_REASON_TEMPLATES.map((template) => (
                  <button
                    key={template}
                    type="button"
                    onClick={() => {
                      setNotes(template);
                      setDialogError(null);
                    }}
                    className="rounded-lg border border-border bg-background px-2.5 py-1 text-[11px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    Use template
                  </button>
                ))}
              </div>
              <div className="flex justify-between text-[11px] text-muted-foreground">
                <span>
                  {isNotesRequiredForTarget(pendingTarget)
                    ? "Minimum 5 characters required."
                    : "Optional for Under Review."}
                </span>
                <span>
                  {notes.trim().length} / {MAX_REVIEW_NOTES_LENGTH}
                </span>
              </div>
            </div>

            {dialogError ? (
              <p
                role="alert"
                className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
              >
                {dialogError}
              </p>
            ) : null}
          </div>
        </ConfirmActionDialog>
      ) : null}
    </Card>
  );
}
