"use client";

import { useEffect, useRef, useState } from "react";
import { logoutAction } from "@/app/auth/actions";
import { AdminRefreshControl } from "./AdminRefreshControl";
import Link from "next/link";
import {
  ChevronRight,
  PanelLeft,
  UserRound,
  LogOut,
  Compass,
  ArrowUpRight,
  ChevronDown,
  Flag,
  LifeBuoy,
  Search,
  ShieldCheck,
} from "lucide-react";
import type { AuthenticatedUser } from "@/lib/auth/session";
import {
  AdminSidebarNav,
  type AdminNavBadges,
  type AdminNavKey,
} from "@/components/admin/AdminSidebarNav";

interface AdminShellProps {
  user: Pick<AuthenticatedUser, "fullName" | "email">;
  activeNav: AdminNavKey;
  title: string;
  description?: string;
  actions?: React.ReactNode;
  badges?: AdminNavBadges;
  children: React.ReactNode;
}

export function AdminShell({
  user,
  activeNav,
  title,
  description,
  actions,
  badges,
  children,
}: AdminShellProps) {
  const [collapsed, setCollapsed] = useState(false);
  const account = useRef<HTMLDetailsElement>(null);
  const section = { overview: "Overview", properties: "Properties", queue: "Verification queue", users: "Users", reports: "Reports", reviews: "Reviews & Trust", support: "Support tickets", catalogs: "Catalogs", profile: "Admin profile", security: "Security Center" }[activeNav];
  const searchRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const closeOutside = (event: PointerEvent) => {
      if (account.current?.open && !account.current.contains(event.target as Node)) account.current.open = false;
    };
    const handleShortcut = (event: KeyboardEvent) => {
      if (event.key === "Escape" && account.current?.open) {
        account.current.open = false;
        account.current.querySelector("summary")?.focus();
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        if (!searchRef.current?.getClientRects().length || document.querySelector('[aria-modal="true"],dialog[open]')) return;
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleShortcut);
    document.addEventListener("pointerdown", closeOutside);
    return () => {
      window.removeEventListener("keydown", handleShortcut);
      document.removeEventListener("pointerdown", closeOutside);
    };
  }, []);

  const workload = [
    badges?.pendingVerifications
      ? {
          label: `${badges.pendingVerifications} verification${badges.pendingVerifications === 1 ? "" : "s"}`,
          href: "/admin/properties?tab=queue",
          icon: ShieldCheck,
        }
      : null,
    badges?.openReports
      ? {
          label: `${badges.openReports} report${badges.openReports === 1 ? "" : "s"}`,
          href: "/admin/reports",
          icon: Flag,
        }
      : null,
    badges?.openSupport
      ? {
          label: `${badges.openSupport} support`,
          href: "/admin/support",
          icon: LifeBuoy,
        }
      : null,
  ].filter((item): item is NonNullable<typeof item> => Boolean(item));

  return (
    <div className="min-h-screen bg-background text-foreground">
      <AdminSidebarNav
        activeNav={activeNav}
        adminName={user.fullName}
        adminEmail={user.email}
        badges={badges}
        collapsed={collapsed}
      />

      <div className={collapsed ? "w-full min-w-0 lg:pl-20" : "w-full min-w-0 lg:pl-64"}>
        <header className="sticky top-0 z-20 hidden min-h-16 items-center justify-between gap-4 border-b border-border/80 bg-card px-5 lg:flex">
          <div className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
            <button type="button" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!collapsed} onClick={() => setCollapsed(value => !value)} className="mr-2 grid size-10 shrink-0 place-items-center rounded-xl hover:bg-muted">
              <PanelLeft size={18} aria-hidden />
            </button>
            <Link
              href="/admin"
              className="font-semibold text-primary hover:underline"
            >
              Admin
            </Link>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="truncate font-medium text-foreground">{section}</span>
          </div>
          <div className="flex min-w-0 shrink-0 items-center gap-2">
            {workload.length > 0 ? (
              <div className="hidden items-center gap-1.5 min-[1360px]:flex">
                {workload.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100"
                    >
                      <Icon className="h-3 w-3" aria-hidden="true" />
                      <span className="max-w-28 truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            ) : null}
            <form
              method="GET"
              action="/admin/properties"
              className="relative"
            >
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                ref={searchRef}
                name="search"
                type="search"
                aria-label="Search admin properties"
                aria-keyshortcuts="Control+K Meta+K"
                placeholder="Search properties · Ctrl/⌘K"
                className="h-9 w-56 rounded-xl border border-input bg-background pl-9 pr-3 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </form>
            <details ref={account} className="admin-account relative" onBlur={event => {
              if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
            }}>
              <summary aria-label="Account options" className="flex h-10 cursor-pointer list-none items-center gap-2 rounded-xl border border-border px-2.5 text-xs font-semibold hover:bg-muted">
                <span className="grid size-6 place-items-center rounded-full bg-primary text-xs text-white">{user.fullName.trim().slice(0, 1).toUpperCase()}</span>
                <span className="max-w-24 truncate">{user.fullName.trim().split(/\s+/)[0]}</span>
                <ChevronDown size={14} aria-hidden />
              </summary>
              <div className="absolute right-0 top-full mt-2 max-h-[calc(100dvh-5rem)] w-64 overflow-y-auto rounded-2xl border border-border bg-card p-2 text-sm shadow-xl">
                <div className="mb-1 border-b border-border px-3 py-2.5 text-xs">
                  <strong className="block truncate">{user.fullName}</strong>
                  <span className="mt-0.5 block truncate text-muted-foreground" title={user.email}>Admin · {user.email}</span>
                </div>
                <Link href="/admin/profile"><UserRound aria-hidden />Admin profile</Link>
                <Link href="/account/security"><ShieldCheck aria-hidden />Account security</Link>
                <Link href="/admin/support"><LifeBuoy aria-hidden />Support tickets</Link>
                <Link href="/"><Compass aria-hidden />Public site<ArrowUpRight className="ml-auto" aria-hidden /></Link>
                <form data-signout="" action={logoutAction} className="mt-1 border-t border-border pt-1">
                  <button type="submit"><LogOut aria-hidden />Sign out</button>
                </form>
              </div>
            </details>
          </div>
        </header>

        <main className="@container mx-auto min-w-0 w-full max-w-7xl [overflow-wrap:anywhere] [&_input]:min-w-0 [&_select]:min-w-0 [&_select]:max-w-full [&_section]:min-w-0 [&_article]:min-w-0 [&_[id]]:scroll-mt-20 space-y-4 px-4 py-4 sm:px-6 lg:py-6">
          <div className={activeNav === "overview" ? "admin-panel admin-welcome flex flex-wrap items-center justify-between gap-3" : "flex flex-wrap items-center justify-between gap-3"}>
            <div className="min-w-0">
              <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                {title}
              </h1>
              {description ? (
                <p className="mt-1.5 text-sm text-muted-foreground">
                  {description}
                </p>
              ) : null}
            </div>
            {activeNav === "overview" && <AdminRefreshControl />}
            {actions ? (
              <div className="flex max-w-full min-w-0 flex-wrap items-center gap-2.5">
                {actions}
              </div>
            ) : null}
          </div>

          {children}
        </main>
      </div>
    </div>
  );
}
