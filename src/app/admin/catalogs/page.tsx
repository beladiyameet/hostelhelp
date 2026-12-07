import { Suspense } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminUpcomingNotice } from "@/components/admin/AdminUpcomingNotice";
import { requireRole } from "@/lib/auth/session";

async function AdminCatalogsPlaceholderContent() {
  const user = await requireRole(["admin"], "/admin/catalogs");

  return (
    <AdminShell
      user={user}
      activeNav="catalogs"
      title="Catalogs Management"
      description="Manage Cities, Colleges, and Amenities and control active visibility."
    >
      <AdminUpcomingNotice
        phaseLabel="Scheduled for Phase 4"
        summary="This module will provide tabbed management for Cities, Colleges, and Amenities with create/edit dialogs and active/inactive toggling."
      />
    </AdminShell>
  );
}

export default function AdminCatalogsPage() {
  return (
    <Suspense fallback={null}>
      <AdminCatalogsPlaceholderContent />
    </Suspense>
  );
}
