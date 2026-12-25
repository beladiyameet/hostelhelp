"use client";

import { useRef } from "react";
import { AlertTriangle, X } from "lucide-react";
import { useAccessibleDialog } from "@/components/admin/useAccessibleDialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const actionClassName = "h-auto min-h-11 w-full min-w-0 max-w-full whitespace-normal py-2 text-center sm:w-auto";

interface ConfirmActionDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "primary" | "destructive";
  isPending?: boolean;
  children?: React.ReactNode;
}

/**
 * Accessible confirmation modal for sensitive Admin moderation actions.
 */
export function ConfirmActionDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "primary",
  isPending = false,
  children,
}: ConfirmActionDialogProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const cancelButtonRef = useRef<HTMLButtonElement | null>(null);

  useAccessibleDialog({
    open,
    containerRef: dialogRef,
    onClose,
    closeDisabled: isPending,
    getInitialFocus: () =>
      bodyRef.current?.querySelector<HTMLElement>(
        "textarea:not([disabled]), input:not([disabled]), select:not([disabled])"
      ) ?? cancelButtonRef.current,
  });

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/45 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-action-title"
      aria-describedby="confirm-action-description"
      onClick={() => {
        if (!isPending) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="hh-dialog-in max-h-[calc(100dvh-2rem)] w-full min-w-0 max-w-md overflow-y-auto overscroll-contain rounded-2xl border border-border bg-card p-4 text-left whitespace-normal wrap-anywhere shadow-xl focus:outline-none sm:p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <span
              className={
                tone === "destructive"
                  ? "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-700"
                  : "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary"
              }
              aria-hidden="true"
            >
              <AlertTriangle className="h-4 w-4" />
            </span>
            <h2
              id="confirm-action-title"
              className="min-w-0 self-center text-lg font-bold text-foreground"
            >
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            aria-label="Close dialog"
            className="shrink-0 rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p
          id="confirm-action-description"
          className="mt-3 text-sm leading-relaxed text-muted-foreground"
        >
          {description}
        </p>

        {children ? (
          <div ref={bodyRef} className="mt-4 min-w-0">
            {children}
          </div>
        ) : null}

        <div className="mt-6 flex flex-wrap justify-end gap-2.5">
          <Button
            ref={cancelButtonRef}
            type="button"
            variant="outline"
            className={actionClassName}
            onClick={onClose}
            disabled={isPending}
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant="default"
            className={cn(
              actionClassName,
              tone === "destructive" && "bg-red-700 text-white hover:bg-red-800"
            )}
            onClick={onConfirm}
            disabled={isPending}
            aria-busy={isPending}
          >
            {isPending ? "Processing..." : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
