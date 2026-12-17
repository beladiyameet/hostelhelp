"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, RotateCcw } from "lucide-react";

const CHECKLIST_ITEMS = [
  "Inspect the actual room.",
  "Confirm monthly rent and deposit.",
  "Check electricity and water charges.",
  "Confirm food and meal arrangements.",
  "Check Wi-Fi and study facilities.",
  "Confirm entry timings and house rules.",
  "Check deposit refund conditions.",
  "Request a written agreement and payment receipt.",
] as const;

export function PropertyVisitChecklist({ propertyId }: { propertyId: string }) {
  const [completed, setCompleted] = useState<boolean[]>(() =>
    CHECKLIST_ITEMS.map(() => false)
  );
  const [storageAvailable, setStorageAvailable] = useState(true);
  const storageKey = `hostelhelp:visit-checklist:${propertyId}`;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = window.sessionStorage.getItem(storageKey);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (
            Array.isArray(parsed) &&
            parsed.length === CHECKLIST_ITEMS.length &&
            parsed.every((item) => typeof item === "boolean")
          ) {
            setCompleted(parsed);
          }
        }
      } catch {
        setStorageAvailable(false);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [storageKey]);

  const updateCompleted = (next: boolean[]) => {
    setCompleted(next);
    try {
      window.sessionStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      setStorageAvailable(false);
    }
  };

  const completedCount = completed.filter(Boolean).length;

  return (
    <details id="visit-checklist" className="group rounded-2xl border border-border bg-card p-5 sm:p-6">
      <summary className="cursor-pointer list-none">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-lg font-bold text-foreground">Before you move in</p>
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
              {completedCount} of {CHECKLIST_ITEMS.length} checks completed
            </p>
          </div>
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border text-sm font-bold text-primary transition-transform group-open:rotate-45">
            +
          </span>
        </div>
      </summary>

      <div className="mt-4 border-t border-border pt-4">
        <div className="space-y-2">
          {CHECKLIST_ITEMS.map((item, index) => (
            <label
              key={item}
              className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl px-2 py-2 text-sm text-foreground hover:bg-muted/40"
            >
              <input
                type="checkbox"
                checked={completed[index] ?? false}
                onChange={(event) => {
                  const next = [...completed];
                  next[index] = event.target.checked;
                  updateCompleted(next);
                }}
                className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
              />
              <span>{item}</span>
            </label>
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => updateCompleted(CHECKLIST_ITEMS.map(() => false))}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-semibold text-muted-foreground hover:text-foreground focus-visible:hh-keyboard-focus"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset
          </button>
          {completedCount === CHECKLIST_ITEMS.length && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Ready to discuss
            </span>
          )}
        </div>
        {!storageAvailable && (
          <p className="mt-2 text-xs text-muted-foreground" role="status">
            Session progress may not be saved in this browser.
          </p>
        )}
      </div>
    </details>
  );
}
