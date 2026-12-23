import { Suspense } from "react";
import { InboxUnreadBadge } from "@/components/inquiries/InboxUnreadBadge";
import { PortalNavShell } from "@/components/layout/PortalNavShell";
import { NotificationUnreadBadge } from "@/components/notifications/NotificationUnreadBadge";
import type { AuthenticatedUser } from "@/lib/auth/session";

interface SeekerPortalHeaderProps {
  user: AuthenticatedUser;
  activeTab: "overview" | "favourites" | "inquiries" | "visits" | "reviews" | "notifications" | "support";
}

export function SeekerPortalHeader({ user, activeTab }: SeekerPortalHeaderProps) {
  const inboxBadge = (
    <Suspense fallback={null}>
      <InboxUnreadBadge />
    </Suspense>
  );

  return (
    <PortalNavShell
      roleLabel="Stay Seeker"
      displayName={user.displayName}
      email={user.email}
      activeTab={activeTab}
      navAriaLabel="Seeker Portal Navigation"
      primaryItems={[
        { key: "overview", href: "/dashboard", label: "Dashboard", icon: "dashboard" },
        { key: "favourites", href: "/dashboard/favourites", label: "Saved Stays", icon: "favourites", matchPrefixes: ["/dashboard/favourites"] },
      ]}
      activityItems={[
        {
          key: "inquiries",
          href: "/dashboard/inquiries",
          label: "Inquiries",
          icon: "inquiries",
          matchPrefixes: ["/dashboard/inquiries"],
          description: "Track inquiries and owner conversations.",
          badgeSlot: inboxBadge,
        },
        {
          key: "visits",
          href: "/dashboard/visits",
          label: "My Visits",
          icon: "visits",
          matchPrefixes: ["/dashboard/visits"],
          description: "Manage scheduled property visits.",
        },
        {
          key: "reviews", href: "/dashboard/reviews", label: "My Reviews", icon: "reviews",
          description: "Manage submitted ratings and reviews.", matchPrefixes: ["/dashboard/reviews"],
        },
      ]}
      primaryAction={{ key: "explore", href: "/search", label: "Explore Stays", icon: "explore" }}
      activityBadgeSlot={inboxBadge}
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
