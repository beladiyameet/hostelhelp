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
  const abortController = new AbortController();
  const timeout = setTimeout(() => abortController.abort(), 5_000);

  let citiesRes;
  let collegesRes;
  let amenitiesRes;

  try {
    [citiesRes, collegesRes, amenitiesRes] = await Promise.all([
      supabase
        .from("cities")
        .select("id, name, slug, state, tagline, is_launch_city")
        .eq("is_active", true)
        .order("display_order", { ascending: true })
        .order("name", { ascending: true })
        .abortSignal(abortController.signal),
      supabase
        .from("colleges")
        .select("id, city_id, name, short_name, slug, locality")
        .eq("is_active", true)
        .order("name", { ascending: true })
        .abortSignal(abortController.signal),
      supabase
        .from("amenities")
        .select("id, name, slug, category, icon_name")
        .eq("is_active", true)
        .order("category", { ascending: true })
        .order("name", { ascending: true })
        .abortSignal(abortController.signal),
    ]);
  } catch (error) {
    if (abortController.signal.aborted) {
      throw new Error("Public catalog request timed out");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }

  const catalogError =
    citiesRes.error ?? collegesRes.error ?? amenitiesRes.error;
  if (catalogError) {
    throw new Error(
      `Public catalog request failed: ${catalogError.message}`
    );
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

export async function getPublicCatalogsWithFallback(): Promise<CachedPublicCatalogs> {
  try {
    return await getCachedPublicCatalogs();
  } catch (error) {
    console.error(
      "Public catalog request unavailable:",
      error instanceof Error ? error.message : "Unknown catalog error"
    );
    return {
      cities: [],
      colleges: [],
      amenities: [],
    };
  }
}

export async function getPublicCatalogsWithFallbackResult(): Promise<{
  catalogs: CachedPublicCatalogs;
  hasError: boolean;
}> {
  try {
    return {
      catalogs: await getCachedPublicCatalogs(),
      hasError: false,
    };
  } catch (error) {
    console.error(
      "Public catalog request unavailable:",
      error instanceof Error ? error.message : "Unknown catalog error"
    );
    return {
      catalogs: { cities: [], colleges: [], amenities: [] },
      hasError: true,
    };
  }
}
