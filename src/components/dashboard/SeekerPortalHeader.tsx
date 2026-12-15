import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bell,
  Compass,
  Heart,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  MessageSquare,
} from "lucide-react";
import { logoutAction } from "@/app/auth/actions";
import { InboxUnreadBadge } from "@/components/inquiries/InboxUnreadBadge";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { NotificationUnreadBadge } from "@/components/notifications/NotificationUnreadBadge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { AuthenticatedUser } from "@/lib/auth/session";

interface SeekerPortalHeaderProps {
  user: AuthenticatedUser;
  activeTab:
    | "overview"
    | "favourites"
    | "inquiries"
    | "notifications"
    | "support";
}

const SEEKER_NAV_ITEMS = [
  {
    key: "overview",
    href: "/dashboard",
    label: "Dashboard",
    icon: LayoutDashboard,
    badgeKind: "none",
  },
  {
    key: "favourites",
    href: "/dashboard/favourites",
    label: "Saved Stays",
    icon: Heart,
    badgeKind: "none",
  },
  {
    key: "inquiries",
    href: "/dashboard/inquiries",
    label: "Inquiries",
    icon: MessageSquare,
    badgeKind: "inbox",
  },
  {
    key: "notifications",
    href: "/dashboard/notifications",
    label: "Notifications",
    icon: Bell,
    badgeKind: "notifications",
  },
  {
    key: "support",
    href: "/dashboard/support",
    label: "Support",
    icon: LifeBuoy,
    badgeKind: "none",
  },
  {
    key: "explore",
    href: "/search",
    label: "Explore Stays",
    icon: Compass,
    badgeKind: "none",
  },
] as const;

/**
 * Shared sticky navigation bar for Seeker /dashboard and /dashboard/inquiries routes.
 */
export function SeekerPortalHeader({
  user,
  activeTab,
}: SeekerPortalHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-border/80 bg-card/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <BrandLogo />
          <nav
            aria-label="Seeker Portal Navigation"
            className="hidden items-center gap-1.5 md:flex"
          >
            {SEEKER_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = item.key === activeTab;
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isActive
                      ? "bg-secondary text-secondary-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  <Icon className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>{item.label}</span>
                  {item.badgeKind === "inbox" && (
                    <Suspense fallback={null}>
                      <InboxUnreadBadge />
                    </Suspense>
                  )}
                  {item.badgeKind === "notifications" && (
                    <Suspense fallback={null}>
                      <NotificationUnreadBadge />
                    </Suspense>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          <span
            title={user.displayName}
            className="hidden max-w-[140px] truncate rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground sm:inline-block lg:max-w-[200px]"
          >
            {user.displayName}
          </span>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-11 w-11 p-0 sm:h-8 sm:w-auto sm:px-3"
          >
            <Link href="/" aria-label="Public Site">
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">Public Site</span>
            </Link>
          </Button>
          <form action={logoutAction}>
            <Button
              type="submit"
              variant="ghost"
              size="sm"
              aria-label="Sign Out"
              className="h-11 w-11 p-0 sm:h-8 sm:w-auto sm:px-3"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">Sign Out</span>
            </Button>
          </form>
        </div>
      </div>

      {/* Responsive mobile nav bar */}
      <nav
        aria-label="Seeker Portal Mobile Navigation"
        className="flex items-center gap-1.5 overflow-x-auto border-t border-border/60 px-4 py-2 md:hidden"
      >
        {SEEKER_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = item.key === activeTab;
          return (
            <Link
              key={item.key}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-3 py-2.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                isActive
                  ? "bg-secondary text-secondary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <Icon className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>{item.label}</span>
              {item.badgeKind === "inbox" && (
                <Suspense fallback={null}>
                  <InboxUnreadBadge />
                </Suspense>
              )}
              {item.badgeKind === "notifications" && (
                <Suspense fallback={null}>
                  <NotificationUnreadBadge />
                </Suspense>
              )}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
