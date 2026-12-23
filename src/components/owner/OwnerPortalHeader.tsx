import { Suspense } from "react";
import { InboxUnreadBadge } from "@/components/inquiries/InboxUnreadBadge";
import { OwnerInboxRealtimeListener } from "@/components/inquiries/OwnerInboxRealtimeListener";
import { PortalNavShell } from "@/components/layout/PortalNavShell";
import { NotificationUnreadBadge } from "@/components/notifications/NotificationUnreadBadge";
import type { AuthenticatedUser } from "@/lib/auth/session";

interface OwnerPortalHeaderProps {
  user: AuthenticatedUser;
  activeTab: "overview" | "properties" | "new" | "inquiries" | "visits" | "reviews" | "notifications" | "support";
}

export function OwnerPortalHeader({ user, activeTab }: OwnerPortalHeaderProps) {
  const inboxBadge = (
    <Suspense fallback={null}>
      <InboxUnreadBadge />
    </Suspense>
  );

  return (
    <PortalNavShell
      roleLabel="Property Owner"
      displayName={user.hostDisplayName ?? user.displayName}
      email={user.email}
      activeTab={activeTab}
      navAriaLabel="Owner Portal Navigation"
      primaryItems={[
        { key: "overview", href: "/owner", label: "Dashboard", icon: "dashboard" },
        { key: "properties", href: "/owner/properties", label: "Properties", icon: "properties", matchPrefixes: ["/owner/properties"], excludePrefixes: ["/owner/properties/new"] },
      ]}
      activityItems={[
        {
          key: "inquiries",
          href: "/owner/inquiries",
          label: "Inquiries",
          icon: "inquiries",
          matchPrefixes: ["/owner/inquiries"],
          description: "Manage seeker inquiries and conversations.",
          badgeSlot: inboxBadge,
        },
        {
          key: "visits",
          href: "/owner/visits",
          label: "Visits",
          icon: "visits",
          matchPrefixes: ["/owner/visits"],
          description: "Manage property visit appointments.",
        },
        {
          key: "reviews", href: "/owner/reviews", label: "Reviews", icon: "reviews",
          description: "Manage property ratings and replies.", matchPrefixes: ["/owner/reviews"],
        },
      ]}
      primaryAction={{ key: "new", href: "/owner/properties/new", label: "Add Property", icon: "add-property" }}
      activityBadgeSlot={<Suspense fallback={null}><InboxUnreadBadge unreadOnly /></Suspense>}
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
