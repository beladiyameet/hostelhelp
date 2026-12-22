import { Suspense } from "react";
import { InboxUnreadBadge } from "@/components/inquiries/InboxUnreadBadge";
import {
  PortalNavShell,
  type PortalPrimaryNavItem,
} from "@/components/layout/PortalNavShell";
import { NotificationUnreadBadge } from "@/components/notifications/NotificationUnreadBadge";
import type { AuthenticatedUser } from "@/lib/auth/session";

interface SeekerPortalHeaderProps {
  user: AuthenticatedUser;
  activeTab:
    | "overview"
    | "favourites"
    | "inquiries"
    | "visits"
    | "notifications"
    | "support";
}

/**
 * Shared sticky navigation bar for Seeker /dashboard, /dashboard/favourites,
 * /dashboard/inquiries, /dashboard/notifications, and /dashboard/support routes.
 */
export function SeekerPortalHeader({
  user,
  activeTab,
}: SeekerPortalHeaderProps) {
  const primaryItems: PortalPrimaryNavItem[] = [
    {
      key: "overview",
      href: "/dashboard",
      label: "Dashboard",
      icon: "dashboard",
    },
    {
      key: "explore",
      href: "/search",
      label: "Explore Stays",
      icon: "explore",
    },
    {
      key: "favourites",
      href: "/dashboard/favourites",
      label: "Saved Stays",
      icon: "favourites",
      matchPrefixes: ["/dashboard/favourites"],
    },
    {
      key: "inquiries",
      href: "/dashboard/inquiries",
      label: "Inquiries",
      icon: "inquiries",
      matchPrefixes: ["/dashboard/inquiries"],
      badgeSlot: (
        <Suspense fallback={null}>
          <InboxUnreadBadge />
        </Suspense>
      ),
    },
    {
      key: "visits",
      href: "/dashboard/visits",
      label: "My Visits",
      icon: "visits",
      matchPrefixes: ["/dashboard/visits"],
    },
  ];

  return (
    <PortalNavShell
      role="seeker"
      roleLabel="Stay Seeker"
      displayName={user.displayName}
      email={user.email}
      activeTab={activeTab}
      navAriaLabel="Seeker Portal Navigation"
      primaryItems={primaryItems}
      notificationsHref="/dashboard/notifications"
      supportHref="/dashboard/support"
      notificationBadgeSlot={
        <Suspense fallback={null}>
          <NotificationUnreadBadge />
        </Suspense>
      }
    />
  );
}
