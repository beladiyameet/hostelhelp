import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PortalLoadingShell } from "@/components/layout/PortalLoadingShell";
import { PortalPageHeader } from "@/components/layout/PortalPageHeader";
import { NotificationFeed } from "@/components/notifications/NotificationFeed";
import { OwnerPortalHeader } from "@/components/owner/OwnerPortalHeader";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import { getUserNotifications } from "@/lib/notifications/data";

interface OwnerNotificationsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

async function OwnerNotificationsContent({
  searchParams,
}: OwnerNotificationsPageProps) {
  const user = await requireRole(["owner"], "/owner/notifications");
  const params = await searchParams;
  const pageParam = typeof params.page === "string" ? Number(params.page) : 1;

  const result = await getUserNotifications({ page: pageParam });

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <OwnerPortalHeader user={user} activeTab="notifications" />

      <main className="hh-portal-main">
        <PortalPageHeader
          eyebrow="Host Activity & Moderation Updates"
          title="Notifications"
          description="Review new stay inquiries, seeker messages, listing verification results, and verified host updates."
          actions={
            <Button asChild variant="outline">
              <Link href="/owner">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Back to Dashboard</span>
              </Link>
            </Button>
          }
        />

        <NotificationFeed
          key={result.page}
          items={result.items}
          unreadCount={result.unreadCount}
          totalCount={result.totalCount}
          page={result.page}
          totalPages={result.totalPages}
          hasError={result.hasError}
          basePath="/owner/notifications"
          emptyCtaHref="/owner/properties"
          emptyCtaLabel="My Properties"
        />
      </main>
    </div>
  );
}

export default function OwnerNotificationsPage({
  searchParams,
}: OwnerNotificationsPageProps) {
  return (
    <Suspense fallback={<PortalLoadingShell variant="list" />}>
      <OwnerNotificationsContent searchParams={searchParams} />
    </Suspense>
  );
}
