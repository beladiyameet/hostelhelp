"use client";

import { useActionState } from "react";
import { LogOut, Plus, ShieldAlert, Smartphone, Trash2 } from "lucide-react";
import { enroll, confirmEnrollment, removeFactor, revokeSessions } from "./actions";

export function SettingsControls({
  factors,
}: {
  factors: { id: string; status: string }[];
}) {
  const [setup, start, starting] = useActionState(enroll, {});
  const [activation, confirm, confirming] = useActionState(confirmEnrollment, {});
  const [removal, remove, removing] = useActionState(removeFactor, {});
  const [sessions, revoke, revoking] = useActionState(revokeSessions, {});

  const hasVerified = factors.some((f) => f.status === "verified");

  return (
    <div className="grid gap-6">
      <section
        className="hh-fade-up space-y-4 rounded-2xl border border-border bg-card p-5 shadow-xs transition-shadow hover:shadow-sm sm:p-6"
        style={{ animationDelay: "60ms" }}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
              <Smartphone className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-foreground">
                Authenticator app
              </h2>
              <p className="mt-0.5 max-w-xl text-sm text-muted-foreground">
                Keep your authenticator recovery options available. If you lose your only factor, contact HostelHelp support for account recovery.
              </p>
            </div>
          </div>
          <span
            className={
              hasVerified
                ? "inline-flex items-center gap-1.5 rounded-full bg-success px-2.5 py-0.5 text-xs font-semibold text-success-foreground"
                : "inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground"
            }
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                hasVerified ? "bg-success-foreground" : "bg-muted-foreground"
              }`}
              aria-hidden="true"
            />
            {hasVerified ? "Enabled" : "Not enabled"}
          </span>
        </div>

        {factors.length > 0 ? (
          <div className="divide-y divide-border/80 rounded-xl border border-border/80 bg-background/50">
            {factors.map((f) => (
              <form
                key={f.id}
                action={remove}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <input type="hidden" name="id" value={f.id} />
                <div className="flex items-center gap-2.5 text-sm">
                  <span className="font-medium text-foreground">
                    Authenticator
                  </span>
                  <span
                    className={
                      f.status === "verified"
                        ? "rounded-full bg-success px-2 py-0.5 text-xs font-semibold capitalize text-success-foreground"
                        : "rounded-full bg-warning px-2 py-0.5 text-xs font-semibold capitalize text-warning-foreground"
                    }
                  >
                    {f.status}
                  </span>
                </div>
                <button
                  disabled={removing}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-error-foreground/30 hover:bg-error hover:text-error-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Remove</span>
                </button>
              </form>
            ))}
          </div>
        ) : null}

        {removal.error ? (
          <p
            role="alert"
            className="rounded-xl border border-error-foreground/20 bg-error px-3.5 py-2.5 text-sm font-medium text-error-foreground"
          >
            {removal.error}
          </p>
        ) : null}

        {!setup.id ? (
          <form action={start} className="pt-1">
            <button
              disabled={starting}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-xs transition-all hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{starting ? "Starting setup…" : "Add authenticator"}</span>
            </button>
          </form>
        ) : null}

        {setup.error ? (
          <p
            role="alert"
            className="rounded-xl border border-error-foreground/20 bg-error px-3.5 py-2.5 text-sm font-medium text-error-foreground"
          >
            {setup.error}
          </p>
        ) : null}

        {setup.id ? (
          <form
            action={confirm}
            className="grid gap-4 rounded-xl border border-border bg-background/60 p-4"
          >
            <input type="hidden" name="id" value={setup.id} />
            <div className="flex flex-wrap items-start gap-5">
              {setup.qr?.startsWith("data:image/svg+xml;utf-8,") ? (
                <div className="rounded-xl border border-border bg-card p-2 shadow-xs">
                  {/* Supabase returns a provider-generated SVG data image. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    width={176}
                    height={176}
                    src={setup.qr}
                    alt="Scan with your authenticator app"
                    className="block rounded-lg"
                  />
                </div>
              ) : null}
              <div className="grid min-w-0 flex-1 gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Manual setup key
                  </p>
                  <code className="mt-1 inline-block break-all rounded-lg border border-border bg-card px-2.5 py-1.5 font-mono text-xs text-foreground">
                    {setup.secret}
                  </code>
                </div>
                <label className="grid gap-1.5 text-sm font-medium text-foreground">
                  Six-digit code
                  <input
                    name="code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6}"
                    placeholder="123456"
                    required
                    className="w-full max-w-48 rounded-lg border border-control-border/50 bg-card px-3 py-2 font-mono text-sm tracking-widest text-foreground transition-colors focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </label>
                <button
                  className="inline-flex w-fit cursor-pointer items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-xs transition-all hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
                  disabled={confirming}
                >
                  {confirming ? "Verifying…" : "Verify authenticator"}
                </button>
              </div>
            </div>
            {activation.error ? (
              <p
                role="alert"
                className="rounded-xl border border-error-foreground/20 bg-error px-3.5 py-2.5 text-sm font-medium text-error-foreground"
              >
                {activation.error}
              </p>
            ) : null}
          </form>
        ) : null}
      </section>

      <section
        className="hh-fade-up rounded-2xl border border-border bg-card p-5 shadow-xs transition-shadow hover:shadow-sm sm:p-6"
        style={{ animationDelay: "90ms" }}
      >
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-warm-accent text-terracotta">
            <ShieldAlert className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Session controls
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Sign out of this device, other active devices, or all sessions at once.
            </p>
          </div>
        </div>

        <form action={revoke} className="mt-4 flex flex-wrap gap-2.5">
          {(
            [
              ["local", "End current session"],
              ["others", "End other sessions"],
              ["global", "End all sessions"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              name="scope"
              value={key}
              disabled={revoking}
              className={
                key === "global"
                  ? "inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-error-foreground/25 bg-card px-3.5 py-2 text-sm font-medium text-error-foreground transition-colors hover:bg-error focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                  : "inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 text-sm font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
              }
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </form>

        {sessions.error ? (
          <p
            role="alert"
            className="mt-3 rounded-xl border border-error-foreground/20 bg-error px-3.5 py-2.5 text-sm font-medium text-error-foreground"
          >
            {sessions.error}
          </p>
        ) : null}
      </section>
    </div>
  );
}
