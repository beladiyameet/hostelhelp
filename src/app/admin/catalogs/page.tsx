import { Suspense } from "react";
import AdminCatalogsLoading from "@/app/admin/catalogs/loading";
import { AdminShell } from "@/components/admin/AdminShell";
import { CatalogsManagementView } from "@/components/admin/CatalogsManagementView";
import { getAdminCatalogs, getAdminOverviewStats } from "@/lib/admin/data";
import { getAdminSidebarBadges } from "@/lib/admin/format";
import { requireRole } from "@/lib/auth/session";

async function AdminCatalogsContent() {
  const user = await requireRole(["admin"], "/admin/catalogs");

  const [catalogs, stats] = await Promise.all([
    getAdminCatalogs(),
    getAdminOverviewStats({ lite: true }),
  ]);

  return (
    <AdminShell
      user={user}
      activeNav="catalogs"
      title="Catalogs"
      description="Manage which cities, colleges and amenities appear in the app."
      badges={getAdminSidebarBadges(stats)}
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
