import { Suspense } from "react";
import Link from "next/link";
import { CheckCircle2, PlusCircle } from "lucide-react";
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

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              My Properties
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage drafts, edit rooms and photos, track pending reviews, and
              monitor live status across your stays.
            </p>
          </div>
          <Button asChild>
            <Link href="/owner/properties/new">
              <PlusCircle className="h-4 w-4" />
              <span>Add New Property</span>
            </Link>
          </Button>
        </div>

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
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-10">
          <div className="h-72 animate-pulse rounded-2xl bg-muted/60" />
        </div>
      }
    >
      <OwnerPropertiesContent searchParams={searchParams} />
    </Suspense>
  );
}
