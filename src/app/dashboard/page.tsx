import { Suspense } from "react";
import Link from "next/link";
import { Compass, MessageSquare, ShieldCheck } from "lucide-react";
import { SeekerPortalHeader } from "@/components/dashboard/SeekerPortalHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/session";
import { getUnreadInboxCounts } from "@/lib/inquiries/data";

async function SeekerDashboardContent() {
  const user = await requireRole(["seeker"], "/dashboard");
  const unreadCounts = await getUnreadInboxCounts();

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SeekerPortalHeader user={user} activeTab="overview" />

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <Card>
          <CardContent className="p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground">
                <ShieldCheck
                  className="h-3.5 w-3.5 text-primary"
                  aria-hidden="true"
                />
                <span>Stay Seeker</span>
              </span>
              <span className="font-mono text-xs text-muted-foreground">
                Verified Server Session
              </span>
            </div>

            <h1 className="mt-4 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Seeker Dashboard
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">
              Your HostelHelp seeker session is active and verified against
              PostgreSQL RLS.
            </p>

            <dl className="mt-6 grid gap-4 rounded-xl border border-border/80 bg-muted/40 p-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Signed In As
                </dt>
                <dd className="mt-1 text-sm font-semibold text-foreground">
                  {user.fullName}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Email
                </dt>
                <dd className="mt-1 text-sm font-medium text-foreground">
                  {user.email}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Account Role
                </dt>
                <dd className="mt-1 text-sm font-medium text-foreground">
                  Stay Seeker
                  {user.userType
                    ? ` (${user.userType === "student" ? "Student" : "Working Professional"})`
                    : ""}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Public Display Name
                </dt>
                <dd className="mt-1 text-sm font-medium text-foreground">
                  {user.displayName}
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <div className="grid gap-4 sm:grid-cols-2">
          <Card>
            <CardContent className="flex h-full flex-col justify-between gap-4 p-6">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-foreground">
                    My Inquiries &amp; Conversations
                  </h2>
                  {unreadCounts.totalUnread > 0 && (
                    <span className="rounded-full bg-primary px-2.5 py-0.5 text-xs font-bold text-primary-foreground">
                      {unreadCounts.totalUnread} unread
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  Message verified hostel and PG owners directly, schedule
                  visits, and track your inquiries in real time.
                </p>
              </div>

              <Button asChild className="w-full sm:w-auto">
                <Link href="/dashboard/inquiries">
                  <MessageSquare className="h-4 w-4" aria-hidden="true" />
                  <span>Open Inquiries Inbox</span>
                </Link>
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex h-full flex-col justify-between gap-4 p-6">
              <div>
                <h2 className="text-base font-bold text-foreground">
                  Discover Verified Stays
                </h2>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  Browse admin-approved hostels, PGs, and student rooms across
                  Surat and Gujarat cities.
                </p>
              </div>

              <Button asChild variant="outline" className="w-full sm:w-auto">
                <Link href="/search">
                  <Compass className="h-4 w-4" aria-hidden="true" />
                  <span>Browse Properties</span>
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl px-4 py-12">
          <div className="h-64 animate-pulse rounded-2xl bg-muted/60" />
        </div>
      }
    >
      <SeekerDashboardContent />
    </Suspense>
  );
}
