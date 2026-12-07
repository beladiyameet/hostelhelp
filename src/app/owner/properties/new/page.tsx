import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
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

      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div>
          <Link
            href="/owner"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Dashboard</span>
          </Link>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Add New Property
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Step 1: Create your property draft. You can configure room options,
            amenities, upload photos, and submit for admin verification next.
          </p>
        </div>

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
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl px-4 py-10">
          <div className="h-80 animate-pulse rounded-2xl bg-muted/60" />
        </div>
      }
    >
      <NewPropertyContent />
    </Suspense>
  );
}
