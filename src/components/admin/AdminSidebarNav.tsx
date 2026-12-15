"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  Flag,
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
  | "overview"
  | "properties"
  | "users"
  | "reports"
  | "support"
  | "catalogs"
  | "profile";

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
}

const ADMIN_NAV_ITEMS: {
  key: AdminNavKey;
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
}[] = [
  {
    key: "overview",
    href: "/admin",
    label: "Overview",
    icon: LayoutDashboard,
  },
  {
    key: "properties",
    href: "/admin/properties",
    label: "Properties",
    icon: Building2,
  },
  {
    key: "users",
    href: "/admin/users",
    label: "Users",
    icon: Users,
  },
  {
    key: "reports",
    href: "/admin/reports",
    label: "Reports",
    icon: Flag,
  },
  {
    key: "support",
    href: "/admin/support",
    label: "Support",
    icon: LifeBuoy,
  },
  {
    key: "catalogs",
    href: "/admin/catalogs",
    label: "Catalogs",
    icon: MapPin,
  },
  {
    key: "profile",
    href: "/admin/profile",
    label: "Admin Profile",
    icon: ShieldCheck,
  },
];

function NavListContent({
  activeNav,
  adminName,
  adminEmail,
  badges,
  onNavigate,
}: AdminSidebarNavProps & { onNavigate?: () => void }) {
  return (
    <div className="flex h-full flex-col justify-between">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-1">
          <BrandLogo onClick={onNavigate} />
          <span className="rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-semibold text-secondary-foreground">
            Admin
          </span>
        </div>

        <nav aria-label="Admin Sidebar Navigation" className="space-y-1">
          {ADMIN_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeNav === item.key;
            const badgeValue =
              item.key === "properties"
                ? badges?.pendingVerifications
                : item.key === "reports"
                  ? badges?.openReports
                  : item.key === "support"
                    ? badges?.openSupport
                    : undefined;

            return (
              <Link
                key={item.key}
                href={item.href}
                onClick={onNavigate}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isActive
                    ? "bg-secondary text-secondary-foreground shadow-2xs"
                    : "text-muted-foreground hover:bg-muted/80 hover:text-foreground"
                )}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0",
                      isActive ? "text-primary" : "text-muted-foreground"
                    )}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof badgeValue === "number" && badgeValue > 0 ? (
                  <span className="inline-flex min-w-5 items-center justify-center rounded-full border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[11px] font-semibold text-amber-800">
                    {badgeValue}
                  </span>
                ) : null}
              </Link>
            );
          })}

          <form action={logoutAction} className="pt-1">
            <button
              type="submit"
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-muted-foreground transition-colors hover:bg-red-50 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Logout</span>
            </button>
          </form>
        </nav>
      </div>

      <div className="rounded-xl border border-border/80 bg-muted/40 p-3">
        <p className="truncate text-xs font-semibold text-foreground">
          {adminName}
        </p>
        <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
          {adminEmail}
        </p>
        <Link
          href="/"
          onClick={onNavigate}
          className="mt-2 inline-block text-[11px] font-semibold text-primary hover:underline"
        >
          View public site &rarr;
        </Link>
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

  return (
    <>
      {/* Desktop Fixed Left Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-border lg:bg-card lg:p-4">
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
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-border bg-background text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
            className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-border bg-card p-4 shadow-xl focus:outline-none"
          >
            <div className="mb-3 flex justify-end">
              <button
                ref={closeButtonRef}
                type="button"
                onClick={() => setOpenForPathname(null)}
                aria-label="Close admin navigation"
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              <NavListContent
                {...props}
                onNavigate={() => setOpenForPathname(null)}
              />
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
