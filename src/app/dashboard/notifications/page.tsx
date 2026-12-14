import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { SeekerPortalHeader } from "@/components/dashboard/SeekerPortalHeader";
import { NotificationFeed } from "@/components/notifications/NotificationFeed";
import { Button } from "@/components/ui/button";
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

  const result = await getUserNotifications({ page: pageParam });

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SeekerPortalHeader user={user} activeTab="notifications" />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              Activity &amp; Updates
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Notifications
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Track host replies, report updates, and account alerts for your
              HostelHelp seeker account.
            </p>
          </div>

          <Button asChild variant="outline">
            <Link href="/dashboard">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Dashboard</span>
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
          basePath="/dashboard/notifications"
          emptyCtaHref="/search"
          emptyCtaLabel="Explore Verified Stays"
        />
      </main>
    </div>
  );
}

export default function SeekerNotificationsPage({
  searchParams,
}: SeekerNotificationsPageProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background">
          <div className="h-16 border-b border-border bg-card" />
          <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
            <div className="h-9 w-56 animate-pulse rounded-xl bg-muted" />
            <div className="h-14 animate-pulse rounded-2xl border border-border bg-card" />
            <div className="h-28 animate-pulse rounded-2xl border border-border bg-card" />
            <div className="h-28 animate-pulse rounded-2xl border border-border bg-card" />
          </div>
        </div>
      }
    >
      <SeekerNotificationsContent searchParams={searchParams} />
    </Suspense>
  );
}
