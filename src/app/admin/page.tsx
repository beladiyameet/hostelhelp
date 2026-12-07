import { Suspense } from "react";
import { AdminOverviewView } from "@/components/admin/AdminOverviewView";
import { AdminShell } from "@/components/admin/AdminShell";
import { requireRole } from "@/lib/auth/session";
import {
  getAdminOverviewStats,
  getAdminReports,
  getAdminVerificationQueue,
} from "@/lib/admin/data";

async function AdminOverviewContent() {
  const user = await requireRole(["admin"], "/admin");

  const [stats, pendingQueue, openReports] = await Promise.all([
    getAdminOverviewStats(),
    getAdminVerificationQueue({ decision: "pending", page: 1, pageSize: 5 }),
    getAdminReports({ status: "open", page: 1, pageSize: 5 }),
  ]);

  return (
    <AdminShell
      user={user}
      activeNav="overview"
      title="Platform Overview"
      description="Live property lifecycle counts, user directory totals, and moderation items awaiting review."
      badges={{
        pendingVerifications: stats.pendingVerificationCount,
        openReports: stats.reports.openCount,
      }}
    >
      <AdminOverviewView
        stats={stats}
        pendingVerifications={pendingQueue.items}
        openReports={openReports.items}
      />
    </AdminShell>
  );
}

export default function AdminOverviewPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background p-6 lg:pl-72">
          <div className="mx-auto max-w-7xl space-y-6">
            <div className="h-20 animate-pulse rounded-2xl border border-border bg-card" />
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {Array.from({ length: 4 }).map((_, index) => (
                <div
                  key={index}
                  className="h-36 animate-pulse rounded-2xl border border-border bg-card"
                />
              ))}
            </div>
          </div>
        </div>
      }
    >
      <AdminOverviewContent />
    </Suspense>
  );
}
