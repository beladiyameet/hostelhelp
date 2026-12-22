import { Suspense } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  Archive,
  Bell,
  CheckCircle2,
  Download,
  KeyRound,
  LayoutDashboard,
  List,
  Search,
  Shield,
  ShieldAlert,
  ShieldBan,
  XCircle,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { catalog } from "@/lib/security/events";
import { centerQuery, fields, value, type Query } from "@/lib/security/center";
import { changeAlert } from "./actions";
import { FilterPanel } from "./FilterPanel";
import { RetentionControl } from "./RetentionControl";

const path = "/admin/security";
const panel =
  "rounded-2xl border border-border bg-card p-5 shadow-xs transition-shadow hover:shadow-sm";
const control =
  "inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const inputClass =
  "rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground transition-colors focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const formatter = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

interface EventRow {
  id: string;
  at: string;
  type: string;
  severity: string;
  outcome: string;
  actor_role: string | null;
  actor_hint: string | null;
  target_type: string | null;
  target_hint: string | null;
  status?: string;
}

const severityStyle: Record<string, { pill: string; bar: string; track: string }> = {
  CRITICAL: {
    pill: "bg-error text-error-foreground",
    bar: "bg-error-foreground",
    track: "bg-error",
  },
  HIGH: {
    pill: "bg-error text-error-foreground",
    bar: "bg-error-foreground",
    track: "bg-error",
  },
  MEDIUM: {
    pill: "bg-warning text-warning-foreground",
    bar: "bg-warning-foreground",
    track: "bg-warning",
  },
  LOW: {
    pill: "bg-secondary text-secondary-foreground",
    bar: "bg-primary",
    track: "bg-secondary",
  },
  INFO: {
    pill: "bg-info text-info-foreground",
    bar: "bg-info-foreground",
    track: "bg-info",
  },
};

const outcomeStyle: Record<string, string> = {
  SUCCESS: "bg-success text-success-foreground",
  FAILURE: "bg-error text-error-foreground",
  DENIED: "bg-warning text-warning-foreground",
  UNKNOWN: "bg-muted text-muted-foreground",
};

const navTabs = [
  ["overview", "Overview", LayoutDashboard],
  ["events", "Events", List],
  ["auth", "Authentication", KeyRound],
  ["actions", "Admin activity", ShieldAlert],
  ["alerts", "Alerts", Bell],
  ["retention", "Retention", Archive],
] as const;

const kpiMeta = [
  {
    label: "Total events",
    key: "total",
    Icon: Activity,
    badge: "bg-secondary text-primary",
  },
  {
    label: "Successful logins",
    key: "success",
    Icon: CheckCircle2,
    badge: "bg-success text-success-foreground",
  },
  {
    label: "Failed logins",
    key: "failed",
    Icon: XCircle,
    badge: "bg-error text-error-foreground",
  },
  {
    label: "Access denials",
    key: "denied",
    Icon: ShieldBan,
    badge: "bg-warning text-warning-foreground",
  },
  {
    label: "Open alerts",
    key: "alerts",
    Icon: AlertTriangle,
    badge: "bg-warm-accent text-terracotta",
  },
  {
    label: "Admin activity",
    key: "admin",
    Icon: Shield,
    badge: "bg-info text-info-foreground",
  },
] as const;

function Rows({ rows }: { rows: EventRow[] }) {
  if (!rows.length) {
    return (
      <p className={`${panel} text-sm text-muted-foreground`}>
        No matching events.
      </p>
    );
  }
  return (
    <div className="hh-fade-up overflow-x-auto rounded-2xl border border-border bg-card shadow-xs">
      <table className="w-full text-left text-sm">
        <thead className="bg-muted/80 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          <tr>
            {["Event", "Time (IST)", "Severity", "Outcome", "Actor", "Alert"].map(
              (h) => (
                <th scope="col" className="px-4 py-3" key={h}>
                  {h}
                </th>
              )
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const sev = severityStyle[r.severity]?.pill ?? "bg-muted text-muted-foreground";
            const out = outcomeStyle[r.outcome] ?? "bg-muted text-muted-foreground";
            return (
              <tr
                key={r.id}
                className="border-t border-border/80 transition-colors hover:bg-muted/50"
              >
                <td className="px-4 py-3">
                  <Link
                    className="font-medium text-primary hover:underline"
                    href={path + "?event=" + r.id}
                  >
                    {r.type}
                  </Link>
                </td>
                <td className="whitespace-nowrap px-4 py-3 tabular-nums text-muted-foreground">
                  {formatter.format(new Date(r.at))}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${sev}`}
                  >
                    {r.severity}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${out}`}
                  >
                    {r.outcome}
                  </span>
                </td>
                <td className="px-4 py-3 capitalize text-foreground">
                  {r.actor_role ?? "Anonymous"}
                </td>
                <td className="px-4 py-3 capitalize text-muted-foreground">
                  {r.status ?? "—"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Breakdown({
  title,
  values,
  useSeverityColors = false,
}: {
  title: string;
  values?: Record<string, number> | null;
  useSeverityColors?: boolean;
}) {
  const items = Object.entries(values ?? {});
  const max = Math.max(1, ...items.map(([, n]) => n));
  return (
    <section className={`${panel} hh-fade-up`}>
      <h2 className="mb-4 text-base font-semibold text-foreground">{title}</h2>
      {items.length ? (
        <div className="space-y-3.5">
          {items.map(([label, n], idx) => {
            const pct = Math.max(4, Math.round((n / max) * 100));
            const theme = useSeverityColors
              ? severityStyle[label] ?? {
                  pill: "bg-secondary text-secondary-foreground",
                  bar: "bg-primary",
                  track: "bg-secondary",
                }
              : {
                  pill: "bg-secondary text-secondary-foreground",
                  bar: "bg-primary",
                  track: "bg-secondary",
                };
            return (
              <div key={label} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${theme.pill}`}
                  >
                    {label}
                  </span>
                  <span className="font-semibold tabular-nums text-foreground">
                    {n}
                  </span>
                </div>
                <div
                  className={`h-2.5 w-full overflow-hidden rounded-full ${theme.track}`}
                  role="meter"
                  aria-label={label}
                  aria-valuemin={0}
                  aria-valuemax={max}
                  aria-valuenow={n}
                >
                  <div
                    className={`hh-bar-grow h-full rounded-full ${theme.bar}`}
                    style={{
                      width: `${pct}%`,
                      animationDelay: `${idx * 60}ms`,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="rounded-xl bg-muted/60 px-3.5 py-3 text-sm text-muted-foreground">
          No activity in this range.
        </p>
      )}
    </section>
  );
}

const choices: Record<(typeof fields)[number], string[]> = {
  category: [...new Set(Object.keys(catalog).map((k) => k.split(".")[0]))],
  severity: ["INFO", "LOW", "MEDIUM", "HIGH", "CRITICAL"],
  outcome: ["SUCCESS", "FAILURE", "DENIED", "UNKNOWN"],
  event_type: Object.keys(catalog),
  actor_role: ["admin", "owner", "seeker"],
  target_type: [
    "account",
    "profile",
    "property",
    "report",
    "ticket",
    "city",
    "college",
    "amenity",
    "event",
  ],
};

async function Content({ params }: { params: Promise<Query> }) {
  const user = await requireRole(["admin"], path);
  const query = await params;
  const view = value(query, "view") || "overview";
  const id = value(query, "event");
  const supabase = await createClient();

  const section = (node: React.ReactNode) => (
    <AdminShell
      user={user}
      activeNav="security"
      title="Security Center"
      description="Review account activity, audit history and alerts."
    >
      <nav
        aria-label="Security Center"
        className="mb-5 flex w-fit max-w-full flex-wrap gap-1 rounded-2xl border border-border bg-card p-1.5 shadow-xs"
      >
        {navTabs.map(([a, b, TabIcon]) => {
          const active = view === a && !id;
          return (
            <Link
              key={a}
              href={path + "?view=" + a}
              aria-current={active ? "page" : undefined}
              className={
                active
                  ? "inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-sm font-semibold text-primary-foreground shadow-xs transition-colors"
                  : "inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              }
            >
              <TabIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{b}</span>
            </Link>
          );
        })}
      </nav>
      {node}
    </AdminShell>
  );

  if (id) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) {
      return section(
        <p
          role="alert"
          className="rounded-2xl border border-error-foreground/20 bg-error px-4 py-3 text-sm font-medium text-error-foreground"
        >
          Invalid event reference.
        </p>
      );
    }
    const { data, error } = await supabase.rpc("center_detail", { p_id: id });
    if (error || !data) {
      return section(
        <p
          role="alert"
          className="rounded-2xl border border-error-foreground/20 bg-error px-4 py-3 text-sm font-medium text-error-foreground"
        >
          {error ? "Event history is unavailable." : "Event not found."}
        </p>
      );
    }
    const next =
      data.alert?.status === "resolved"
        ? ["reopened"]
        : data.alert?.status === "acknowledged"
          ? ["resolved"]
          : data.alert
            ? ["acknowledged", "resolved"]
            : ["flagged"];
    return section(
      <div className="grid gap-5">
        <Rows rows={[data]} />
        <div className={`${panel} hh-fade-up`}>
          <h2 className="text-base font-semibold text-foreground">
            Event details
          </h2>
          <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
            {Object.entries({
              Reference: id,
              Actor: data.actor_hint,
              Target: data.target_hint,
              Reason: data.reason,
              ...data.metadata,
            }).map(([key, v]) => (
              <div
                key={key}
                className="rounded-xl border border-border/70 bg-background/60 px-3.5 py-2.5"
              >
                <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {key}
                </dt>
                <dd className="mt-0.5 break-all font-medium text-foreground">
                  {String(v ?? "—")}
                </dd>
              </div>
            ))}
          </dl>
        </div>
        <div className={`${panel} hh-fade-up`}>
          <h2 className="text-base font-semibold text-foreground">
            Alert review
          </h2>
          {value(query, "notice") ? (
            <p
              role="status"
              className={
                value(query, "notice") === "updated"
                  ? "my-2 rounded-xl bg-success px-3.5 py-2 text-sm font-medium text-success-foreground"
                  : "my-2 rounded-xl bg-error px-3.5 py-2 text-sm font-medium text-error-foreground"
              }
            >
              {value(query, "notice") === "updated"
                ? "Alert updated."
                : "Alert could not be updated. Check its current state and sign in again if needed."}
            </p>
          ) : null}
          <form action={changeAlert} className="mt-3 flex flex-wrap items-end gap-2.5">
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="revision" value={data.alert?.revision ?? 0} />
            <label className="grid gap-1 text-xs font-semibold text-muted-foreground">
              Reason
              <select className={inputClass} name="reason">
                <option value="review">Needs review</option>
                <option value="investigated">Investigated</option>
                <option value="expected_activity">Expected activity</option>
                <option value="follow_up">Follow up</option>
              </select>
            </label>
            {next.map((a) => (
              <button
                className="inline-flex cursor-pointer items-center rounded-xl bg-primary px-3.5 py-2 text-sm font-semibold capitalize text-primary-foreground shadow-xs transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                key={a}
                name="action"
                value={a}
              >
                {a === "flagged"
                  ? "Flag for review"
                  : a === "reopened"
                    ? "Reopen"
                    : a === "resolved"
                      ? "Resolve"
                      : "Acknowledge"}
              </button>
            ))}
          </form>
          <ol className="mt-4 space-y-1.5 text-sm text-muted-foreground">
            {(data.transitions ?? []).map(
              (h: { status: string; reason: string; at: string }, i: number) => (
                <li
                  key={i}
                  className="rounded-lg bg-muted/50 px-3 py-1.5 tabular-nums"
                >
                  {formatter.format(new Date(h.at))} ·{" "}
                  <span className="font-medium capitalize text-foreground">
                    {h.status}
                  </span>{" "}
                  · {h.reason.replaceAll("_", " ")}
                </li>
              )
            )}
          </ol>
        </div>
        <div className="space-y-2.5">
          <h2 className="text-base font-semibold text-foreground">
            Related operation events
          </h2>
          <Rows rows={data.related ?? []} />
        </div>
      </div>
    );
  }

  if (view === "retention") return section(<RetentionControl />);

  if (view === "alerts") {
    const status = value(query, "status") || null;
    const { data, error } = await supabase.rpc("center_alerts", {
      p_status: status,
    });
    return section(
      <div className="grid gap-4">
        <nav className="flex flex-wrap gap-2">
          {["", "open", "acknowledged", "resolved"].map((s) => {
            const active = status === (s || null);
            return (
              <Link
                key={s}
                className={
                  active
                    ? "inline-flex items-center rounded-xl bg-secondary px-3.5 py-2 text-sm font-semibold capitalize text-secondary-foreground"
                    : `${control} capitalize`
                }
                href={path + "?view=alerts&status=" + s}
              >
                {s || "All statuses"}
              </Link>
            );
          })}
        </nav>
        {error ? (
          <p
            role="alert"
            className="rounded-2xl border border-error-foreground/20 bg-error px-4 py-3 text-sm font-medium text-error-foreground"
          >
            Alerts are unavailable.
          </p>
        ) : (
          <Rows rows={data ?? []} />
        )}
      </div>
    );
  }

  let range;
  const fixed =
    view === "auth"
      ? { category: "auth" }
      : view === "actions"
        ? { actor_role: "admin" }
        : {};
  try {
    range = centerQuery({ ...query, ...fixed });
  } catch {
    return section(
      <p
        role="alert"
        className="rounded-2xl border border-error-foreground/20 bg-error px-4 py-3 text-sm font-medium text-error-foreground"
      >
        Choose a valid date range up to 366 days.{" "}
        <Link className="underline" href={path}>
          Clear filters
        </Link>
      </p>
    );
  }

  const { args, start, end } = range;
  const cursor = value(query, "before"),
    cursorId = value(query, "before_id");
  const send = new URLSearchParams({ view, start, end, ...args.p_filters });
  const preset = (period: string) =>
    path + "?" + new URLSearchParams({ view, period, ...args.p_filters });
  const activePeriod = value(query, "period");
  const { data, error } = await (view === "overview"
    ? supabase.rpc("center_summary", args)
    : supabase.rpc("center_events", {
        ...args,
        p_limit: 26,
        p_at: cursor || null,
        p_id: cursorId || null,
      }));

  return section(
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            ["today", "Today"],
            ["yesterday", "Yesterday"],
            ["7", "Last 7 days"],
            ["30", "Last 30 days"],
          ].map(([a, b]) => {
            const active = activePeriod === a;
            return (
              <Link
                key={a}
                className={
                  active
                    ? "inline-flex items-center rounded-xl border border-primary/30 bg-secondary px-3 py-2 text-sm font-semibold text-secondary-foreground"
                    : control
                }
                href={preset(a)}
              >
                {b}
              </Link>
            );
          })}
        </div>

        <form action={path} className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              className={`${inputClass} w-56 pl-9 sm:w-64`}
              name="event"
              placeholder="Exact event reference"
              aria-label="Exact event reference"
              required
              maxLength={36}
            />
          </div>
          <button className={`${control} cursor-pointer`}>Find event</button>
        </form>
      </div>

      <FilterPanel label={"Filters · " + start + " to " + end + " · IST"}>
        <form className="mt-3 flex flex-wrap items-end gap-2.5" action={path}>
          <input type="hidden" name="view" value={view} />
          <label className="grid gap-1 text-xs font-semibold text-muted-foreground">
            Start
            <input
              className={inputClass}
              name="start"
              type="date"
              defaultValue={start}
              required
            />
          </label>
          <label className="grid gap-1 text-xs font-semibold text-muted-foreground">
            End
            <input
              className={inputClass}
              name="end"
              type="date"
              defaultValue={end}
              required
            />
          </label>
          {fields.map((k) => (
            <label
              key={k}
              className="grid max-w-full gap-1 text-xs font-semibold capitalize text-muted-foreground"
            >
              {k.replaceAll("_", " ")}
              <select
                className={`${inputClass} max-w-full`}
                name={k}
                defaultValue={args.p_filters[k] ?? ""}
              >
                <option value="">Any</option>
                {choices[k].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          ))}
          <button className="inline-flex cursor-pointer items-center rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            Apply
          </button>
          <Link className={control} href={path + "?view=" + view}>
            Clear
          </Link>
        </form>
      </FilterPanel>

      {Object.keys(args.p_filters).length > 0 ? (
        <p className="break-words text-sm text-muted-foreground">
          {Object.entries(args.p_filters)
            .map(([k, v]) => k.replaceAll("_", " ") + ": " + v)
            .join(" · ")}
        </p>
      ) : null}

      {error ? (
        <p
          className={`${panel} border-error-foreground/20 bg-error text-sm font-medium text-error-foreground`}
          role="alert"
        >
          Security history is unavailable. Reload to try again.
        </p>
      ) : view === "overview" ? (
        <>
          <div className="grid grid-cols-2 gap-3.5 xl:grid-cols-6">
            {kpiMeta.map(({ label, key, Icon, badge }, idx) => (
              <div
                key={key}
                className={`${panel} hh-fade-up transition-all hover:-translate-y-0.5 hover:shadow-md`}
                style={{ animationDelay: `${idx * 45}ms` }}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {label}
                  </p>
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${badge}`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>
                <p className="mt-3 text-3xl font-bold tracking-tight tabular-nums text-foreground">
                  {data[key]}
                </p>
              </div>
            ))}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Breakdown
              title="Severity"
              values={data.severity}
              useSeverityColors
            />
            <Breakdown
              title="Administrator categories"
              values={data.categories}
            />
          </div>

          <section className={`${panel} hh-fade-up`}>
            <h2 className="mb-3 text-base font-semibold text-foreground">
              Daily account activity
            </h2>
            {data.activity?.length ? (
              <div className="overflow-auto rounded-xl border border-border/80">
                <table className="w-full text-left text-sm">
                  <thead className="bg-muted/80 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    <tr>
                      {["Date", "Signed in", "Failed", "Denied"].map((x) => (
                        <th scope="col" className="px-4 py-3" key={x}>
                          {x}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.activity.map(
                      (d: {
                        activity_day: string;
                        success: number;
                        failed: number;
                        denied: number;
                      }) => (
                        <tr
                          key={d.activity_day}
                          className="border-t border-border/80 transition-colors hover:bg-muted/50"
                        >
                          <td className="px-4 py-3 font-medium tabular-nums text-foreground">
                            {d.activity_day}
                          </td>
                          <td className="px-4 py-3 font-semibold tabular-nums text-success-foreground">
                            {d.success}
                          </td>
                          <td className="px-4 py-3 tabular-nums text-foreground">
                            {d.failed}
                          </td>
                          <td className="px-4 py-3 tabular-nums text-foreground">
                            {d.denied}
                          </td>
                        </tr>
                      )
                    )}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="rounded-xl bg-muted/60 px-3.5 py-3 text-sm text-muted-foreground">
                No activity in this range.
              </p>
            )}
          </section>
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-medium text-muted-foreground">
              25 events per page
            </p>
            <form action={path + "/export"} method="post">
              {Array.from(send).map(([k, v]) => (
                <input type="hidden" key={k} name={k} value={v} />
              ))}
              <button className={`${control} cursor-pointer`}>
                <Download className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>Export CSV</span>
              </button>
            </form>
          </div>
          <Rows rows={(data ?? []).slice(0, 25)} />
          {data?.length > 25 ? (
            <Link
              className={`${control} w-fit`}
              href={
                path +
                "?" +
                new URLSearchParams([
                  ...send,
                  ["before", data[24].at],
                  ["before_id", data[24].id],
                ])
              }
            >
              Next page
            </Link>
          ) : null}
        </>
      )}
    </div>
  );
}

export default function Page({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  return (
    <Suspense
      fallback={
        <div className="grid gap-4 p-6" role="status">
          <div className="hh-skeleton h-10 w-80 rounded-xl" />
          <div className="grid grid-cols-2 gap-3.5 xl:grid-cols-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="hh-skeleton h-28 rounded-2xl" />
            ))}
          </div>
        </div>
      }
    >
      <Content params={searchParams} />
    </Suspense>
  );
}
