import { Suspense } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminUpcomingNotice } from "@/components/admin/AdminUpcomingNotice";
import { requireRole } from "@/lib/auth/session";

async function AdminReportsPlaceholderContent() {
  const user = await requireRole(["admin"], "/admin/reports");

  return (
    <AdminShell
      user={user}
      activeNav="reports"
      title="Listing Reports"
      description="Review Seeker property reports and record moderation outcomes."
    >
      <AdminUpcomingNotice
        phaseLabel="Scheduled for Phase 4"
        summary="This module will list property reports with status filtering, cross-page search, detailed inspection modal, and resolution moderation actions."
      />
    </AdminShell>
  );
}

export default function AdminReportsPage() {
  return (
    <Suspense fallback={null}>
      <AdminReportsPlaceholderContent />
    </Suspense>
  );
}
