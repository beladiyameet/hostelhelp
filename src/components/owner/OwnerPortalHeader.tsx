import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bell,
  Building2,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  PlusCircle,
} from "lucide-react";
import { logoutAction } from "@/app/auth/actions";
import { InboxUnreadBadge } from "@/components/inquiries/InboxUnreadBadge";
import { OwnerInboxRealtimeListener } from "@/components/inquiries/OwnerInboxRealtimeListener";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { NotificationUnreadBadge } from "@/components/notifications/NotificationUnreadBadge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { AuthenticatedUser } from "@/lib/auth/session";

interface OwnerPortalHeaderProps {
  user: AuthenticatedUser;
  activeTab: "overview" | "properties" | "new" | "inquiries" | "notifications";
}

const OWNER_NAV_ITEMS = [
  {
    key: "overview",
    href: "/owner",
    label: "Dashboard",
    icon: LayoutDashboard,
    badgeKind: "none",
  },
  {
    key: "properties",
    href: "/owner/properties",
    label: "My Properties",
    icon: Building2,
    badgeKind: "none",
  },
  {
    key: "inquiries",
    href: "/owner/inquiries",
    label: "Inquiries",
    icon: MessageSquare,
    badgeKind: "inbox",
  },
  {
    key: "notifications",
    href: "/owner/notifications",
    label: "Notifications",
    icon: Bell,
    badgeKind: "notifications",
  },
  {
    key: "new",
    href: "/owner/properties/new",
    label: "Add Property",
    icon: PlusCircle,
    badgeKind: "none",
  },
] as const;

/**
 * Shared sticky navigation bar for all /owner routes.
 */
export function OwnerPortalHeader({
  user,
  activeTab,
}: OwnerPortalHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-border/80 bg-card/95 backdrop-blur-md">
      <OwnerInboxRealtimeListener ownerId={user.id} />
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <BrandLogo />
          <nav
            aria-label="Owner Portal Navigation"
            className="hidden items-center gap-1.5 md:flex"
          >
            {OWNER_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.key;
              return (
                <Link
                  key={item.key}
                  href={item.href}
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
          <span className="hidden rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground sm:inline-flex">
            {user.hostDisplayName ?? user.displayName}
          </span>
          <Button asChild variant="outline" size="sm">
            <Link href="/">
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Public Site</span>
            </Link>
          </Button>
          <form action={logoutAction}>
            <Button type="submit" variant="ghost" size="sm">
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Sign Out</span>
            </Button>
          </form>
        </div>
      </div>

      {/* Responsive mobile nav bar */}
      <nav
        aria-label="Owner Portal Mobile Navigation"
        className="flex items-center gap-1.5 overflow-x-auto border-t border-border/60 px-4 py-2 md:hidden"
      >
        {OWNER_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.key;
          return (
            <Link
              key={item.key}
              href={item.href}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                isActive
                  ? "bg-secondary text-secondary-foreground"
                  : "text-muted-foreground hover:bg-muted"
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
