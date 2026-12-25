"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowUpRight, Bell, Building2, CalendarClock, ChevronDown, Compass,
  Heart, Layers2, LayoutDashboard, LifeBuoy, LogOut, Mail, Menu, MessageSquare,
  PlusCircle, ShieldCheck, Star, X,
} from "lucide-react";
import { logoutAction } from "@/app/auth/actions";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { cn } from "@/lib/utils";

const ICONS = {
  dashboard: LayoutDashboard,
  explore: Compass,
  favourites: Heart,
  inquiries: MessageSquare,
  visits: CalendarClock,
  reviews: Star,
  properties: Building2,
  "add-property": PlusCircle,
};

export interface PortalPrimaryNavItem {
  key: string;
  href: string;
  label: string;
  icon: keyof typeof ICONS;
  badgeSlot?: React.ReactNode;
  matchPrefixes?: readonly string[];
  excludePrefixes?: readonly string[];
}

export interface PortalActivityItem extends PortalPrimaryNavItem {
  description: string;
}

interface PortalNavShellProps {
  roleLabel: string;
  displayName: string;
  email: string;
  activeTab: string;
  navAriaLabel: string;
  primaryItems: PortalPrimaryNavItem[];
  activityItems: PortalActivityItem[];
  primaryAction: PortalPrimaryNavItem;
  activityBadgeSlot?: React.ReactNode;
  notificationsHref: "/dashboard/notifications" | "/owner/notifications";
  supportHref: "/dashboard/support" | "/owner/support";
  notificationBadgeSlot?: React.ReactNode;
  realtimeListenerSlot?: React.ReactNode;
}

const control = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg motion-safe:transition-colors focus-visible:hh-keyboard-focus";
const navLink = cn(control, "relative whitespace-nowrap px-2.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground xl:px-3.5");
const navActive = "font-semibold text-primary after:absolute after:inset-x-2.5 after:bottom-1.5 after:h-0.5 after:rounded-full after:bg-primary forced-colors:after:bg-[LinkText]";
const button = cn(control, "min-w-11 cursor-pointer border border-input bg-card text-foreground hover:bg-muted");
const selected = "border-primary/40 bg-secondary text-secondary-foreground";
const action = cn(control, "whitespace-nowrap bg-primary px-3.5 text-sm font-semibold text-primary-foreground hover:bg-primary-hover");
const itemLink = "flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium motion-safe:transition-colors focus-visible:hh-keyboard-focus";
const panel = "hh-dropdown-in absolute z-10 top-full mt-2 max-h-[calc(100dvh-5rem)] overflow-y-auto overscroll-contain rounded-xl border border-border bg-card p-1.5 shadow-lg shadow-brand-strong/8";

export function PortalNavShell({
  roleLabel,
  displayName,
  email,
  activeTab,
  navAriaLabel,
  primaryItems,
  activityItems,
  primaryAction,
  activityBadgeSlot,
  notificationsHref,
  supportHref,
  notificationBadgeSlot,
  realtimeListenerSlot,
}: PortalNavShellProps) {
  const pathname = usePathname();
  const [openMenu, setOpenMenu] = useState<{
    kind: "activity" | "account" | "mobile";
    path: string | null;
  } | null>(null);
  const openKind = openMenu?.path === pathname ? openMenu.kind : null;
  const activityId = useId();
  const accountId = useId();
  const mobileId = useId();
  const activityTrigger = useRef<HTMLButtonElement>(null);
  const accountTrigger = useRef<HTMLButtonElement>(null);
  const mobileTrigger = useRef<HTMLButtonElement>(null);
  const activityPanel = useRef<HTMLUListElement>(null);
  const accountPanel = useRef<HTMLDivElement>(null);
  const mobilePanel = useRef<HTMLElement>(null);

  function toggle(kind: NonNullable<typeof openMenu>["kind"]) {
    setOpenMenu(openKind === kind ? null : { kind, path: pathname });
  }

  function close() {
    setOpenMenu(null);
  }

  useEffect(() => {
    if (!openKind) return;

    const trigger = { activity: activityTrigger, account: accountTrigger, mobile: mobileTrigger }[openKind];
    const menu = { activity: activityPanel, account: accountPanel, mobile: mobilePanel }[openKind];
    const dismissOutside = (event: PointerEvent | FocusEvent) => {
      const target = event.target;
      if (target instanceof Node && !menu.current?.contains(target) && !trigger.current?.contains(target)) {
        setOpenMenu(null);
      }
    };
    const dismissOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented && trigger.current?.getClientRects().length) {
        event.preventDefault();
        setOpenMenu(null);
        trigger.current.focus();
      }
    };

    const desktop = window.matchMedia("(min-width: 70rem)");
    const dismissOnResize = () => {
      if (openKind !== "account") setOpenMenu(null);
    };
    desktop.addEventListener("change", dismissOnResize);
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("focusin", dismissOutside);
    document.addEventListener("keydown", dismissOnEscape);
    return () => {
      desktop.removeEventListener("change", dismissOnResize);
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("focusin", dismissOutside);
      document.removeEventListener("keydown", dismissOnEscape);
    };
  }, [openKind]);

  function matches(prefix: string) {
    return pathname === prefix || Boolean(pathname?.startsWith(prefix + "/"));
  }

  function isActive(item: PortalPrimaryNavItem) {
    if (item.excludePrefixes?.some(matches)) return false;
    return activeTab === item.key || pathname === item.href || Boolean(item.matchPrefixes?.some(matches));
  }

  function renderLink(item: PortalPrimaryNavItem, className: string) {
    const Icon = ICONS[item.icon];
    const active = isActive(item);
    return (
      <Link href={item.href} aria-current={active ? "page" : undefined} onClick={close} className={className}>
        <Icon className="size-4 shrink-0" aria-hidden="true" />
        <span>{item.label}</span>
      </Link>
    );
  }

  function renderActivityItems() {
    return activityItems.map((item) => {
      const Icon = ICONS[item.icon];
      const active = isActive(item);
      return (
        <li key={item.key} className="not-first:border-t not-first:border-border/70 not-first:pt-1 [&:not(:last-child)]:pb-1">
          <Link
            href={item.href}
            aria-current={active ? "page" : undefined}
            onClick={close}
            className={cn(itemLink, "items-start", active ? "bg-secondary text-secondary-foreground" : "text-foreground hover:bg-decorative-accent")}
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-decorative-accent text-primary">
              <Icon className="size-4" aria-hidden="true" />
            </span>
            <span className="min-w-0 space-y-0.5">
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">{item.label}{item.badgeSlot}</span>
              <span className="block text-xs leading-4 font-normal text-muted-foreground">{item.description}</span>
            </span>
          </Link>
        </li>
      );
    });
  }

  const accountLinks = [
    { href: supportHref, label: "My Support Requests", icon: LifeBuoy, active: activeTab === "support" || matches(supportHref) },
    { href: "/account/security", label: "Account security", icon: ShieldCheck, active: matches("/account/security") },
    { href: "/contact", label: "Contact HostelHelp", icon: Mail },
    { href: "/", label: "Public Site", icon: Compass },
  ];
  const notificationsActive = activeTab === "notifications" || matches(notificationsHref);
  const actionClass = cn(action, isActive(primaryAction) && "bg-primary-pressed");

  return (
    <header className="sticky top-0 z-30 w-full border-b border-border bg-card">
      {realtimeListenerSlot}
      <div className="hh-shell-container flex h-16 items-center justify-between gap-2 min-[70rem]:grid min-[70rem]:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] min-[70rem]:gap-3">
        <BrandLogo className="shrink-0 justify-self-start" onClick={close} />

        <nav aria-label={navAriaLabel} className="hidden items-center gap-0.5 min-[70rem]:flex xl:gap-1.5">
          {primaryItems.map((item) => (
            <div key={item.key}>
              {renderLink(item, cn(navLink, isActive(item) && navActive))}
            </div>
          ))}
          <div className="relative">
            <button
              ref={activityTrigger}
              type="button"
              aria-expanded={openKind === "activity"}
              aria-controls={openKind === "activity" ? activityId : undefined}
              onClick={() => toggle("activity")}
              className={cn(navLink, "cursor-pointer", activityItems.some(isActive) && navActive, openKind === "activity" && "bg-decorative-accent text-brand-strong")}
            >
              <Layers2 className="size-4 shrink-0" aria-hidden="true" />
              Activity
              <ChevronDown aria-hidden="true" className={cn("size-3.5 shrink-0 motion-safe:transition-transform", openKind === "activity" && "rotate-180")} />
              {activityBadgeSlot && (
                <span className={cn("absolute -top-1 -end-1", openKind === "activity" && "hidden")}>
                  {activityBadgeSlot}
                </span>
              )}
            </button>
            {openKind === "activity" && (
              <ul ref={activityPanel} id={activityId} className={cn(panel, "left-0 w-72")}>
                {renderActivityItems()}
              </ul>
            )}
          </div>
        </nav>

        <div className="flex shrink-0 items-center justify-self-end gap-1.5 sm:gap-2">
          <div className="hidden min-[70rem]:block">{renderLink(primaryAction, actionClass)}</div>
          <Link
            href={notificationsHref}
            aria-current={notificationsActive ? "page" : undefined}
            onClick={close}
            className={cn(button, "relative px-2.5", notificationsActive && selected)}
          >
            <Bell className="size-4 shrink-0 text-primary" aria-hidden="true" />
            <span className="sr-only">Notifications</span>
            <span className="empty:hidden absolute -top-1 -end-1">{notificationBadgeSlot}</span>
          </Link>

          <div className="relative">
            <button
              ref={accountTrigger}
              type="button"
              aria-label={displayName + " account and support"}
              aria-expanded={openKind === "account"}
              aria-controls={openKind === "account" ? accountId : undefined}
              onClick={() => toggle("account")}
              className={cn(button, "px-2 min-[70rem]:px-2.5", (openKind === "account" || accountLinks[0].active) && selected)}
            >
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground" aria-hidden="true">
                {displayName.trim().slice(0, 1).toUpperCase() || "H"}
              </span>
              <ChevronDown aria-hidden="true" className={cn("hidden size-3.5 shrink-0 motion-safe:transition-transform min-[70rem]:block", openKind === "account" && "rotate-180")} />
            </button>
            {openKind === "account" && (
              <div ref={accountPanel} id={accountId} className={cn(panel, "-right-12 w-64 max-w-[calc(100vw-2rem)] origin-top-right min-[70rem]:right-0")}>
                <div className="border-b border-border/80 px-3 py-2.5">
                  <p className="break-words text-sm font-semibold text-foreground">{displayName}</p>
                  <p className="mt-0.5 break-all text-xs text-muted-foreground">{roleLabel} · {email}</p>
                </div>
                <ul className="py-1">
                  {accountLinks.map(({ href, label, icon: Icon, active }) => (
                    <li key={href}>
                      <Link href={href} aria-current={active ? "page" : undefined} onClick={close} className={cn(itemLink, active ? "bg-secondary text-secondary-foreground" : "hover:bg-muted")}>
                        <Icon className="size-4 shrink-0 text-primary" aria-hidden="true" />
                        <span>{label}</span>
                        {href === "/" && <ArrowUpRight className="ms-auto size-3.5 text-muted-foreground" aria-hidden="true" />}
                      </Link>
                    </li>
                  ))}
                </ul>
                <form data-signout="" action={logoutAction} className="border-t border-border/80 pt-1">
                  <button type="submit" className={cn(itemLink, "w-full cursor-pointer text-left hover:bg-red-50 hover:text-red-700")}>
                    <LogOut className="size-4 shrink-0" aria-hidden="true" />
                    Sign Out
                  </button>
                </form>
              </div>
            )}
          </div>

          <button
            ref={mobileTrigger}
            type="button"
            aria-expanded={openKind === "mobile"}
            aria-controls={openKind === "mobile" ? mobileId : undefined}
            aria-label={openKind === "mobile" ? "Close navigation" : "Open navigation"}
            onClick={() => toggle("mobile")}
            className={cn(button, "min-[70rem]:hidden")}
          >
            {openKind === "mobile" ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {openKind === "mobile" && (
        <nav
          ref={mobilePanel}
          id={mobileId}
          aria-label={navAriaLabel}
          className="hh-dropdown-in absolute inset-x-0 top-full max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain border-t border-border bg-card shadow-md min-[70rem]:hidden"
        >
          <div className="hh-shell-container space-y-3 py-4">
            <ul className="space-y-1">
              {primaryItems.map((item) => (
                <li key={item.key}>
                  {renderLink(item, cn(itemLink, isActive(item) ? "bg-secondary text-secondary-foreground" : "hover:bg-muted"))}
                </li>
              ))}
            </ul>
            <div className="border-t border-border/80 pt-3">
              <p className="mb-1 px-3 text-xs font-semibold text-muted-foreground">Activity</p>
              <ul>{renderActivityItems()}</ul>
            </div>
            {renderLink(primaryAction, cn(actionClass, "w-full"))}
          </div>
        </nav>
      )}
    </header>
  );
}
