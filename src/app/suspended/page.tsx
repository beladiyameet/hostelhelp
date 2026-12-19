import { connection } from "next/server";
import Link from "next/link";
import { Suspense } from "react";
import { ShieldAlert, House, LogOut, LifeBuoy } from "lucide-react";
import { logoutAction } from "@/app/auth/actions";
import { createClient } from "@/lib/supabase/server";

async function AccessNotice() {
  // Only use a designated public contact or the public-facing mail sender.
  const address = (process.env.SUPPORT_EMAIL || process.env.EMAIL_FROM || "").trim();
  const support = /^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(address)
    ? "mailto:" + address + "?subject=HostelHelp%20account%20access"
    : null;
  await connection();
  const client = await createClient();
  const { data } = await client.rpc("hh_access_status");
  const suspended = data?.state === "suspended";
  const date = suspended && data.since ? new Date(data.since) : null;
  return <main className="grid min-h-dvh place-items-center bg-background px-4 py-8">
    <section aria-labelledby="access-title" className="w-full max-w-lg rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-8 [&_a:focus-visible]:outline-2 [&_button:focus-visible]:outline-2 [&_:focus-visible]:outline-offset-4 [&_:focus-visible]:outline-primary">
      <div className="flex items-center gap-3 font-semibold text-primary">
        <ShieldAlert aria-hidden className="size-10 rounded-xl bg-secondary p-2" /> HostelHelp
      </div>
      {suspended && <span className="mt-6 inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900"><span aria-hidden className="size-1.5 rounded-full bg-amber-600" />Suspended</span>}
      <h1 id="access-title" className="mt-4 text-2xl font-bold tracking-tight">
        {suspended ? "Account access paused" : "Account access help"}
      </h1>
      {date && Number.isFinite(date.getTime()) && <p className="mt-2 text-sm text-muted-foreground">
        Suspended on {date.toLocaleDateString("en-IN", { dateStyle: "long", timeZone: "Asia/Kolkata" })}
      </p>}
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        {suspended ? "Your dashboard and messages are unavailable. You can still browse public stays." :
          "Sign in again to check your access. You can browse public stays without signing in."}
      </p>
      <div className="my-6 rounded-2xl border border-border bg-muted/50 p-4 text-sm">
        <p className="leading-relaxed">For help, email us from your registered address. Never send passwords or verification codes.</p>
        {support ? (
          <a href={support} className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-lg font-semibold text-primary underline underline-offset-4">
            <LifeBuoy size={17} aria-hidden />Contact support
          </a>
        ) : <p className="mt-2 font-medium">Reply to your latest HostelHelp email to contact support.</p>}
      </div>
      <div className="flex flex-wrap gap-3">
        <Link href="/" className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 font-semibold text-primary-foreground"><House size={17} aria-hidden/>Home</Link>
        <form action={logoutAction} data-signout="" className="flex-1">
          <button className="inline-flex min-h-11 w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-border px-4 font-semibold"><LogOut size={17} aria-hidden/>Sign out</button>
        </form>
      </div>
    </section>
  </main>;
}

export default function SuspendedPage() {
  return <Suspense fallback={<p role="status" className="p-6">Checking access…</p>}><AccessNotice /></Suspense>;
}
