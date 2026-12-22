import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  History,
  KeyRound,
  Laptop,
  LogIn,
  ShieldCheck,
} from "lucide-react";
import { requireAuth, getDashboardPathForRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { SettingsControls } from "./SettingsControls";

const date = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

const historyMeta: Record<
  string,
  { label: string; badgeClass: string; Icon: typeof LogIn }
> = {
  "auth.login_succeeded": {
    label: "Signed in",
    badgeClass: "bg-success text-success-foreground",
    Icon: LogIn,
  },
  "auth.password_changed": {
    label: "Password changed",
    badgeClass: "bg-info text-info-foreground",
    Icon: KeyRound,
  },
  "auth.recovery_verified": {
    label: "Recovery verified",
    badgeClass: "bg-warning text-warning-foreground",
    Icon: ShieldCheck,
  },
};

async function Content() {
  const user = await requireAuth("/account/security");
  const api = await createClient();
  const [factors, sessions, history] = await Promise.all([
    api.auth.mfa.listFactors(),
    api.rpc("account_session_summary"),
    api.rpc("personal_login_history"),
  ]);

  const totpFactors = factors.error
    ? []
    : factors.data.all
        .filter((f) => f.factor_type === "totp")
        .map(({ id, status }) => ({ id, status }));

  return (
    <main className="mx-auto grid w-full max-w-3xl gap-6 px-4 py-8 sm:px-6 sm:py-10">
      <header className="hh-fade-up space-y-4">
        <Link
          className="inline-flex w-fit items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-medium text-primary transition-colors hover:bg-secondary/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          href={getDashboardPathForRole(user.role)}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to dashboard</span>
        </Link>

        <div className="flex items-start gap-3.5">
          <span className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-secondary text-primary shadow-xs">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="hh-page-eyebrow">Security Settings</p>
            <h1 className="hh-page-title mt-0.5">Account security</h1>
            <p className="hh-page-subtitle mt-1">
              Manage your authenticator app, review active sessions, and check recent sign-in activity.
            </p>
          </div>
        </div>
      </header>

      {factors.error ? (
        <p
          role="alert"
          className="hh-fade-up rounded-2xl border border-error-foreground/20 bg-error px-4 py-3 text-sm font-medium text-error-foreground"
        >
          Authenticator settings are unavailable.
        </p>
      ) : (
        <SettingsControls factors={totpFactors} />
      )}

      <section
        className="hh-fade-up rounded-2xl border border-border bg-card p-5 shadow-xs transition-shadow hover:shadow-sm sm:p-6"
        style={{ animationDelay: "120ms" }}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-info text-info-foreground">
              <Laptop className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-foreground">
                Recent sessions
              </h2>
              <p className="mt-0.5 text-sm text-muted-foreground">
                Session times come from Supabase. Up to 30 sessions are shown. Other services may honor a revoked token until it expires.
              </p>
            </div>
          </div>
          {!sessions.error && sessions.data?.length ? (
            <span className="inline-flex items-center rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold tabular-nums text-secondary-foreground">
              {sessions.data.length} {sessions.data.length === 1 ? "session" : "sessions"}
            </span>
          ) : null}
        </div>

        <div className="mt-4">
          {sessions.error ? (
            <p
              role="alert"
              className="rounded-xl border border-error-foreground/20 bg-error px-3.5 py-2.5 text-sm font-medium text-error-foreground"
            >
              Session information is unavailable.
            </p>
          ) : !sessions.data?.length ? (
            <p className="rounded-xl bg-muted/60 px-3.5 py-3 text-sm text-muted-foreground">
              No sessions available.
            </p>
          ) : (
            <ul className="divide-y divide-border/80 rounded-xl border border-border/80 bg-background/50">
              {sessions.data.map(
                (
                  s: { created_at: string; current_session: boolean },
                  i: number
                ) => (
                  <li
                    key={i}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm transition-colors hover:bg-muted/50"
                  >
                    <span className="font-medium tabular-nums text-foreground">
                      {date.format(new Date(s.created_at))}
                    </span>
                    {s.current_session ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-success px-2.5 py-0.5 text-xs font-semibold text-success-foreground">
                        <span
                          className="h-1.5 w-1.5 rounded-full bg-success-foreground"
                          aria-hidden="true"
                        />
                        Current session
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                        Other session
                      </span>
                    )}
                  </li>
                )
              )}
            </ul>
          )}
        </div>
      </section>

      <section
        className="hh-fade-up rounded-2xl border border-border bg-card p-5 shadow-xs transition-shadow hover:shadow-sm sm:p-6"
        style={{ animationDelay: "180ms" }}
      >
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
            <History className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Sign-in and recovery history
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Recent verified authentication events on your account (IST).
            </p>
          </div>
        </div>

        <div className="mt-4">
          {history.error ? (
            <p
              role="alert"
              className="rounded-xl border border-error-foreground/20 bg-error px-3.5 py-2.5 text-sm font-medium text-error-foreground"
            >
              History is unavailable.
            </p>
          ) : !history.data?.length ? (
            <p className="rounded-xl bg-muted/60 px-3.5 py-3 text-sm text-muted-foreground">
              No recorded activity.
            </p>
          ) : (
            <ul className="divide-y divide-border/80 rounded-xl border border-border/80 bg-background/50">
              {history.data.map(
                (e: { at: string; event_type: string }, i: number) => {
                  const meta = historyMeta[e.event_type] ?? {
                    label: e.event_type,
                    badgeClass: "bg-muted text-muted-foreground",
                    Icon: History,
                  };
                  const EventIcon = meta.Icon;
                  return (
                    <li
                      key={i}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm transition-colors hover:bg-muted/50"
                    >
                      <span className="flex items-center gap-2.5">
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${meta.badgeClass}`}
                        >
                          <EventIcon className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                        <span className="font-medium text-foreground">
                          {meta.label}
                        </span>
                      </span>
                      <span className="text-xs font-medium tabular-nums text-muted-foreground">
                        {date.format(new Date(e.at))}
                      </span>
                    </li>
                  );
                }
              )}
            </ul>
          )}
        </div>
      </section>
    </main>
  );
}

export default function Page() {
  return (
    <Suspense
      fallback={
        <div
          role="status"
          className="mx-auto grid w-full max-w-3xl gap-5 px-4 py-10 sm:px-6"
        >
          <div className="hh-skeleton h-8 w-56 rounded-lg" />
          <div className="hh-skeleton h-36 w-full rounded-2xl" />
          <div className="hh-skeleton h-28 w-full rounded-2xl" />
          <div className="hh-skeleton h-40 w-full rounded-2xl" />
        </div>
      }
    >
      <Content />
    </Suspense>
  );
}
