import { readPin } from "@/lib/maps/data";
import { LocationEditor } from "@/components/maps/LocationEditor";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PortalLoadingShell } from "@/components/layout/PortalLoadingShell";
import { OwnerPortalHeader } from "@/components/owner/OwnerPortalHeader";
import { OwnerPropertyWorkspace } from "@/components/owner/OwnerPropertyWorkspace";
import { secureUploadMode } from "@/lib/security/upload-availability";
import { requireRole } from "@/lib/auth/session";
import {
  getOwnerCatalogs,
  getOwnerPropertyDetail,
} from "@/lib/owner/data";
import { getSafeOwnerPropertiesReturn } from "@/lib/owner/validation";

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
  const returnHref = getSafeOwnerPropertiesReturn(queryParams.returnTo);

  const [property, catalogs] = await Promise.all([
    getOwnerPropertyDetail(id, user.id, user.hostDisplayName),
    getOwnerCatalogs(),
  ]);

  if (!property) {
    notFound();
  }

  const location=await readPin(id);
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <OwnerPortalHeader user={user} activeTab="properties" />

      <main className="hh-portal-main">
        {queryParams.pinError==="1"&&<p role="alert">Draft created. The pin could not be saved, so please try again below.</p>}
        <LocationEditor id={id} {...location}/>
        <OwnerPropertyWorkspace
          property={property}
          uploadMode={secureUploadMode()}
          hostedUploadLimit={process.env.VERCEL === "1"}
          cities={catalogs.cities}
          colleges={catalogs.colleges}
          amenitiesCatalog={catalogs.amenities}
          ownerId={user.id}
          initialHostDisplayName={user.hostDisplayName}
          justCreated={queryParams.created === "1"}
          initialPreview={queryParams.preview === "1"}
          returnHref={returnHref}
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
    <Suspense fallback={<PortalLoadingShell variant="detail" />}>
      <OwnerPropertyDetailContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
