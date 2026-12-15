"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { updateSupportTicketStatusAction } from "@/app/support/actions";
import { Button } from "@/components/ui/button";
import {
  SUPPORT_STATUS_META,
  SUPPORT_TICKET_STATUSES,
  type SupportTicketStatus,
} from "@/lib/support/constants";

interface AdminSupportStatusControlsProps {
  ticketId: string;
  currentStatus: SupportTicketStatus;
}

export function AdminSupportStatusControls({
  ticketId,
  currentStatus,
}: AdminSupportStatusControlsProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [pendingTarget, setPendingTarget] =
    useState<SupportTicketStatus | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleStatusChange = (targetStatus: SupportTicketStatus) => {
    if (isPending || targetStatus === currentStatus) return;

    setErrorMsg(null);
    setSuccessMsg(null);
    setPendingTarget(targetStatus);

    startTransition(async () => {
      try {
        const res = await updateSupportTicketStatusAction({
          ticketId,
          status: targetStatus,
        });
        if (!res.ok) {
          setErrorMsg(res.error.message);
          return;
        }

        setSuccessMsg(
          `Ticket marked as ${SUPPORT_STATUS_META[res.data.status].label}.`
        );
        router.refresh();
      } catch {
        setErrorMsg("Unable to update ticket status right now.");
      } finally {
        setPendingTarget(null);
      }
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2" aria-busy={isPending}>
        {SUPPORT_TICKET_STATUSES.map((statusOption) => {
          const isCurrent = statusOption === currentStatus;
          const isUpdatingThis = isPending && pendingTarget === statusOption;

          return (
            <Button
              key={statusOption}
              type="button"
              size="sm"
              variant={isCurrent ? "default" : "outline"}
              disabled={isPending || isCurrent}
              onClick={() => handleStatusChange(statusOption)}
            >
              {isUpdatingThis ? (
                <>
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    aria-hidden="true"
                  />
                  <span>Updating...</span>
                </>
              ) : (
                <span>{SUPPORT_STATUS_META[statusOption].label}</span>
              )}
            </Button>
          );
        })}
      </div>

      {errorMsg ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-900"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-red-700"
            aria-hidden="true"
          />
          <span>{errorMsg}</span>
        </div>
      ) : null}

      {successMsg ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-900"
        >
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
            aria-hidden="true"
          />
          <span>{successMsg}</span>
        </div>
      ) : null}
    </div>
  );
}
