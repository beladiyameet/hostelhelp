import { Suspense } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminUpcomingNotice } from "@/components/admin/AdminUpcomingNotice";
import { requireRole } from "@/lib/auth/session";

async function AdminUsersPlaceholderContent() {
  const user = await requireRole(["admin"], "/admin/users");

  return (
    <AdminShell
      user={user}
      activeNav="users"
      title="User Directory"
      description="Search users, review account status, suspend or reactivate accounts, and manage Verified Owner status."
    >
      <AdminUpcomingNotice
        phaseLabel="Scheduled for Phase 3"
        summary="This module will render the paginated User Directory with role/status filters, detail inspection, account suspension/reactivation with partial-failure handling, and Verified Owner badge controls."
      />
    </AdminShell>
  );
}

export default function AdminUsersPage() {
  return (
    <Suspense fallback={null}>
      <AdminUsersPlaceholderContent />
    </Suspense>
  );
}
