"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/session";
import { executeToggleFavourite } from "@/lib/favourites/service";
import type { FavouriteActionResult } from "@/lib/favourites/validation";
import { createClient } from "@/lib/supabase/server";

/**
 * Saves, removes, or toggles a property in the authenticated Seeker's favourites.
 */
export async function toggleFavouriteAction(input: {
  propertyId: string;
  intent?: "add" | "remove";
}): Promise<FavouriteActionResult> {
  const user = await getCurrentUser();
  const supabase = await createClient();

  const result = await executeToggleFavourite({
    actor: user ? { id: user.id, role: user.role } : null,
    propertyId: input.propertyId,
    intent: input.intent,
    findExistingFavourite: async (seekerId, propertyId) => {
      const { data, error } = await supabase
        .from("favourites")
        .select("id")
        .eq("seeker_id", seekerId)
        .eq("property_id", propertyId)
        .maybeSingle();

      return {
        exists: Boolean(data?.id),
        error: error ? { code: error.code, message: error.message } : null,
      };
    },
    insertFavourite: async (seekerId, propertyId) => {
      const { error } = await supabase.from("favourites").insert({
        seeker_id: seekerId,
        property_id: propertyId,
      });

      return {
        error: error ? { code: error.code, message: error.message } : null,
      };
    },
    deleteFavourite: async (seekerId, propertyId) => {
      const { error } = await supabase
        .from("favourites")
        .delete()
        .eq("seeker_id", seekerId)
        .eq("property_id", propertyId);

      return {
        error: error ? { code: error.code, message: error.message } : null,
      };
    },
  });

  if (result.status === "added" || result.status === "removed") {
    revalidatePath("/dashboard/favourites");
    revalidatePath("/dashboard");
    revalidatePath(`/properties/${input.propertyId}`);
  }

  return result;
}
