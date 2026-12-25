import type { Metadata } from "next";
import { timed } from "@/lib/runtime-diagnostics";

export const metadata: Metadata = {
  title: "Admin Console",
};
import { CircleCheck } from "lucide-react";
import { formatAdminWaitingTime } from "@/lib/admin/format";
import Link from "next/link";
import { Suspense } from "react";
import { AdminOverviewView, CountTrack, PlatformInsights, SupportSummary } from "@/components/admin/AdminOverviewView";
import { AdminShell } from "@/components/admin/AdminShell";
import { getAdminSidebarBadges } from "@/lib/admin/format";
import { requireRole } from "@/lib/auth/session";
import {
  getAdminOverviewStats,
  getAdminInsights,
  getAdminReports,
  getAdminVerificationQueue,
} from "@/lib/admin/data";

async function AdminOverviewContent() {
  const user = await requireRole(["admin"], "/admin");

  const firstName = user.fullName.trim().split(/\s+/)[0];
  const greeting = /^[\p{L}][\p{L}\p{M}’-]{0,23}$/u.test(firstName) &&
    !/^(hostelhelp|admin|administrator|local|test|system|super)$/i.test(firstName)
    ? "Welcome back, " + firstName
    : "Welcome back";

  const attention = Promise.allSettled([
    getAdminVerificationQueue({ decision: "pending", page: 1, pageSize: 5 }),
    getAdminReports({ status: "open", sort: "oldest", page: 1, pageSize: 5 }),
  ]);
  const insights = getAdminInsights().catch(() => null);
  const stats = await timed("admin.overview", getAdminOverviewStats());

  return (
    <AdminShell
      user={user}
      activeNav="overview"
      title={greeting}
      description="Review submissions, resolve reports and track support requests."
      badges={getAdminSidebarBadges(stats)}
    >
      <AdminOverviewView stats={stats} />
      <Suspense fallback={<p role="status">Loading moderation queue…</p>}>
        <Attention results={attention} />
      </Suspense>
      <PlatformInsights stats={stats} />
      <div className="grid grid-cols-1 gap-4 @[54rem]:grid-cols-[minmax(0,13fr)_minmax(0,7fr)]">
        <Suspense fallback={<p role="status">Loading platform activity…</p>}>
          <Insights results={insights} />
        </Suspense>
        <SupportSummary stats={stats} />
      </div>
    </AdminShell>
  );
}

export default function AdminOverviewPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background p-6 lg:pl-72">
          <div className="mx-auto max-w-7xl space-y-6">
            <div className="h-20 animate-pulse rounded-2xl border border-border bg-card" />
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {Array.from({ length: 4 }).map((_, index) => (
                <div
                  key={index}
                  className="h-36 animate-pulse rounded-2xl border border-border bg-card"
                />
              ))}
            </div>
          </div>
        </div>
      }
    >
      <AdminOverviewContent />
    </Suspense>
  );
}

async function Attention({ results }: {
  results: Promise<[
    PromiseSettledResult<Awaited<ReturnType<typeof getAdminVerificationQueue>>>,
    PromiseSettledResult<Awaited<ReturnType<typeof getAdminReports>>>
  ]>;
}) {
  const [queue, reports] = await results;
  const pending = queue.status === "fulfilled" && !queue.value.hasError ? queue.value.items : null;
  const open = reports.status === "fulfilled" && !reports.value.hasError ? reports.value.items : null;
  const rows = [
    ...(pending ?? []).map(item => ({
      href: "/admin/verifications/" + item.propertyId + "?verificationId=" + item.verificationId + "&returnTo=%2Fadmin",
      label: item.property?.title ?? "Submission " + item.verificationId.slice(0, 8), date: item.createdAt, kind: "Verification",
    })),
    ...(open ?? []).map(item => ({
      href: "/admin/reports/" + item.id + "?returnTo=%2Fadmin",
      label: (item.propertyTitle ?? "Report " + item.id.slice(0, 8)) + " · " + item.reason.replaceAll("_", " "), date: item.createdAt, kind: "Report",
    })),
  ].sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
  if (pending && open && rows.length === 0) {
    return (
      <section className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-2xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-emerald-900">
        <h2 className="flex items-center gap-2 font-semibold"><CircleCheck size={18} aria-hidden />Needs attention</h2>
        <p className="text-sm">All caught up. No pending reviews or open reports.</p>
      </section>
    );
  }
  return (
    <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
      <h2 className="text-lg font-bold">Needs attention</h2>
      {rows.length > 0 && <p className="mb-3 text-xs text-muted-foreground">Oldest first · Up to five per queue</p>}
      {!pending && <p role="alert">Verification queue unavailable.</p>}
      {!open && <p role="alert">Open reports unavailable.</p>}
      <ul className="divide-y divide-slate-100">
        {rows.map(row => (
          <li key={row.href}>
            <Link href={row.href} className="grid min-h-12 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg px-2 py-3 text-sm hover:bg-muted focus-visible:ring-2 md:grid-cols-[auto_minmax(0,1fr)_auto_auto]">
              <span className={row.kind === "Report" ? "text-xs font-semibold text-rose-800" : "text-xs font-semibold text-amber-800"}>{row.kind === "Report" ? "Open report" : "Pending review"}</span>
              <span className="col-span-2 row-start-1 font-semibold md:col-span-1 md:row-auto">{row.label}</span>
              <time className="text-xs text-muted-foreground" dateTime={row.date}>
                {formatAdminWaitingTime(row.date)}
              </time>
              <span className="text-xs font-semibold text-primary">{row.kind === "Report" ? "Investigate" : "Review"} →</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

async function Insights({ results }: { results: Promise<Awaited<ReturnType<typeof getAdminInsights>> | null> }) {
  const data = await results;
  if (!data) return <p role="alert">Insights unavailable.</p>;
  return (
    <>
      <section className="col-span-full grid grid-cols-1 gap-4 @[40rem]:grid-cols-2">
        {([["Top cities", data.cities], ["Property types", data.types]] as const).map(([label, rows]) => (
          <div className="min-w-0 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs sm:px-5" key={label}>
            <h2 className="font-semibold">{label}</h2>
            <p className="mb-2 text-xs text-muted-foreground">Unarchived listings</p>
            {!rows ? <p>We couldn’t load the full counts.</p> : !rows.length ? <p>No listings.</p> :
              rows.map(([name, count]) => (
                <div className="space-y-1 text-sm [&+div]:mt-3" key={name}>
                  <div className="flex justify-between gap-2 capitalize">{name.toLowerCase() === "pg" ? "PG" : name.replaceAll("_", " ")} <strong>{count}</strong></div>
                  <CountTrack count={count} total={rows[0][1]} color={label === "Top cities" ? "bg-primary" : "bg-teal-600"} />
                </div>
              ))}
          </div>
        ))}
      </section>
      <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <h2 className="mb-2 font-semibold">Recent verification decisions</h2>
        {!data.reviews ? <p>Activity unavailable.</p> : !data.reviews.length ? <p>No recorded decisions.</p> :
          data.reviews.map(row => (
            <Link key={row.id} className="grid items-center gap-2 border-b border-slate-100 py-2 last:border-0 text-sm hover:bg-muted md:grid-cols-[minmax(0,1fr)_auto_auto]"
              href={"/admin/verifications/" + row.property_id + "?verificationId=" + row.id + "&returnTo=%2Fadmin"}>
              <span className="font-semibold">{row.propertyTitle ?? "Property " + row.property_id.slice(0, 8)} ↗</span>
              <span className={"w-fit rounded-full px-2 py-1 text-xs font-semibold capitalize " + (row.decision === "approved" ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900")}>{row.decision.replaceAll("_", " ")}</span>
              <span className="text-xs text-muted-foreground">{row.reviewed_at && new Date(row.reviewed_at).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" })}</span>
            </Link>
          ))}
      </div>
    </>
  );
}
