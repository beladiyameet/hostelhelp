import type { UserRole } from "@/types/accommodation";
import {
  mapFavouriteMutationError,
  validateFavouritePropertyId,
  type FavouriteActionResult,
} from "@/lib/favourites/validation";

export interface FavouriteDbError {
  code?: string;
  message?: string;
}

export interface FavouriteActor {
  id: string;
  role: UserRole;
}

export interface ToggleFavouriteDeps {
  actor: FavouriteActor | null;
  propertyId: unknown;
  intent?: "add" | "remove";
  findExistingFavourite: (
    seekerId: string,
    propertyId: string
  ) => Promise<{ exists: boolean; error: FavouriteDbError | null }>;
  insertFavourite: (
    seekerId: string,
    propertyId: string
  ) => Promise<{ error: FavouriteDbError | null }>;
  deleteFavourite: (
    seekerId: string,
    propertyId: string
  ) => Promise<{ error: FavouriteDbError | null }>;
}

/**
 * Executes Seeker-only add/remove/toggle logic against public.favourites cleanly
 * handling duplicate constraints (23505) and RLS rejection (42501).
 */
export async function executeToggleFavourite(
  deps: ToggleFavouriteDeps
): Promise<FavouriteActionResult> {
  const validation = validateFavouritePropertyId(deps.propertyId);
  if (!validation.valid) {
    return { status: "error", message: validation.message };
  }

  if (!deps.actor) {
    return {
      status: "error",
      message: "Please sign in with a Seeker account to save stays.",
    };
  }

  if (deps.actor.role !== "seeker") {
    return {
      status: "error",
      message: "Only Stay Seeker accounts can save favourite listings.",
    };
  }

  const propertyId = validation.propertyId;
  const seekerId = deps.actor.id;

  if (deps.intent === "remove") {
    const { error: deleteError } = await deps.deleteFavourite(seekerId, propertyId);
    if (deleteError) {
      return {
        status: "error",
        message: mapFavouriteMutationError(deleteError),
      };
    }
    return {
      status: "removed",
      isFavourited: false,
      message: "Removed from your favourites.",
    };
  }

  if (deps.intent !== "add") {
    const existing = await deps.findExistingFavourite(seekerId, propertyId);
    if (existing.error) {
      return {
        status: "error",
        message: mapFavouriteMutationError(existing.error),
      };
    }

    if (existing.exists) {
      const { error: deleteError } = await deps.deleteFavourite(seekerId, propertyId);
      if (deleteError) {
        return {
          status: "error",
          message: mapFavouriteMutationError(deleteError),
        };
      }
      return {
        status: "removed",
        isFavourited: false,
        message: "Removed from your favourites.",
      };
    }
  }

  const { error: insertError } = await deps.insertFavourite(seekerId, propertyId);
  if (insertError) {
    // Idempotent duplicate click protection via unique(seeker_id, property_id)
    if (insertError.code === "23505") {
      return {
        status: "added",
        isFavourited: true,
        message: "Saved to your favourites.",
      };
    }

    return {
      status: "error",
      message: mapFavouriteMutationError(insertError),
    };
  }

  return {
    status: "added",
    isFavourited: true,
    message: "Saved to your favourites.",
  };
}
