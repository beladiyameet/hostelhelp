"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowUpRight,
  Bell,
  Building2,
  CalendarClock,
  ChevronDown,
  Compass,
  Heart,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Mail,
  Menu,
  MessageSquare,
  PlusCircle,
  ShieldCheck,
  X,
} from "lucide-react";
import { logoutAction } from "@/app/auth/actions";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { cn } from "@/lib/utils";

export type PortalNavIconKey =
  | "dashboard"
  | "explore"
  | "favourites"
  | "inquiries"
  | "visits"
  | "properties"
  | "add-property";

export interface PortalPrimaryNavItem {
  key: string;
  href: string;
  label: string;
  icon: PortalNavIconKey;
  badgeSlot?: React.ReactNode;
  matchPrefixes?: readonly string[];
  excludePrefixes?: readonly string[];
}

interface PortalNavShellProps {
  role: "seeker" | "owner";
  roleLabel: string;
  displayName: string;
  email: string;
  activeTab: string;
  navAriaLabel: string;
  primaryItems: PortalPrimaryNavItem[];
  notificationsHref: "/dashboard/notifications" | "/owner/notifications";
  supportHref: "/dashboard/support" | "/owner/support";
  notificationBadgeSlot?: React.ReactNode;
  realtimeListenerSlot?: React.ReactNode;
}

const ICON_MAP: Record<PortalNavIconKey, typeof LayoutDashboard> = {
  dashboard: LayoutDashboard,
  explore: Compass,
  favourites: Heart,
  inquiries: MessageSquare,
  visits: CalendarClock,
  properties: Building2,
  "add-property": PlusCircle,
};

function isRouteActive(
  item: PortalPrimaryNavItem,
  activeTab: string,
  pathname: string | null
): boolean {
  if (item.key === activeTab) return true;
  if (!pathname) return false;
  if (
    item.excludePrefixes?.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    )
  ) {
    return false;
  }
  if (item.matchPrefixes) {
    return item.matchPrefixes.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    );
  }
  return pathname === item.href;
}

/**
 * Shared accessible sticky navigation shell for Seeker and Owner portals.
 * Keeps top-level navigation focused (4 primary links + direct notifications +
 * grouped account/support menu) and replaces mobile horizontal scrolling with a
 * clean grouped drawer.
 */
export function PortalNavShell({
  role,
  roleLabel,
  displayName,
  email,
  activeTab,
  navAriaLabel,
  primaryItems,
  notificationsHref,
  supportHref,
  notificationBadgeSlot,
  realtimeListenerSlot,
}: PortalNavShellProps) {
  const pathname = usePathname();
  const isOwner = role === "owner";
  const [openMenu, setOpenMenu] = useState<{
    kind: "account" | "mobile";
    path: string | null;
  } | null>(null);

  const accountMenuOpen =
    openMenu?.kind === "account" && openMenu.path === pathname;
  const mobileMenuOpen =
    openMenu?.kind === "mobile" && openMenu.path === pathname;

  const accountMenuId = useId();
  const mobileDrawerId = useId();
  const accountContainerRef = useRef<HTMLDivElement | null>(null);
  const accountTriggerRef = useRef<HTMLButtonElement | null>(null);
  const mobileToggleRef = useRef<HTMLButtonElement | null>(null);

  const isNotificationsActive =
    activeTab === "notifications" ||
    pathname === notificationsHref ||
    Boolean(pathname?.startsWith(`${notificationsHref}/`));

  const isSupportActive =
    activeTab === "support" ||
    pathname === supportHref ||
    Boolean(pathname?.startsWith(`${supportHref}/`));

  useEffect(() => {
    if (!accountMenuOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        accountContainerRef.current &&
        !accountContainerRef.current.contains(event.target as Node)
      ) {
        setOpenMenu(null);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpenMenu(null);
        accountTriggerRef.current?.focus();
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [accountMenuOpen]);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpenMenu(null);
        mobileToggleRef.current?.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileMenuOpen]);

  const initialLetter = displayName.trim().slice(0, 1).toUpperCase() || "H";

  return (
    <header className="sticky top-0 z-30 border-b border-border/80 bg-card/95 backdrop-blur-md">
      {realtimeListenerSlot}

      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        {/* Left: Brand + 4 Prioritized Primary Links */}
        <div className={cn("flex min-w-0 items-center gap-5", isOwner ? "min-[1100px]:gap-4 xl:gap-7" : "lg:gap-7")}>
          <BrandLogo onClick={() => setOpenMenu(null)} />

          <nav
            aria-label={navAriaLabel}
            className={cn("hidden items-center gap-1", isOwner ? "min-[1100px]:flex" : "lg:flex")}
          >
            {primaryItems.map((item) => {
              const Icon = ICON_MAP[item.icon];
              const isActive = isRouteActive(item, activeTab, pathname);
              const isCtaItem = item.icon === "add-property";

              return (
                <Link
                  key={item.key}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isOwner ? "px-2 xl:px-3" : "px-3",
                    isCtaItem
                      ? isActive
                        ? "bg-primary-pressed text-primary-foreground shadow-2xs"
                        : "bg-primary text-primary-foreground shadow-2xs hover:bg-primary-hover"
                      : isActive
                        ? "bg-secondary font-semibold text-secondary-foreground"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0",
                      isCtaItem ? "text-primary-foreground" : "text-primary"
                    )}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                  {item.badgeSlot}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Right: Direct Notifications Bell + Grouped Account & Support Menu */}
        <div className="flex shrink-0 items-center gap-2">
          <Link
            href={notificationsHref}
            aria-label="Notifications"
            aria-current={isNotificationsActive ? "page" : undefined}
            className={cn(
              "relative inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-xl border px-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:px-3",
              isOwner ? "min-[1100px]:h-10" : "lg:h-10",
              isNotificationsActive
                ? "border-primary/40 bg-secondary text-secondary-foreground"
                : "border-border bg-card text-foreground hover:bg-muted"
            )}
          >
            <Bell className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span className={cn("sr-only text-xs font-semibold", isOwner ? "xl:not-sr-only" : "lg:not-sr-only")}>
              Notifications
            </span>
            {notificationBadgeSlot}
          </Link>

          {/* Desktop Grouped Account & Support Disclosure */}
          <div
            ref={accountContainerRef}
            className={cn("relative hidden", isOwner ? "min-[1100px]:block" : "lg:block")}
            onBlur={(event) => {
              if (
                !event.currentTarget.contains(event.relatedTarget as Node | null)
              ) {
                setOpenMenu((prev) =>
                  prev?.kind === "account" ? null : prev
                );
              }
            }}
          >
            <button
              ref={accountTriggerRef}
              type="button"
              aria-label={isOwner ? displayName + " account and support" : undefined}
              aria-expanded={accountMenuOpen}
              aria-controls={accountMenuId}
              onClick={() =>
                setOpenMenu((prev) =>
                  prev?.kind === "account" && prev.path === pathname
                    ? null
                    : { kind: "account", path: pathname }
                )
              }
              className={cn(
                "inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border px-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                accountMenuOpen || isSupportActive
                  ? "border-primary/40 bg-secondary text-secondary-foreground"
                  : "border-border bg-card text-foreground hover:bg-muted"
              )}
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                {initialLetter}
              </span>
              <span className={cn("max-w-[130px] truncate text-xs font-semibold", isOwner && "hidden xl:block")}>
                {displayName}
              </span>
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 text-muted-foreground transition-transform",
                  accountMenuOpen && "rotate-180"
                )}
                aria-hidden="true"
              />
            </button>

            {accountMenuOpen ? (
              <div
                id={accountMenuId}
                aria-label={`${roleLabel} account and support links`}
                className="hh-dropdown-in absolute right-0 mt-2 w-64 origin-top-right rounded-2xl border border-border bg-card p-2 shadow-lg"
              >
                <div className="border-b border-border/80 px-3 py-2.5">
                  <p className="truncate text-xs font-bold text-foreground">
                    {displayName}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                    {roleLabel} · {email}
                  </p>
                </div>

                <ul className="space-y-0.5 py-1.5">
                  <li>
                    <Link
                      href={supportHref}
                      aria-current={isSupportActive ? "page" : undefined}
                      onClick={() => setOpenMenu(null)}
                      className={cn(
                        "flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        isSupportActive
                          ? "bg-secondary font-semibold text-secondary-foreground"
                          : "text-foreground hover:bg-muted"
                      )}
                    >
                      <span className="flex items-center gap-2">
                        <LifeBuoy
                          className="h-4 w-4 text-primary"
                          aria-hidden="true"
                        />
                        <span>My Support Requests</span>
                      </span>
                    </Link>
                  </li>

                  <li>
                    <Link
                      href="/account/security"
                      aria-current={pathname === "/account/security" ? "page" : undefined}
                      onClick={() => setOpenMenu(null)}
                      className={cn(
                        "flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        pathname === "/account/security"
                          ? "bg-secondary font-semibold text-secondary-foreground"
                          : "text-foreground hover:bg-muted"
                      )}
                    >
                      <ShieldCheck
                        className="h-4 w-4 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      <span>Account security</span>
                    </Link>
                  </li>

                  <li>
                    <Link
                      href="/contact"
                      onClick={() => setOpenMenu(null)}
                      className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <Mail className="h-4 w-4 text-primary" aria-hidden="true" />
                      <span>Contact HostelHelp</span>
                    </Link>
                  </li>

                  <li>
                    <Link
                      href="/"
                      onClick={() => setOpenMenu(null)}
                      className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span className="flex items-center gap-2">
                        <Compass
                          className="h-4 w-4 text-primary"
                          aria-hidden="true"
                        />
                        <span>Public Site</span>
                      </span>
                      <ArrowUpRight
                        className="h-3.5 w-3.5 text-muted-foreground"
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                </ul>

                <div className="border-t border-border/80 pt-1.5">
                  <form data-signout="" action={logoutAction}>
                    <button
                      type="submit"
                      className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium text-foreground transition-colors hover:bg-red-50 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <LogOut className="h-4 w-4" aria-hidden="true" />
                      <span>Sign Out</span>
                    </button>
                  </form>
                </div>
              </div>
            ) : null}
          </div>

          {/* Mobile & Tablet Menu Toggle (no horizontal scrolling) */}
          <button
            ref={mobileToggleRef}
            type="button"
            aria-expanded={mobileMenuOpen}
            aria-controls={mobileDrawerId}
            aria-label={
              mobileMenuOpen
                ? `Close ${roleLabel} menu`
                : `Open ${roleLabel} menu`
            }
            onClick={() =>
              setOpenMenu((prev) =>
                prev?.kind === "mobile" && prev.path === pathname
                  ? null
                  : { kind: "mobile", path: pathname }
              )
            }
            className={cn(
              "inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-border bg-card text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              isOwner ? "min-[1100px]:hidden" : "lg:hidden"
            )}
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Grouped Vertical Mobile & Tablet Navigation Drawer */}
      {mobileMenuOpen ? (
        <div
          id={mobileDrawerId}
          className={cn(
            "max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-border bg-card px-4 py-4 shadow-md",
            isOwner ? "min-[1100px]:hidden" : "lg:hidden"
          )}
        >
          <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-muted/40 px-3 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-foreground">
                {displayName}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {roleLabel} · {email}
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-semibold text-secondary-foreground">
              {roleLabel}
            </span>
          </div>

          <nav
            aria-label={`${navAriaLabel} (Mobile)`}
            className="space-y-4"
          >
            <div>
              <p className="mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Workspace
              </p>
              <div className="flex flex-col gap-1">
                {primaryItems.map((item) => {
                  const Icon = ICON_MAP[item.icon];
                  const isActive = isRouteActive(item, activeTab, pathname);
                  return (
                    <Link
                      key={item.key}
                      href={item.href}
                      aria-current={isActive ? "page" : undefined}
                      onClick={() => setOpenMenu(null)}
                      className={cn(
                        "flex min-h-11 items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        isActive
                          ? "bg-secondary font-semibold text-secondary-foreground"
                          : "text-foreground hover:bg-muted"
                      )}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon
                          className="h-4 w-4 shrink-0 text-primary"
                          aria-hidden="true"
                        />
                        <span>{item.label}</span>
                      </span>
                      {item.badgeSlot}
                    </Link>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-border/80 pt-3">
              <p className="mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Support &amp; Account
              </p>
              <div className="flex flex-col gap-1">
                <Link
                  href={notificationsHref}
                  aria-current={isNotificationsActive ? "page" : undefined}
                  onClick={() => setOpenMenu(null)}
                  className={cn(
                    "flex min-h-11 items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isNotificationsActive
                      ? "bg-secondary font-semibold text-secondary-foreground"
                      : "text-foreground hover:bg-muted"
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <Bell
                      className="h-4 w-4 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <span>Notifications</span>
                  </span>
                  {notificationBadgeSlot}
                </Link>

                <Link
                  href={supportHref}
                  aria-current={isSupportActive ? "page" : undefined}
                  onClick={() => setOpenMenu(null)}
                  className={cn(
                    "flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isSupportActive
                      ? "bg-secondary font-semibold text-secondary-foreground"
                      : "text-foreground hover:bg-muted"
                  )}
                >
                  <LifeBuoy
                    className="h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span>My Support Requests</span>
                </Link>

                <Link
                  href="/account/security"
                  aria-current={pathname === "/account/security" ? "page" : undefined}
                  onClick={() => setOpenMenu(null)}
                  className={cn(
                    "flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    pathname === "/account/security"
                      ? "bg-secondary font-semibold text-secondary-foreground"
                      : "text-foreground hover:bg-muted"
                  )}
                >
                  <ShieldCheck
                    className="h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span>Account security</span>
                </Link>

                <Link
                  href="/contact"
                  onClick={() => setOpenMenu(null)}
                  className="flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Mail
                    className="h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span>Contact HostelHelp</span>
                </Link>

                <Link
                  href="/"
                  onClick={() => setOpenMenu(null)}
                  className="flex min-h-11 items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="flex items-center gap-2.5">
                    <Compass
                      className="h-4 w-4 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <span>Public Site</span>
                  </span>
                  <ArrowUpRight
                    className="h-3.5 w-3.5 text-muted-foreground"
                    aria-hidden="true"
                  />
                </Link>

                <form data-signout="" action={logoutAction} className="pt-1">
                  <button
                    type="submit"
                    className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium text-foreground transition-colors hover:bg-red-50 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Sign Out</span>
                  </button>
                </form>
              </div>
            </div>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
