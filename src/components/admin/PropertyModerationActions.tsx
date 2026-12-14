"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Archive,
  ArchiveRestore,
  Ban,
  CheckCircle2,
  Eye,
  EyeOff,
} from "lucide-react";
import {
  moderatePropertyLifecycleAction,
  type AdminPropertyModerationOperation,
} from "@/app/admin/actions";
import { ConfirmActionDialog } from "@/components/admin/ConfirmActionDialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { MAX_REVIEW_NOTES_LENGTH, type PropertyLifecycleStatus } from "@/lib/admin/constants";

interface PropertyModerationActionsProps {
  propertyId: string;
  propertyTitle: string;
  status: PropertyLifecycleStatus;
  isAvailable: boolean;
  archivedAt: string | null;
}

interface FeedbackState {
  type: "success" | "error";
  message: string;
}

export function PropertyModerationActions({
  propertyId,
  propertyTitle,
  status,
  isAvailable,
  archivedAt,
}: PropertyModerationActionsProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [pendingDialog, setPendingDialog] =
    useState<AdminPropertyModerationOperation | null>(null);
  const [suspensionReason, setSuspensionReason] = useState("");
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);

  const isArchived = Boolean(archivedAt);
  const isSuspended = status === "suspended";
  const canResumeAvailability = !isArchived && status === "approved" && !isAvailable;
  const canPauseAvailability = !isArchived && isAvailable;

  const openDialog = (operation: AdminPropertyModerationOperation) => {
    setDialogError(null);
    if (operation !== "suspend") {
      setSuspensionReason("");
    }
    setPendingDialog(operation);
  };

  const closeDialog = () => {
    if (isPending) return;
    setPendingDialog(null);
    setDialogError(null);
  };

  const handleConfirm = () => {
    if (!pendingDialog || isPending) return;

    if (pendingDialog === "suspend" && suspensionReason.trim().length < 5) {
      setDialogError(
        "Please enter a suspension reason of at least 5 characters."
      );
      return;
    }

    setDialogError(null);
    setFeedback(null);
    const activeOp = pendingDialog;

    startTransition(async () => {
      const result = await moderatePropertyLifecycleAction({
        propertyId,
        operation: activeOp,
        reason: activeOp === "suspend" ? suspensionReason.trim() : undefined,
      });

      if (!result.ok) {
        const errMessage =
          result.error.fieldErrors?.reason ?? result.error.message;
        setDialogError(errMessage);
        setFeedback({ type: "error", message: errMessage });
        return;
      }

      const successLabel: Record<AdminPropertyModerationOperation, string> = {
        suspend: "Listing suspended and hidden from public search.",
        pause_availability: "Listing availability paused.",
        resume_availability: "Listing availability is live again.",
        archive: "Listing archived cleanly without deleting history.",
        restore: "Listing restored from archive.",
      };

      setPendingDialog(null);
      setSuspensionReason("");
      setFeedback({
        type: "success",
        message: successLabel[activeOp],
      });
      router.refresh();
    });
  };

  const dialogConfig: Record<
    AdminPropertyModerationOperation,
    {
      title: string;
      description: string;
      confirmLabel: string;
      tone: "primary" | "destructive";
    }
  > = {
    suspend: {
      title: `Suspend "${propertyTitle}"?`,
      description:
        "Suspending removes this listing from public discovery, clears verified status, and disables booking availability until reviewed again.",
      confirmLabel: "Suspend Listing",
      tone: "destructive",
    },
    pause_availability: {
      title: `Pause availability for "${propertyTitle}"?`,
      description:
        "Pausing availability keeps the listing record intact while temporarily hiding it from active seeker search results.",
      confirmLabel: "Pause Availability",
      tone: "primary",
    },
    resume_availability: {
      title: `Resume live availability for "${propertyTitle}"?`,
      description:
        "This marks the approved listing as available so seekers can view and send inquiries again.",
      confirmLabel: "Resume Availability",
      tone: "primary",
    },
    archive: {
      title: `Archive "${propertyTitle}"?`,
      description:
        "Archiving preserves inquiries, verification records, and reports while taking the property offline.",
      confirmLabel: "Archive Listing",
      tone: "destructive",
    },
    restore: {
      title: `Restore "${propertyTitle}" from archive?`,
      description:
        "Restoring removes the archive timestamp. Availability remains paused until explicitly enabled on an approved listing.",
      confirmLabel: "Restore Listing",
      tone: "primary",
    },
  };

  const activeConfig = pendingDialog ? dialogConfig[pendingDialog] : null;

  return (
    <Card>
      <CardHeader className="pb-3">
        <h2 className="font-display text-lg font-semibold text-foreground">
          Lifecycle Moderation
        </h2>
        <p className="text-sm text-muted-foreground">
          Control live availability, archive status, or administrative suspension.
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
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{feedback.message}</span>
          </div>
        ) : null}

        <div className="space-y-2.5">
          {canPauseAvailability ? (
            <Button
              type="button"
              variant="outline"
              className="w-full justify-start"
              disabled={isPending}
              onClick={() => openDialog("pause_availability")}
            >
              <EyeOff className="h-4 w-4" aria-hidden="true" />
              <span>Pause Live Availability</span>
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              className="w-full justify-start"
              disabled={isPending || !canResumeAvailability}
              onClick={() => openDialog("resume_availability")}
            >
              <Eye className="h-4 w-4" aria-hidden="true" />
              <span>
                {status !== "approved"
                  ? "Resume Availability (Requires Approval)"
                  : isArchived
                    ? "Resume Availability (Archived)"
                    : "Resume Live Availability"}
              </span>
            </Button>
          )}

          {isArchived ? (
            <Button
              type="button"
              variant="outline"
              className="w-full justify-start"
              disabled={isPending}
              onClick={() => openDialog("restore")}
            >
              <ArchiveRestore className="h-4 w-4" aria-hidden="true" />
              <span>Restore from Archive</span>
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              className="w-full justify-start"
              disabled={isPending}
              onClick={() => openDialog("archive")}
            >
              <Archive className="h-4 w-4" aria-hidden="true" />
              <span>Archive Listing</span>
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            className="w-full justify-start border-red-300 text-red-700 hover:bg-red-50 hover:text-red-800"
            disabled={isPending || isSuspended}
            onClick={() => openDialog("suspend")}
          >
            <Ban className="h-4 w-4" aria-hidden="true" />
            <span>
              {isSuspended ? "Listing Already Suspended" : "Suspend Listing"}
            </span>
          </Button>
        </div>

        <p className="rounded-xl border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
          Verification approvals, change requests, and rejections are handled
          exclusively inside the Verification Workspace so private documents and
          checklists remain audited together.
        </p>
      </CardContent>

      {activeConfig ? (
        <ConfirmActionDialog
          open={Boolean(pendingDialog)}
          onClose={closeDialog}
          onConfirm={handleConfirm}
          title={activeConfig.title}
          description={activeConfig.description}
          confirmLabel={activeConfig.confirmLabel}
          tone={activeConfig.tone}
          isPending={isPending}
        >
          <div className="space-y-3">
            {pendingDialog === "suspend" ? (
              <div className="space-y-1.5">
                <label
                  htmlFor="suspend-property-reason"
                  className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                >
                  Suspension Reason (Required)
                </label>
                <textarea
                  id="suspend-property-reason"
                  value={suspensionReason}
                  onChange={(e) => setSuspensionReason(e.target.value)}
                  rows={3}
                  maxLength={MAX_REVIEW_NOTES_LENGTH}
                  placeholder="Describe why this listing is being suspended..."
                  className="w-full rounded-xl border border-input bg-card px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>
            ) : null}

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
