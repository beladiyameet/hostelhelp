import { Suspense } from "react";
import Link from "next/link";
import { CheckCircle2, PlusCircle } from "lucide-react";
import { PortalLoadingShell } from "@/components/layout/PortalLoadingShell";
import { PortalPageHeader } from "@/components/layout/PortalPageHeader";
import { OwnerPortalHeader } from "@/components/owner/OwnerPortalHeader";
import { OwnerPropertiesBrowser } from "@/components/owner/OwnerPropertiesBrowser";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import { getOwnerDashboardOverview } from "@/lib/owner/data";

async function OwnerPropertiesContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [user, params] = await Promise.all([
    requireRole(["owner"], "/owner/properties"),
    searchParams,
  ]);
  const overview = await getOwnerDashboardOverview(user.id);
  const justDeleted = params.deleted === "1";

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <OwnerPortalHeader user={user} activeTab="properties" />

      <main className="hh-portal-main">
        <PortalPageHeader
          eyebrow="Listings & Verification"
          title="My Properties"
          description="Manage drafts, edit rooms and photos, track pending reviews, and monitor live status across your stays."
          actions={
            <Button asChild>
              <Link href="/owner/properties/new">
                <PlusCircle className="h-4 w-4" aria-hidden="true" />
                <span>Add Property</span>
              </Link>
            </Button>
          }
        />

        {justDeleted ? (
          <div
            role="status"
            className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-950"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
            <span>Draft property and its uploaded photos were deleted.</span>
          </div>
        ) : null}

        <OwnerPropertiesBrowser properties={overview.properties} />
      </main>
    </div>
  );
}

export default function OwnerPropertiesPage({
  searchParams,
}: PageProps<"/owner/properties">) {
  return (
    <Suspense fallback={<PortalLoadingShell variant="list" />}>
      <OwnerPropertiesContent searchParams={searchParams} />
    </Suspense>
  );
}
