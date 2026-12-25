"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  ExternalLink,
  ClipboardCheck,
  Flag,
  Star,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  MapPin,
  Menu,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { logoutAction } from "@/app/auth/actions";
import { useAccessibleDialog } from "@/components/admin/useAccessibleDialog";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { cn } from "@/lib/utils";

export type AdminNavKey =
  | "queue"
  | "overview"
  | "properties"
  | "users"
  | "reviews"
  | "reports"
  | "support"
  | "catalogs"
  | "profile"
  | "security";

export interface AdminNavBadges {
  pendingVerifications?: number;
  openReports?: number;
  openSupport?: number;
}

interface AdminSidebarNavProps {
  activeNav: AdminNavKey;
  adminName: string;
  adminEmail: string;
  badges?: AdminNavBadges;
  collapsed?: boolean;
}

interface AdminNavItem {
  key: AdminNavKey;
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
}

const ADMIN_NAV_GROUPS: {
  id: string;
  label: string;
  items: AdminNavItem[];
}[] = [
  {
    id: "workspace",
    label: "Workspace",
    items: [
      {
        key: "overview",
        href: "/admin",
        label: "Overview",
        icon: LayoutDashboard,
      },
      { key: "security", href: "/admin/security", label: "Security Center", icon: ShieldCheck },
    ],
  },
  {
    id: "moderation",
    label: "Moderation",
    items: [
      { key: "queue", href: "/admin/verifications", label: "Verification queue", icon: ClipboardCheck },
      {
        key: "properties",
        href: "/admin/properties",
        label: "Properties",
        icon: Building2,
      },
      { key: "reviews", href: "/admin/reviews", label: "Reviews & Trust", icon: Star },
      {
        key: "reports",
        href: "/admin/reports",
        label: "Reports",
        icon: Flag,
      },
      {
        key: "support",
        href: "/admin/support",
        label: "Support tickets",
        icon: LifeBuoy,
      },
    ],
  },
  {
    id: "directory",
    label: "Management",
    items: [
      {
        key: "users",
        href: "/admin/users",
        label: "Users",
        icon: Users,
      },
      {
        key: "catalogs",
        href: "/admin/catalogs",
        label: "Catalogs",
        icon: MapPin,
      },
    ],
  },
  {
    id: "account",
    label: "Account",
    items: [
      {
        key: "profile",
        href: "/admin/profile",
        label: "Admin Profile",
        icon: ShieldCheck,
      },
    ],
  },
];

function getBadgeForKey(
  key: AdminNavKey,
  badges?: AdminNavBadges
): number | undefined {
  if (key === "queue") return badges?.pendingVerifications;
  if (key === "reports") return badges?.openReports;
  if (key === "support") return badges?.openSupport;
  return undefined;
}

function getBadgeAriaLabel(key: AdminNavKey, value: number): string {
  if (key === "queue") return `${value} pending verification`;
  if (key === "reports") return `${value} active reports`;
  if (key === "support") return `${value} active support tickets`;
  return `${value} items`;
}

function NavListContent({
  activeNav,
  adminName,
  adminEmail,
  badges,
  onNavigate,
  compactMobileHeader = false,
  collapsed = false,
}: AdminSidebarNavProps & {
  onNavigate?: () => void;
  compactMobileHeader?: boolean;
}) {
  return (
    <div className="flex flex-1 flex-col justify-between gap-4">
      <div className="space-y-5">
        {!compactMobileHeader ? (
          <div className="flex items-center justify-between px-1">
            <BrandLogo
              onClick={onNavigate}
              className={collapsed ? "[&>span:last-child]:hidden" : ""}
            />
            <span
              className={
                collapsed
                  ? "sr-only"
                  : "rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-semibold text-secondary-foreground"
              }
            >
              Admin
            </span>
          </div>
        ) : null}

        <nav aria-label="Admin Sidebar Navigation" className="space-y-3">
          {ADMIN_NAV_GROUPS.map((group) => (
            <div key={group.id} className="space-y-1">
              <p
                className={
                  collapsed
                    ? "sr-only"
                    : "px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
                }
              >
                {group.label}
              </p>
              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeNav === item.key;
                  const badgeValue = getBadgeForKey(item.key, badges);

                  return (
                    <Link
                      key={item.key}
                      href={item.href}
                      title={collapsed ? item.label : undefined}
                      onClick={onNavigate}
                      aria-current={isActive ? "page" : undefined}
                      className={cn(
                        "flex min-h-11 items-center justify-between gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:min-h-0 lg:py-2",
                        isActive
                          ? "bg-secondary font-semibold text-secondary-foreground shadow-2xs"
                          : "text-muted-foreground hover:bg-muted/80 hover:text-foreground"
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <Icon
                          className={cn(
                            "h-4 w-4 shrink-0",
                            isActive ? "text-primary" : "text-muted-foreground"
                          )}
                          aria-hidden="true"
                        />
                        <span className={collapsed ? "sr-only" : "truncate"}>
                          {item.label}
                        </span>
                      </span>
                      {!collapsed && typeof badgeValue === "number" && badgeValue > 0 ? (
                        <span
                          aria-label={getBadgeAriaLabel(item.key, badgeValue)}
                          className="inline-flex min-w-5 items-center justify-center rounded-full border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[11px] font-semibold text-amber-800 tabular-nums"
                        >
                          {badgeValue}
                        </span>
                      ) : null}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}

          <Link href="/" title="View public website" onClick={onNavigate} className="flex min-h-10 items-center gap-2.5 rounded-xl px-3 text-sm font-medium text-muted-foreground hover:bg-muted">
            <ExternalLink size={16} aria-hidden />
            <span className={collapsed ? "sr-only" : ""}>View public website</span>
          </Link>
          <form data-signout="" action={logoutAction} className="border-t border-border/80 pt-3">
            <button
              type="submit" title="Sign out"
              className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium text-muted-foreground transition-colors hover:bg-red-50 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:min-h-0 lg:py-2.5"
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className={collapsed ? "sr-only" : ""}>Sign out</span>
            </button>
          </form>
        </nav>
      </div>

      <div className={collapsed ? "hidden" : "rounded-xl bg-muted p-3"}>
        <p
          className={
            collapsed
              ? "sr-only"
              : "truncate text-xs font-semibold text-foreground"
          }
        >
          {adminName}
        </p>
        <p
          className={
            collapsed
              ? "sr-only"
              : "mt-0.5 truncate text-[11px] text-muted-foreground"
          }
        >
          {adminEmail}
        </p>

      </div>
    </div>
  );
}

/**
 * Fixed desktop left sidebar and responsive mobile drawer for Admin navigation.
 */
export function AdminSidebarNav(props: AdminSidebarNavProps) {
  const pathname = usePathname();
  const [openForPathname, setOpenForPathname] = useState<string | null>(null);
  const mobileOpen = openForPathname === pathname;
  const drawerRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useAccessibleDialog({
    open: mobileOpen,
    containerRef: drawerRef,
    onClose: () => setOpenForPathname(null),
    getInitialFocus: () => closeButtonRef.current,
  });

  useEffect(() => {
    const query = window.matchMedia("(min-width: 1024px)");
    const handleChange = () => {
      if (query.matches) setOpenForPathname(null);
    };
    query.addEventListener("change", handleChange);
    handleChange();
    return () => query.removeEventListener("change", handleChange);
  }, []);

  return (
    <>
      {/* Desktop Fixed Left Sidebar */}
      <aside
        className={cn(
          "hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:flex-col lg:overflow-y-auto lg:border-r lg:border-border lg:bg-card lg:p-4",
          props.collapsed ? "lg:w-20 lg:p-2 [&_nav_a]:justify-center [&_nav_a]:gap-0 [&_nav_a]:px-2 [&_nav_button]:justify-center" : "lg:w-64"
        )}
      >
        <NavListContent {...props} />

      </aside>

      {/* Mobile Top Header Bar */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border/80 bg-card/95 px-4 backdrop-blur-md lg:hidden">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setOpenForPathname(pathname)}
            aria-label="Open admin navigation"
            aria-expanded={mobileOpen}
            aria-controls="admin-mobile-drawer"
            className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-xl border border-border bg-background text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
          <BrandLogo />
        </div>
        <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground">
          Admin
        </span>
      </header>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen ? (
        <div
          id="admin-mobile-drawer"
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Admin navigation menu"
        >
          <div
            className="fixed inset-0 bg-foreground/40 backdrop-blur-xs"
            onClick={() => setOpenForPathname(null)}
          />
          <div
            ref={drawerRef}
            tabIndex={-1}
            className="hh-drawer-leading relative z-10 flex h-full max-h-dvh w-72 max-w-[94vw] flex-col border-r border-border bg-card p-4 shadow-xl focus:outline-none"
          >
            <div className="mb-4 flex items-center justify-between gap-2 border-b border-border/80 pb-3">
              <div className="flex items-center gap-2">
                <BrandLogo onClick={() => setOpenForPathname(null)} />
                <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-secondary-foreground">
                  Admin
                </span>
              </div>
              <button
                ref={closeButtonRef}
                type="button"
                onClick={() => setOpenForPathname(null)}
                aria-label="Close admin navigation"
                className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-xl border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto pr-0.5">
              <NavListContent
                {...props}
                collapsed={false}
                compactMobileHeader
                onNavigate={() => setOpenForPathname(null)}
              />
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
