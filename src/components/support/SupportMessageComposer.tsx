"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Info,
  Loader2,
  Send,
} from "lucide-react";
import { replySupportTicketAction } from "@/app/support/actions";
import { Button } from "@/components/ui/button";
import {
  MAX_SUPPORT_MESSAGE_LENGTH,
  type SupportTicketStatus,
} from "@/lib/support/constants";
import { validateSupportReplyInput } from "@/lib/support/validation";

interface SupportMessageComposerProps {
  ticketId: string;
  ticketStatus: SupportTicketStatus;
  viewerRole: "seeker" | "owner" | "admin";
}

export function SupportMessageComposer({
  ticketId,
  ticketStatus,
  viewerRole,
}: SupportMessageComposerProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [body, setBody] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const isAdmin = viewerRole === "admin";
  const showReopenNotice = !isAdmin && ticketStatus === "resolved";

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isPending) return;

    setErrorMsg(null);
    setSuccessMsg(null);

    const check = validateSupportReplyInput({ ticketId, body });
    if (!check.valid) {
      setErrorMsg(check.message);
      return;
    }

    startTransition(async () => {
      try {
        const res = await replySupportTicketAction(check.data);
        if (!res.ok) {
          setErrorMsg(res.error.message);
          return;
        }

        setBody("");
        setSuccessMsg(
          res.data.reopened
            ? "Reply sent and ticket reopened for HostelHelp Support."
            : "Reply sent."
        );
        router.refresh();
      } catch {
        setErrorMsg("Unable to send your reply right now. Please try again.");
      }
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      aria-busy={isPending}
      className="space-y-3"
      noValidate
    >
      {showReopenNotice ? (
        <div
          role="note"
          className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/75 p-3 text-xs text-amber-950"
        >
          <Info
            className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
            aria-hidden="true"
          />
          <span>
            This ticket is currently marked <strong>Resolved</strong>. Sending a
            reply will automatically reopen it as <strong>Open</strong> for our
            support team.
          </span>
        </div>
      ) : null}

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

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor={`support-reply-${ticketId}`}
            className="text-sm font-semibold text-foreground"
          >
            {isAdmin ? "Reply as HostelHelp Support" : "Add a Reply"}
          </label>
          <span className="text-xs text-muted-foreground tabular-nums">
            {body.trim().length} / {MAX_SUPPORT_MESSAGE_LENGTH}
          </span>
        </div>
        <textarea
          id={`support-reply-${ticketId}`}
          name="body"
          rows={4}
          maxLength={MAX_SUPPORT_MESSAGE_LENGTH}
          disabled={isPending}
          value={body}
          onChange={(event) => {
            setBody(event.target.value);
            if (errorMsg) setErrorMsg(null);
            if (successMsg) setSuccessMsg(null);
          }}
          aria-invalid={Boolean(errorMsg)}
          placeholder={
            isAdmin
              ? "Write a clear, helpful response for the user..."
              : "Share an update or ask a follow-up question..."
          }
          className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
        />
      </div>

      <div className="flex justify-end">
        <Button type="submit" size="sm" disabled={isPending} aria-busy={isPending}>
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Sending...</span>
            </>
          ) : (
            <>
              <Send className="h-4 w-4" aria-hidden="true" />
              <span>
                {showReopenNotice ? "Reply & Reopen Ticket" : "Send Reply"}
              </span>
            </>
          )}
        </Button>
      </div>
    </form>
  );
}
