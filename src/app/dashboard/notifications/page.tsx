import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { SeekerPortalHeader } from "@/components/dashboard/SeekerPortalHeader";
import { RoomAlertsPanel } from "@/components/dashboard/RoomAlertsPanel";
import { PortalLoadingShell } from "@/components/layout/PortalLoadingShell";
import { PortalPageHeader } from "@/components/layout/PortalPageHeader";
import { NotificationFeed } from "@/components/notifications/NotificationFeed";
import { NotificationPreferencesSection } from "@/components/notifications/NotificationPreferencesSection";
import { getMyNotificationPreferences } from "@/app/notifications/preference-actions";
import { Button } from "@/components/ui/button";
import { getMyRoomAlerts } from "@/lib/alerts/data";
import { requireRole } from "@/lib/auth/session";
import { getUserNotifications } from "@/lib/notifications/data";

interface SeekerNotificationsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

async function SeekerNotificationsContent({
  searchParams,
}: SeekerNotificationsPageProps) {
  const user = await requireRole(["seeker"], "/dashboard/notifications");
  const params = await searchParams;
  const pageParam = typeof params.page === "string" ? Number(params.page) : 1;

  const [result, roomAlerts, prefsResult] = await Promise.all([
    getUserNotifications({ page: pageParam }),
    getMyRoomAlerts(),
    getMyNotificationPreferences(),
  ]);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SeekerPortalHeader user={user} activeTab="notifications" />

      <main className="hh-portal-main">
        <PortalPageHeader
          eyebrow="Activity & Updates"
          title="Notifications"
          description="Track host replies, report updates, and account alerts for your HostelHelp seeker account."
          actions={
            <Button asChild variant="outline">
              <Link href="/dashboard">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Back to Dashboard</span>
              </Link>
            </Button>
          }
        />

        <RoomAlertsPanel status={roomAlerts.status} initialItems={roomAlerts.items} />

        <NotificationPreferencesSection
          role="seeker"
          initialPreferences={prefsResult.preferences}
          schemaAvailable={prefsResult.schemaAvailable}
        />

        <NotificationFeed
          key={result.page}
          items={result.items}
          unreadCount={result.unreadCount}
          totalCount={result.totalCount}
          page={result.page}
          totalPages={result.totalPages}
          hasError={result.hasError}
          basePath="/dashboard/notifications"
          emptyCtaHref="/search"
          emptyCtaLabel="Explore Stays"
        />
      </main>
    </div>
  );
}

export default function SeekerNotificationsPage({
  searchParams,
}: SeekerNotificationsPageProps) {
  return (
    <Suspense fallback={<PortalLoadingShell variant="list" />}>
      <SeekerNotificationsContent searchParams={searchParams} />
    </Suspense>
  );
}
