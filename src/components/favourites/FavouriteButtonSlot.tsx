import { FavouriteToggleButton } from "@/components/favourites/FavouriteToggleButton";
import { getViewerFavouriteIdsCached } from "@/lib/favourites/data";

interface FavouriteButtonSlotProps {
  propertyId: string;
  loginRedirectPath?: string;
  variant?: "icon" | "full";
}

/**
 * Request-cached Server Component wrapper resolving the viewer's Seeker status
 * and saved property IDs inside a Suspense boundary so public routes stay cache-clean.
 */
export async function FavouriteButtonSlot({
  propertyId,
  loginRedirectPath,
  variant = "icon",
}: FavouriteButtonSlotProps) {
  const { viewerRole, favouritedIds } = await getViewerFavouriteIdsCached();
  const isFavourited = favouritedIds.has(propertyId.toLowerCase());

  return (
    <FavouriteToggleButton
      propertyId={propertyId}
      initialIsFavourited={isFavourited}
      viewerRole={viewerRole}
      loginRedirectPath={loginRedirectPath}
      variant={variant}
    />
  );
}
