"use client";

import { useEffect, useRef } from "react";
import { Info, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface PhaseNoticeContent {
  title: string;
  badge: string;
  description: string;
  highlights: string[];
}

interface PhaseNoticeDialogProps {
  notice: PhaseNoticeContent | null;
  onClose: () => void;
}

/**
 * Accessible preview dialog used in Phase 1 so navigation actions (Login, Register,
 * List Your Property, Sample Inquiry) respond transparently without fake backend state.
 */
export function PhaseNoticeDialog({ notice, onClose }: PhaseNoticeDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!notice || !dialog) return;
    const previous = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, [notice]);

  if (!notice) return null;

  return (
    <dialog ref={ref} aria-labelledby="phase-notice-title"
      className="m-auto max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-md overflow-y-auto rounded-2xl border border-border bg-card text-foreground shadow-xl backdrop:bg-black/45"
      onCancel={onClose} onClick={e=>{if(e.target===e.currentTarget)onClose();}}>
      <div className="p-5 [overflow-wrap:anywhere]">
        <div className="flex items-start justify-between gap-4">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground">
            <Info className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{notice.badge}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid size-11 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
            aria-label="Close dialog"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <h3
          id="phase-notice-title"
          className="mt-4 text-xl font-bold text-foreground"
        >
          {notice.title}
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {notice.description}
        </p>

        <ul className="mt-4 space-y-2 rounded-xl bg-muted/60 p-4 text-sm text-foreground">
          {notice.highlights.map((item) => (
            <li key={item} className="flex items-start gap-2">
              <span
                className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
                aria-hidden="true"
              />
              <span>{item}</span>
            </li>
          ))}
        </ul>

        <div className="mt-6 flex justify-end">
          <Button type="button" onClick={onClose}>
            Got it
          </Button>
        </div>
      </div>
    </dialog>
  );
}

