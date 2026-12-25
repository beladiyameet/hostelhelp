import Link from "next/link";
import { ArrowUpRight, Building2, ClipboardCheck, Flag, Headphones, Users } from "lucide-react";
import type { AdminOverviewStats } from "@/lib/admin/data";

const number = new Intl.NumberFormat("en-IN");
type Props = { stats: AdminOverviewStats };

export function AdminOverviewView({ stats }: Props) {
  const { properties, users, reports, failedSections } = stats;
  const metrics = [
    { label: "Properties", value: properties.total, detail: number.format(properties.approved) + " approved", href: "/admin/properties", icon: Building2, tint: "bg-[#e8f0f8] text-primary", failed: failedSections.includes("properties") },
    { label: "Pending reviews", value: stats.pendingVerificationCount, detail: "Verification queue", href: "/admin/verifications", icon: ClipboardCheck, tint: "bg-amber-50 text-amber-700", failed: failedSections.includes("pendingVerification") },
    { label: "Users", value: users.seekersTotal + users.ownersTotal + users.adminsTotal, detail: number.format(users.activeAccounts) + " active accounts", href: "/admin/users", icon: Users, tint: "bg-indigo-50 text-indigo-700", failed: failedSections.includes("users") },
    { label: "Active reports", value: reports.openCount + reports.underReviewCount, detail: number.format(reports.openCount) + " open · " + number.format(reports.underReviewCount) + " under review", href: "/admin/reports", icon: Flag, tint: "bg-rose-50 text-rose-700", failed: failedSections.includes("reports") },
  ];
  return (
    <section aria-label="Overview" className="grid grid-cols-1 gap-3 @[24rem]:grid-cols-2 @[56rem]:grid-cols-4 @[40rem]:gap-4">
      {metrics.map(({ label, value, detail, href, icon: Icon, tint, failed }) => (
        <Link
          key={href}
          href={href}
          className="group relative grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs motion-safe:transition-[border-color,box-shadow] hover:border-primary/40 hover:shadow-md focus-visible:ring-2 focus-visible:ring-primary sm:px-5 sm:py-4"
        >
          <span className="text-sm font-semibold text-foreground">{label}</span>
          <span className={"row-span-2 grid size-10 place-items-center self-start rounded-xl " + tint}>
            <Icon size={20} aria-hidden />
          </span>
          <strong className="text-[30px] leading-tight tracking-tight tabular-nums">
            {failed ? "—" : number.format(value)}
          </strong>
          <span className="col-span-2 flex items-center justify-between gap-2 pt-1 text-xs text-muted-foreground">
            {failed ? "Count unavailable" : detail}
            <ArrowUpRight size={16} aria-hidden className="shrink-0 text-primary motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5 motion-safe:group-focus-visible:translate-x-0.5" />
          </span>
        </Link>
      ))}
    </section>
  );
}

export function CountTrack({ count, total, color }: { count: number; total: number; color: string }) {
  return (
    <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-slate-100">
      <div className={"h-full rounded-full " + color} style={{ width: total > 0 ? Math.min(100, count / total * 100) + "%" : "0%" }} />
    </div>
  );
}

const percent = new Intl.NumberFormat("en-IN", { style: "percent", maximumFractionDigits: 1 });

function Share({ count, total }: { count: number; total: number }) {
  if (total <= 0 || count > total) return null;
  return <span className="text-right text-xs tabular-nums text-muted-foreground">{percent.format(count / total)}</span>;
}

export function PlatformInsights({ stats }: Props) {
  const { properties, users, failedSections } = stats;
  const statuses = [
    ["Approved", properties.approved, "bg-emerald-600"],
    ["Pending", properties.pending, "bg-amber-500"],
    ["Draft", properties.draft, "bg-slate-400"],
    ["Rejected", properties.rejected, "bg-rose-500"],
    ["Suspended", properties.suspended, "bg-indigo-500"],
  ] as const;
  const roles = [
    ["Seekers", users.seekersTotal, "bg-primary", "seeker"],
    ["Owners", users.ownersTotal, "bg-teal-600", "owner"],
    ["Administrators", users.adminsTotal, "bg-indigo-500", "admin"],
  ] as const;
  const total = roles.reduce((sum, role) => sum + role[1], 0);
  return (
    <section aria-labelledby="platform-title">
      <h2 id="platform-title" className="mb-3 text-lg font-bold">Platform insights</h2>
      <div className="grid grid-cols-1 gap-4 @[40rem]:grid-cols-2">
        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
          <h3 className="mb-3 font-semibold">Property status</h3>
          {failedSections.includes("properties") ? <p role="status">Property counts unavailable.</p> :
            statuses.map(([label, count, color]) => (
              <Link key={label} href={"/admin/properties?status=" + label.toLowerCase()} className="grid grid-cols-[6.5rem_minmax(0,1fr)_auto_auto] items-center gap-2 rounded-lg py-1.5 text-sm hover:bg-muted">
                <span className="flex items-center gap-2"><span className={"size-2 rounded-full " + color} />{label}</span>
                <CountTrack count={count} total={properties.total} color={color} />
                <Share count={count} total={properties.total} />
                <strong className="min-w-6 text-right tabular-nums">{number.format(count)}</strong>
              </Link>
            ))}
        </div>
        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
          <h3 className="font-semibold">Users by role</h3>
          {failedSections.includes("users") ? <p role="status">Account counts unavailable.</p> : <>
            <div aria-hidden className="my-4 flex h-2 overflow-hidden rounded-full bg-slate-100">
              {total > 0 && roles.map(([name, count, color]) => <span key={name} className={color} style={{ width: count / total * 100 + "%" }} />)}
            </div>
            {roles.map(([name, count, color, role]) => (
              <Link key={role} href={"/admin/users?role=" + role} className="flex items-center gap-2 rounded-lg py-1 text-sm hover:bg-muted">
                <span className={"size-2 rounded-full " + color} />{name}
                <span className="ml-auto"><Share count={count} total={total} /></span>
                <strong className="min-w-6 text-right tabular-nums">{number.format(count)}</strong>
              </Link>
            ))}
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 border-t border-slate-100 pt-3 text-xs font-semibold">
              <Link className="text-emerald-800 hover:underline" href="/admin/users?status=active">{number.format(users.activeAccounts)} active</Link>
              <Link className="text-rose-800 hover:underline" href="/admin/users?status=suspended">{number.format(users.suspendedAccounts)} suspended</Link>
            </div>
          </>}
        </div>
      </div>
    </section>
  );
}

export function SupportSummary({ stats }: Props) {
  return (
    <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
      <h2 className="flex items-center gap-2 font-semibold"><Headphones size={18} aria-hidden />Support tickets</h2>
      {stats.failedSections.includes("support") || !stats.support ? <p role="status">Support counts unavailable.</p> :
        <div className="my-4 grid grid-cols-2 divide-x divide-slate-200 rounded-xl bg-muted/60 py-3">
          {[["Open", "open", stats.support.openCount], ["In progress", "in_progress", stats.support.inProgressCount]].map(([name, status, count]) => (
            <Link key={status} href={"/admin/support?status=" + status} className="px-3 text-sm hover:underline">
              <strong className="block text-2xl tabular-nums">{number.format(Number(count))}</strong>{name}
            </Link>
          ))}
        </div>}
      <Link href="/admin/support" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">View all tickets <ArrowUpRight size={15} aria-hidden /></Link>
    </section>
  );
}
