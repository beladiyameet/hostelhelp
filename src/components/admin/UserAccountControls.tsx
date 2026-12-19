"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BadgeCheck,
  CheckCircle2,
  Lock,
  ShieldOff,
  UserCheck,
  UserX,
} from "lucide-react";
import {
  reactivateUserAccountAction,
  suspendUserAccountAction,
  updateVerifiedOwnerStatusAction,
} from "@/app/admin/actions";
import { ConfirmActionDialog } from "@/components/admin/ConfirmActionDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import type { AdminActionError, UserAccountRole } from "@/lib/admin/constants";

type AccountDialogOperation =
  | "suspend"
  | "reactivate"
  | "grant_verified_owner"
  | "revoke_verified_owner";

interface UserAccountControlsProps {
  userId: string;
  displayName: string;
  role: UserAccountRole;
  isActive: boolean;
  isVerifiedOwner: boolean;
  currentAdminId: string;
  variant?: "compact" | "panel";
}

interface ActionBannerState {
  type: "success" | "error" | "partial";
  message: string;
  partialDetail?: string;
}

function buildPartialDetail(error: AdminActionError): string | undefined {
  if (error.code !== "PARTIAL_FAILURE" || !error.partialData) {
    return undefined;
  }
  const pd = error.partialData;
  if (pd.dbSuspended === true && pd.authBanned === false) {
    return "Database profile status is Suspended, while Supabase Auth session ban failed. Retry or revoke sessions directly.";
  }
  return undefined;
}

export function UserAccountControls({
  userId,
  displayName,
  role,
  isActive,
  isVerifiedOwner,
  currentAdminId,
  variant = "panel",
}: UserAccountControlsProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [pendingDialog, setPendingDialog] =
    useState<AccountDialogOperation | null>(null);
  const [reason, setReason] = useState("");
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [banner, setBanner] = useState<ActionBannerState | null>(null);

  const isSelf = userId === currentAdminId;
  const isOwner = role === "owner";

  const closeDialog = () => {
    if (isPending) return;
    setPendingDialog(null);
    setDialogError(null);
  };

  const openDialog = (op: AccountDialogOperation) => {
    setDialogError(null);
    setBanner(null);
    setReason("");
    setPendingDialog(op);
  };

  const reasonField = pendingDialog === "suspend" ? (
    <label className="block text-sm font-medium">Internal reason for suspension
      <textarea required minLength={5} maxLength={500} disabled={isPending} aria-invalid={Boolean(dialogError)} value={reason}
        onChange={e => setReason(e.target.value)} rows={3}
        className="mt-2 block w-full rounded-xl border border-border bg-background p-3"
        placeholder="Explain the decision in 5–500 characters" />
    </label>
  ) : null;

  const handleConfirm = () => {
    if (!pendingDialog || isPending) return;
    if (pendingDialog === "suspend" && reason.trim().length < 5) {
      setDialogError("Enter a reason of at least 5 characters.");
      return;
    }
    const activeOp = pendingDialog;
    setDialogError(null);

    startTransition(async () => {
      if (activeOp === "suspend") {
        const res = await suspendUserAccountAction({ targetUserId: userId, reason, confirmed: true });
        if (!res.ok) {
          const partialDetail = buildPartialDetail(res.error);
          setDialogError(res.error.message);
          setBanner({
            type: res.error.code === "PARTIAL_FAILURE" ? "partial" : "error",
            message: res.error.message,
            partialDetail,
          });
          if (res.error.code === "PARTIAL_FAILURE") {
            setPendingDialog(null);
            router.refresh();
          }
          return;
        }
        setPendingDialog(null);
        setBanner({
          type: "success",
          message: `${displayName}'s account has been suspended and Auth access disabled.`,
        });
        router.refresh();
        return;
      }

      if (activeOp === "reactivate") {
        const res = await reactivateUserAccountAction({ targetUserId: userId });
        if (!res.ok) {
          const partialDetail = buildPartialDetail(res.error);
          setDialogError(res.error.message);
          setBanner({
            type: res.error.code === "PARTIAL_FAILURE" ? "partial" : "error",
            message: res.error.message,
            partialDetail,
          });
          if (res.error.code === "PARTIAL_FAILURE") {
            setPendingDialog(null);
            router.refresh();
          }
          return;
        }
        setPendingDialog(null);
        setBanner({
          type: "success",
          message: `${displayName}'s account has been reactivated.`,
        });
        router.refresh();
        return;
      }

      const nextVerified = activeOp === "grant_verified_owner";
      const res = await updateVerifiedOwnerStatusAction({
        targetUserId: userId,
        isVerifiedOwner: nextVerified,
      });

      if (!res.ok) {
        setDialogError(res.error.message);
        setBanner({ type: "error", message: res.error.message });
        return;
      }

      setPendingDialog(null);
      setBanner({
        type: "success",
        message: nextVerified
          ? `${displayName} is now marked as a Verified Owner.`
          : `Verified Owner badge removed from ${displayName}.`,
      });
      router.refresh();
    });
  };

  const dialogMetadata: Record<
    AccountDialogOperation,
    {
      title: string;
      description: string;
      confirmLabel: string;
      tone: "primary" | "destructive";
    }
  > = {
    suspend: {
      title: `Suspend ${displayName}'s account?`,
      description:
        "Suspending disables their HostelHelp profile and bans active Supabase Auth sessions so they cannot sign in or submit inquiries/listings.",
      confirmLabel: "Suspend Account",
      tone: "destructive",
    },
    reactivate: {
      title: `Reactivate ${displayName}'s account?`,
      description:
        "Restores account access. The user must sign in again. Individually suspended listings stay suspended.",
      confirmLabel: "Reactivate Account",
      tone: "primary",
    },
    grant_verified_owner: {
      title: `Grant Verified Owner badge to ${displayName}?`,
      description:
        "Grants the platform Verified Owner status synced across their public host profile and listings.",
      confirmLabel: "Grant Verified Owner",
      tone: "primary",
    },
    revoke_verified_owner: {
      title: `Revoke Verified Owner badge from ${displayName}?`,
      description:
        "Removes the Verified Owner trust badge from their public host profile while keeping their account role intact.",
      confirmLabel: "Revoke Badge",
      tone: "destructive",
    },
  };

  const activeDialog = pendingDialog ? dialogMetadata[pendingDialog] : null;

  const feedbackBox = banner ? (
    <div
      role={banner.type === "error" ? "alert" : "status"}
      aria-live={banner.type === "error" ? "assertive" : "polite"}
      className={
        banner.type === "success"
          ? "flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900"
          : banner.type === "partial"
            ? "space-y-1 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950"
            : "flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
      }
    >
      <div className="flex items-start gap-2">
        {banner.type === "success" ? (
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        ) : (
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        )}
        <span className="font-medium">{banner.message}</span>
      </div>
      {banner.partialDetail ? (
        <p className="pl-6 text-[11px] opacity-90">{banner.partialDetail}</p>
      ) : null}
    </div>
  ) : null;

  if (variant === "compact") {
    return (
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          {isOwner ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isPending}
              onClick={() =>
                openDialog(
                  isVerifiedOwner
                    ? "revoke_verified_owner"
                    : "grant_verified_owner"
                )
              }
            >
              {isVerifiedOwner ? (
                <>
                  <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Unverify Owner</span>
                </>
              ) : (
                <>
                  <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Verify Owner</span>
                </>
              )}
            </Button>
          ) : null}

          {isSelf ? (
            <Badge variant="outline" className="gap-1 py-1">
              <Lock className="h-3 w-3" aria-hidden="true" />
              <span>Your Account</span>
            </Badge>
          ) : isActive ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="border-red-300 text-red-700 hover:bg-red-50 hover:text-red-800"
              disabled={isPending}
              onClick={() => openDialog("suspend")}
            >
              <UserX className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Suspend</span>
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={isPending}
              onClick={() => openDialog("reactivate")}
            >
              <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reactivate</span>
            </Button>
          )}
        </div>

        {feedbackBox}

        {activeDialog ? (
          <ConfirmActionDialog
            open={Boolean(pendingDialog)}
            onClose={closeDialog}
            onConfirm={handleConfirm}
            title={activeDialog.title}
            description={activeDialog.description}
            confirmLabel={activeDialog.confirmLabel}
            tone={activeDialog.tone}
            isPending={isPending}
          >
            {reasonField}
            {dialogError ? (
              <p
                role="alert"
                className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
              >
                {dialogError}
              </p>
            ) : null}
          </ConfirmActionDialog>
        ) : null}
      </div>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <h2 className="font-display text-lg font-semibold text-foreground">
          Account Controls
        </h2>
        <p className="text-sm text-muted-foreground">
          Manage platform access status and owner trust badges safely.
        </p>
      </CardHeader>

      <CardContent className="space-y-4">
        {feedbackBox}

        {isOwner ? (
          <Button
            type="button"
            variant={isVerifiedOwner ? "outline" : "secondary"}
            className="w-full justify-start"
            disabled={isPending}
            onClick={() =>
              openDialog(
                isVerifiedOwner
                  ? "revoke_verified_owner"
                  : "grant_verified_owner"
              )
            }
          >
            {isVerifiedOwner ? (
              <>
                <ShieldOff className="h-4 w-4" aria-hidden="true" />
                <span>Revoke Verified Owner Badge</span>
              </>
            ) : (
              <>
                <BadgeCheck className="h-4 w-4" aria-hidden="true" />
                <span>Grant Verified Owner Badge</span>
              </>
            )}
          </Button>
        ) : null}

        {isSelf ? (
          <div className="rounded-xl border border-border bg-muted/40 p-3.5 text-xs text-muted-foreground">
            <p className="flex items-center gap-1.5 font-semibold text-foreground">
              <Lock className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              Self-Protection Active
            </p>
            <p className="mt-1">
              You cannot suspend, deactivate, or escalate the role of your own
              signed-in administrator account.
            </p>
          </div>
        ) : isActive ? (
          <Button
            type="button"
            variant="outline"
            className="w-full justify-start border-red-300 text-red-700 hover:bg-red-50 hover:text-red-800"
            disabled={isPending}
            onClick={() => openDialog("suspend")}
          >
            <UserX className="h-4 w-4" aria-hidden="true" />
            <span>Suspend Account</span>
          </Button>
        ) : (
          <Button
            type="button"
            variant="secondary"
            className="w-full justify-start"
            disabled={isPending}
            onClick={() => openDialog("reactivate")}
          >
            <UserCheck className="h-4 w-4" aria-hidden="true" />
            <span>Reactivate Account</span>
          </Button>
        )}

        <p className="rounded-xl border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
          Role promotion/escalation and authentication secrets are locked out of
          the admin UI by platform security policy.
        </p>
      </CardContent>

      {activeDialog ? (
        <ConfirmActionDialog
          open={Boolean(pendingDialog)}
          onClose={closeDialog}
          onConfirm={handleConfirm}
          title={activeDialog.title}
          description={activeDialog.description}
          confirmLabel={activeDialog.confirmLabel}
          tone={activeDialog.tone}
          isPending={isPending}
        >
          {reasonField}
            {dialogError ? (
            <p
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              {dialogError}
            </p>
          ) : null}
        </ConfirmActionDialog>
      ) : null}
    </Card>
  );
}
