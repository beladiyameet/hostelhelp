import { Suspense } from "react";
import { InboxUnreadBadge } from "@/components/inquiries/InboxUnreadBadge";
import { OwnerInboxRealtimeListener } from "@/components/inquiries/OwnerInboxRealtimeListener";
import {
  PortalNavShell,
  type PortalPrimaryNavItem,
} from "@/components/layout/PortalNavShell";
import { NotificationUnreadBadge } from "@/components/notifications/NotificationUnreadBadge";
import type { AuthenticatedUser } from "@/lib/auth/session";

interface OwnerPortalHeaderProps {
  user: AuthenticatedUser;
  activeTab:
    | "overview"
    | "properties"
    | "new"
    | "inquiries"
    | "visits"
    | "notifications"
    | "support";
}

/**
 * Shared sticky navigation bar for all /owner routes, aligned cleanly with
 * the Seeker Portal header and account/support menu pattern.
 */
export function OwnerPortalHeader({
  user,
  activeTab,
}: OwnerPortalHeaderProps) {
  const brandName = user.hostDisplayName ?? user.displayName;

  const primaryItems: PortalPrimaryNavItem[] = [
    {
      key: "overview",
      href: "/owner",
      label: "Dashboard",
      icon: "dashboard",
    },
    {
      key: "properties",
      href: "/owner/properties",
      label: "My Properties",
      icon: "properties",
      matchPrefixes: ["/owner/properties"],
      excludePrefixes: ["/owner/properties/new"],
    },
    {
      key: "inquiries",
      href: "/owner/inquiries",
      label: "Inquiries",
      icon: "inquiries",
      matchPrefixes: ["/owner/inquiries"],
      badgeSlot: (
        <Suspense fallback={null}>
          <InboxUnreadBadge />
        </Suspense>
      ),
    },
    {
      key: "visits",
      href: "/owner/visits",
      label: "Visits",
      icon: "visits",
      matchPrefixes: ["/owner/visits"],
    },
    {
      key: "new",
      href: "/owner/properties/new",
      label: "Add Property",
      icon: "add-property",
    },
  ];

  return (
    <PortalNavShell
      role="owner"
      roleLabel="Property Owner"
      displayName={brandName}
      email={user.email}
      activeTab={activeTab}
      navAriaLabel="Owner Portal Navigation"
      primaryItems={primaryItems}
      notificationsHref="/owner/notifications"
      supportHref="/owner/support"
      notificationBadgeSlot={
        <Suspense fallback={null}>
          <NotificationUnreadBadge />
        </Suspense>
      }
      realtimeListenerSlot={<OwnerInboxRealtimeListener ownerId={user.id} />}
    />
  );
}
