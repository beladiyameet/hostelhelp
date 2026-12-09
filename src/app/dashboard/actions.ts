"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/session";
import { getCachedPublicCatalogs } from "@/lib/discovery/catalogs";
import {
  executeUpdateSeekerProfile,
  type SeekerProfileActionState,
} from "@/lib/seeker/profile";
import { createClient } from "@/lib/supabase/server";

/**
 * Updates editable profile fields for the authenticated Stay Seeker.
 * Strictly ignores protected columns (email, role, is_active, is_verified_owner, host_display_name).
 */
export async function updateSeekerProfileAction(
  _prevState: SeekerProfileActionState,
  formData: FormData
): Promise<SeekerProfileActionState> {
  const user = await getCurrentUser();
  const supabase = await createClient();

  const result = await executeUpdateSeekerProfile({
    actor: user ? { id: user.id, role: user.role } : null,
    input: {
      fullName: formData.get("fullName"),
      displayName: formData.get("displayName"),
      phone: formData.get("phone"),
      userType: formData.get("userType"),
      cityId: formData.get("cityId"),
      collegeId: formData.get("collegeId"),
      organizationName: formData.get("organizationName"),
    },
    loadCatalogs: async () => {
      const catalogs = await getCachedPublicCatalogs();
      return {
        cities: catalogs.cities.map((c) => ({ id: c.id, name: c.name })),
        colleges: catalogs.colleges.map((c) => ({
          id: c.id,
          cityId: c.cityId,
          name: c.name,
        })),
      };
    },
    updateProfile: async (seekerId, payload) => {
      const { error } = await supabase
        .from("profiles")
        .update(payload)
        .eq("id", seekerId);

      return {
        error: error ? { code: error.code, message: error.message } : null,
      };
    },
    updatePublicProfile: async (seekerId, payload) => {
      const { error } = await supabase
        .from("public_profiles")
        .update(payload)
        .eq("id", seekerId);

      return {
        error: error ? { code: error.code, message: error.message } : null,
      };
    },
  });

  if (result.status === "success") {
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/inquiries");
    revalidatePath("/dashboard/favourites");
  }

  return result;
}
