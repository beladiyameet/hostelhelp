import { Suspense } from "react";
import AdminCatalogsLoading from "@/app/admin/catalogs/loading";
import { AdminShell } from "@/components/admin/AdminShell";
import { CatalogsManagementView } from "@/components/admin/CatalogsManagementView";
import { getAdminCatalogs, getAdminOverviewStats } from "@/lib/admin/data";
import { requireRole } from "@/lib/auth/session";

async function AdminCatalogsContent() {
  const user = await requireRole(["admin"], "/admin/catalogs");

  const [catalogs, stats] = await Promise.all([
    getAdminCatalogs(),
    getAdminOverviewStats(),
  ]);

  return (
    <AdminShell
      user={user}
      activeNav="catalogs"
      title="Catalogs Management"
      description="Manage Cities, Colleges, and Amenities and control active visibility."
      badges={{
        pendingVerifications: stats.pendingVerificationCount,
        openReports: stats.reports.openCount + stats.reports.underReviewCount,
      }}
    >
      <CatalogsManagementView initialData={catalogs} />
    </AdminShell>
  );
}

export default function AdminCatalogsPage() {
  return (
    <Suspense fallback={<AdminCatalogsLoading />}>
      <AdminCatalogsContent />
    </Suspense>
  );
}
