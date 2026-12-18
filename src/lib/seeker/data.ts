import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { SeekerUserType } from "@/lib/seeker/profile";

export interface SeekerEditableProfileData {
  fullName: string;
  displayName: string;
  email: string;
  phone: string | null;
  userType: SeekerUserType;
  cityId: string | null;
  collegeId: string | null;
  organizationName: string | null;
}

/**
 * Loads editable profile fields and read-only email for the authenticated Seeker.
 */
export async function getSeekerEditableProfile(
  seekerId: string
): Promise<SeekerEditableProfileData | null> {
  const supabase = await createClient();

  const [profileRes, publicProfileRes] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "full_name, email, phone, user_type, city_id, college_id, organization_name"
      )
      .eq("id", seekerId)
      .maybeSingle(),
    supabase
      .from("public_profiles")
      .select("display_name")
      .eq("id", seekerId)
      .maybeSingle(),
  ]);

  if (profileRes.error || !profileRes.data) {
    console.error(
      "Error loading seeker editable profile:",
      profileRes.error?.message
    );
    return null;
  }

  const p = profileRes.data;
  const userType: SeekerUserType =
    p.user_type === "working_professional" ? "working_professional" : "student";

  return {
    fullName: p.full_name,
    displayName: publicProfileRes.data?.display_name ?? p.full_name,
    email: p.email,
    phone: p.phone ?? null,
    userType,
    cityId: p.city_id ?? null,
    collegeId: p.college_id ?? null,
    organizationName: p.organization_name ?? null,
  };
}

/**
 * Loads the count of saved favourite properties for the authenticated Seeker.
 */
export async function getSeekerSavedCount(seekerId: string): Promise<number> {
  const result = await getSeekerSavedCountResult(seekerId);
  return result.hasError ? 0 : result.count;
}

export async function getSeekerSavedCountResult(
  seekerId: string
): Promise<{ count: number; hasError: boolean }> {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("favourites")
    .select("id", { count: "exact", head: true })
    .eq("seeker_id", seekerId);

  if (error) {
    console.error("Error counting seeker favourites:", error.message);
    return { count: 0, hasError: true };
  }

  return { count: count ?? 0, hasError: false };
}
