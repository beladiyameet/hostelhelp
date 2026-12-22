import { connection } from "next/server";
import Link from "next/link";
import { Suspense } from "react";
import { House, LifeBuoy, LogOut, Mail, ShieldAlert } from "lucide-react";
import { logoutAction } from "@/app/auth/actions";
import { createClient } from "@/lib/supabase/server";
import { CopySupportEmail } from "./CopySupportEmail";

async function AccessNotice() {
  // Only use a designated public contact or the public-facing mail sender.
  const rawAddress = (process.env.SUPPORT_EMAIL || process.env.EMAIL_FROM || "").trim();
  const validEmail = /^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(rawAddress)
    ? rawAddress
    : null;
  const supportMailto = validEmail
    ? `mailto:${validEmail}?subject=${encodeURIComponent("HostelHelp account access")}`
    : null;

  await connection();
  const client = await createClient();
  const { data } = await client.rpc("hh_access_status");
  const suspended = data?.state === "suspended";
  const date = suspended && data.since ? new Date(data.since) : null;

  return (
    <main className="grid min-h-dvh place-items-center bg-background px-4 py-10">
      <section
        aria-labelledby="access-title"
        className="hh-fade-up w-full max-w-lg rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-secondary text-primary">
              <ShieldAlert aria-hidden="true" className="size-5" />
            </span>
            <div>
              <p className="text-sm font-bold leading-tight text-foreground">
                HostelHelp
              </p>
              <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                Account Access
              </p>
            </div>
          </div>

          {suspended ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-warning px-3 py-1 text-xs font-semibold text-warning-foreground">
              <span
                aria-hidden="true"
                className="size-1.5 rounded-full bg-warning-foreground"
              />
              Suspended
            </span>
          ) : null}
        </div>

        <h1
          id="access-title"
          className="mt-6 text-2xl font-bold tracking-tight text-foreground"
        >
          {suspended ? "Account access paused" : "Account access help"}
        </h1>

        {date && Number.isFinite(date.getTime()) ? (
          <p className="mt-1.5 text-sm font-medium text-muted-foreground">
            Suspended on{" "}
            {date.toLocaleDateString("en-IN", {
              dateStyle: "long",
              timeZone: "Asia/Kolkata",
            })}
          </p>
        ) : null}

        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          {suspended
            ? "Your dashboard and messages are currently unavailable. You can still browse public stays without signing in."
            : "Sign in again to check your access. You can browse public stays without signing in."}
        </p>

        <div className="my-6 space-y-3 rounded-2xl border border-border bg-muted/45 p-4 text-sm">
          <p className="leading-relaxed text-foreground">
            For help, email us from your registered address. Never send
            passwords or verification codes.
          </p>

          {validEmail ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2">
              <span className="inline-flex min-w-0 items-center gap-2 text-xs font-semibold text-foreground sm:text-sm">
                <Mail className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <span className="select-all break-all">{validEmail}</span>
              </span>
              <CopySupportEmail email={validEmail} />
            </div>
          ) : (
            <p className="text-xs font-medium text-muted-foreground">
              Reply to your latest HostelHelp email to contact support.
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            {supportMailto ? (
              <a
                href={supportMailto}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg text-sm font-semibold text-primary underline underline-offset-4 transition-colors hover:text-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <LifeBuoy className="h-4 w-4" aria-hidden="true" />
                <span>Open email app</span>
              </a>
            ) : null}
            <Link
              href="/contact"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg text-sm font-semibold text-primary underline underline-offset-4 transition-colors hover:text-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span>Visit Contact page</span>
            </Link>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            href="/"
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <House size={17} aria-hidden="true" />
            <span>Home</span>
          </Link>
          <form action={logoutAction} data-signout="" className="flex-1">
            <button
              type="submit"
              className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <LogOut size={17} aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </form>
        </div>
      </section>
    </main>
  );
}

export default function SuspendedPage() {
  return (
    <Suspense
      fallback={
        <div
          role="status"
          className="grid min-h-dvh place-items-center bg-background px-4"
        >
          <div className="hh-skeleton h-80 w-full max-w-lg rounded-3xl" />
        </div>
      }
    >
      <AccessNotice />
    </Suspense>
  );
}
