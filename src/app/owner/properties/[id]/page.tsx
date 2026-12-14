import { Suspense } from "react";
import { notFound } from "next/navigation";
import { OwnerPortalHeader } from "@/components/owner/OwnerPortalHeader";
import { OwnerPropertyWorkspace } from "@/components/owner/OwnerPropertyWorkspace";
import { requireRole } from "@/lib/auth/session";
import {
  getOwnerCatalogs,
  getOwnerPropertyDetail,
} from "@/lib/owner/data";

async function OwnerPropertyDetailContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const [queryParams, user] = await Promise.all([
    searchParams,
    requireRole(["owner"], `/owner/properties/${id}`),
  ]);

  const [property, catalogs] = await Promise.all([
    getOwnerPropertyDetail(id, user.id, user.hostDisplayName),
    getOwnerCatalogs(),
  ]);

  if (!property) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <OwnerPortalHeader user={user} activeTab="properties" />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <OwnerPropertyWorkspace
          property={property}
          cities={catalogs.cities}
          colleges={catalogs.colleges}
          amenitiesCatalog={catalogs.amenities}
          ownerId={user.id}
          initialHostDisplayName={user.hostDisplayName}
          justCreated={queryParams.created === "1"}
        />
      </main>
    </div>
  );
}

export default function OwnerPropertyDetailPage({
  params,
  searchParams,
}: PageProps<"/owner/properties/[id]">) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl px-4 py-10">
          <div className="h-96 animate-pulse rounded-2xl bg-muted/60" />
        </div>
      }
    >
      <OwnerPropertyDetailContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
