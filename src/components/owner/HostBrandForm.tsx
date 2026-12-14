"use client";

import { useActionState, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, Save } from "lucide-react";
import {
  updateHostDisplayNameAction,
  type OwnerActionState,
} from "@/app/owner/actions";
import { Button } from "@/components/ui/button";

const INITIAL_STATE: OwnerActionState = { status: "idle" };

interface HostBrandFormProps {
  initialHostDisplayName: string | null;
}

/**
 * Inline form allowing owners to set or update public_profiles.host_display_name
 * (required by database trigger before submitting any property for review).
 */
export function HostBrandForm({ initialHostDisplayName }: HostBrandFormProps) {
  const [state, formAction, isPending] = useActionState(
    updateHostDisplayNameAction,
    INITIAL_STATE
  );
  const [hostName, setHostName] = useState(initialHostDisplayName ?? "");

  const hasError = state.status === "error" && Boolean(state.message);
  const hasSuccess = state.status === "success" && Boolean(state.message);
  const describedBy = hasError
    ? "owner-host-brand-error"
    : hasSuccess
      ? "owner-host-brand-success"
      : undefined;

  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (isPending) {
          e.preventDefault();
        }
      }}
      className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 shadow-xs sm:flex-row sm:items-end sm:justify-between"
    >
      <div className="flex-1 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <label
            htmlFor="owner-host-brand"
            className="text-sm font-semibold text-foreground"
          >
            Host / Residency Brand Name
          </label>
          {!initialHostDisplayName ? (
            <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
              Required before submission
            </span>
          ) : null}
        </div>
        <p className="text-xs text-muted-foreground">
          Displayed publicly alongside your approved listings (minimum 2 characters).
        </p>
        <input
          id="owner-host-brand"
          name="hostDisplayName"
          type="text"
          required
          minLength={2}
          maxLength={80}
          value={hostName}
          onChange={(e) => setHostName(e.target.value)}
          aria-invalid={hasError ? true : undefined}
          aria-describedby={describedBy}
          placeholder="e.g. Scholars Residency Group"
          className="h-10 w-full max-w-md rounded-xl border border-input bg-background px-3.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />

        {hasError ? (
          <p
            id="owner-host-brand-error"
            role="alert"
            className="flex items-center gap-1.5 text-xs font-medium text-red-700"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{state.message}</span>
          </p>
        ) : null}

        {hasSuccess ? (
          <p
            id="owner-host-brand-success"
            role="status"
            aria-live="polite"
            className="flex items-center gap-1.5 text-xs font-medium text-emerald-700"
          >
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{state.message}</span>
          </p>
        ) : null}
      </div>

      <Button
        type="submit"
        variant="outline"
        size="sm"
        disabled={isPending}
        aria-busy={isPending}
      >
        {isPending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Saving...</span>
          </>
        ) : (
          <>
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>Save Brand Name</span>
          </>
        )}
      </Button>
    </form>
  );
}
