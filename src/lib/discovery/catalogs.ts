import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { getAnonPublicSupabaseClient } from "@/lib/supabase/public";

export interface CachedCityItem {
  id: string;
  name: string;
  slug: string;
  state: string;
  tagline: string | null;
  isLaunchCity: boolean;
}

export interface CachedCollegeItem {
  id: string;
  cityId: string;
  name: string;
  shortName: string | null;
  slug: string;
  locality: string;
}

export interface CachedAmenityItem {
  id: string;
  name: string;
  slug: string;
  category: string;
  iconName: string | null;
}

export interface CachedPublicCatalogs {
  cities: CachedCityItem[];
  colleges: CachedCollegeItem[];
  amenities: CachedAmenityItem[];
}

/**
 * Cached loader for public non-PII catalog tables (cities, colleges, amenities).
 * Avoids repeated catalog queries across /search and /owner/properties/* renders.
 */
export async function getCachedPublicCatalogs(): Promise<CachedPublicCatalogs> {
  "use cache";
  cacheLife("minutes");
  cacheTag("public-catalogs");

  const supabase = getAnonPublicSupabaseClient();

  const [citiesRes, collegesRes, amenitiesRes] = await Promise.all([
    supabase
      .from("cities")
      .select("id, name, slug, state, tagline, is_launch_city")
      .eq("is_active", true)
      .order("display_order", { ascending: true })
      .order("name", { ascending: true }),
    supabase
      .from("colleges")
      .select("id, city_id, name, short_name, slug, locality")
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase
      .from("amenities")
      .select("id, name, slug, category, icon_name")
      .eq("is_active", true)
      .order("category", { ascending: true })
      .order("name", { ascending: true }),
  ]);

  if (citiesRes.error) {
    console.error("Error loading cached cities:", citiesRes.error.message);
  }
  if (collegesRes.error) {
    console.error("Error loading cached colleges:", collegesRes.error.message);
  }
  if (amenitiesRes.error) {
    console.error("Error loading cached amenities:", amenitiesRes.error.message);
  }

  return {
    cities: (citiesRes.data ?? []).map((city) => ({
      id: city.id,
      name: city.name,
      slug: city.slug,
      state: city.state,
      tagline: city.tagline,
      isLaunchCity: city.is_launch_city,
    })),
    colleges: (collegesRes.data ?? []).map((college) => ({
      id: college.id,
      cityId: college.city_id,
      name: college.name,
      shortName: college.short_name,
      slug: college.slug,
      locality: college.locality,
    })),
    amenities: (amenitiesRes.data ?? []).map((amenity) => ({
      id: amenity.id,
      name: amenity.name,
      slug: amenity.slug,
      category: amenity.category,
      iconName: amenity.icon_name,
    })),
  };
}
