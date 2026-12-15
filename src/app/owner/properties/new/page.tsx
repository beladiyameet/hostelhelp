import { Suspense } from "react";
import { PortalLoadingShell } from "@/components/layout/PortalLoadingShell";
import { PortalPageHeader } from "@/components/layout/PortalPageHeader";
import { OwnerPortalHeader } from "@/components/owner/OwnerPortalHeader";
import { PropertyDetailsForm } from "@/components/owner/PropertyDetailsForm";
import { requireRole } from "@/lib/auth/session";
import { getOwnerCatalogs } from "@/lib/owner/data";

async function NewPropertyContent() {
  const user = await requireRole(["owner"], "/owner/properties/new");
  const catalogs = await getOwnerCatalogs();

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <OwnerPortalHeader user={user} activeTab="new" />

      <main className="hh-portal-main-narrow">
        <PortalPageHeader
          backHref="/owner"
          backLabel="Back to Dashboard"
          eyebrow="Step 1 of Listing Setup"
          title="Add Property"
          description="Create your property draft. You can configure room options, amenities, upload photos, and submit for admin verification next."
        />

        <PropertyDetailsForm
          mode="create"
          cities={catalogs.cities}
          colleges={catalogs.colleges}
          canEditMaterialDetails={true}
          canToggleAvailability={false}
        />
      </main>
    </div>
  );
}

export default function NewPropertyPage() {
  return (
    <Suspense fallback={<PortalLoadingShell variant="form" narrow />}>
      <NewPropertyContent />
    </Suspense>
  );
}
