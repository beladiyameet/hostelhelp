import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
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
    <div className="min-h-screen bg-background">
      <OwnerPortalHeader user={user} activeTab="notifications" />

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              Host Activity &amp; Moderation Updates
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Notifications
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Review new stay inquiries, seeker messages, listing verification
              results, and verified host updates.
            </p>
          </div>

          <Button asChild variant="outline">
            <Link href="/owner">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Owner Portal</span>
            </Link>
          </Button>
        </div>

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
          emptyCtaLabel="Manage Properties"
        />
      </main>
    </div>
  );
}

export default function OwnerNotificationsPage({
  searchParams,
}: OwnerNotificationsPageProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background">
          <div className="h-16 border-b border-border bg-card" />
          <div className="mx-auto max-w-5xl space-y-4 px-4 py-8 sm:px-6 lg:px-8">
            <div className="h-9 w-56 animate-pulse rounded-xl bg-muted" />
            <div className="h-14 animate-pulse rounded-2xl border border-border bg-card" />
            <div className="h-28 animate-pulse rounded-2xl border border-border bg-card" />
            <div className="h-28 animate-pulse rounded-2xl border border-border bg-card" />
          </div>
        </div>
      }
    >
      <OwnerNotificationsContent searchParams={searchParams} />
    </Suspense>
  );
}
