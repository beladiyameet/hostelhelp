import "server-only";

import { cache } from "react";
import { getCurrentUser } from "@/lib/auth/session";
import {
  getPublicListingSummariesByIds,
  type PublicListingSummary,
} from "@/lib/discovery/data";
import { createClient } from "@/lib/supabase/server";
import type { UserRole } from "@/types/accommodation";

export type SavedFavouriteItem =
  | {
      favouriteId: string;
      propertyId: string;
      savedAt: string;
      available: true;
      listing: PublicListingSummary;
    }
  | {
      favouriteId: string;
      propertyId: string;
      savedAt: string;
      available: false;
    };

export interface ViewerFavouriteIdsResult {
  viewerRole: UserRole | null;
  favouritedIds: Set<string>;
}

/**
 * Per-request cached loader returning the current viewer's role and saved
 * property IDs (0 queries for guests and non-seekers, 1 query for seekers).
 * Must be invoked only inside request-bound or Suspense-wrapped subtrees.
 */
export const getViewerFavouriteIdsCached = cache(
  async (): Promise<ViewerFavouriteIdsResult> => {
    const user = await getCurrentUser();
    if (!user) {
      return { viewerRole: null, favouritedIds: new Set<string>() };
    }

    if (user.role !== "seeker") {
      return { viewerRole: user.role, favouritedIds: new Set<string>() };
    }

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("favourites")
      .select("property_id")
      .eq("seeker_id", user.id);

    if (error) {
      console.error("Error loading viewer favourites:", error.message);
      return { viewerRole: user.role, favouritedIds: new Set<string>() };
    }

    const ids = new Set<string>();
    for (const row of data ?? []) {
      if (typeof row.property_id === "string") {
        ids.add(row.property_id.toLowerCase());
      }
    }

    return {
      viewerRole: user.role,
      favouritedIds: ids,
    };
  }
);

/**
 * Loads the authenticated Seeker's saved stays ordered newest-first, hydrating
 * publicly eligible properties and isolating unavailable stays safely.
 */
export async function getSeekerFavouritesData(seekerId: string): Promise<{
  items: SavedFavouriteItem[];
  hasError: boolean;
}> {
  const supabase = await createClient();
  const { data: rows, error } = await supabase
    .from("favourites")
    .select("id, property_id, created_at")
    .eq("seeker_id", seekerId)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error loading seeker favourites:", error.message);
    return { items: [], hasError: true };
  }

  const favouriteRows = (rows ?? []) as Array<{
    id: string;
    property_id: string;
    created_at: string;
  }>;

  if (favouriteRows.length === 0) {
    return { items: [], hasError: false };
  }

  const propertyIds = favouriteRows.map((row) => row.property_id);
  const { listings, hasError } = await getPublicListingSummariesByIds(propertyIds);

  if (hasError) {
    return { items: [], hasError: true };
  }

  const listingMap = new Map<string, PublicListingSummary>();
  for (const listing of listings) {
    listingMap.set(listing.id.toLowerCase(), listing);
  }

  const items: SavedFavouriteItem[] = favouriteRows.map((fav) => {
    const matched = listingMap.get(fav.property_id.toLowerCase());
    if (matched) {
      return {
        favouriteId: fav.id,
        propertyId: fav.property_id,
        savedAt: fav.created_at,
        available: true,
        listing: matched,
      };
    }

    return {
      favouriteId: fav.id,
      propertyId: fav.property_id,
      savedAt: fav.created_at,
      available: false,
    };
  });

  return { items, hasError: false };
}

export interface SavedPropertyThumbnail {
  propertyId: string;
  title: string;
  coverImageUrl: string | null;
  coverImageAlt: string | null;
}

export async function getSeekerSavedThumbnailData(
  seekerId: string,
  limit = 3
): Promise<{ thumbnails: SavedPropertyThumbnail[]; hasError: boolean }> {
  const supabase = await createClient();
  const { data: rows, error } = await supabase
    .from("favourites")
    .select("property_id")
    .eq("seeker_id", seekerId)
    .order("created_at", { ascending: false })
    .limit(Math.max(1, Math.min(limit, 3)));

  if (error) {
    return { thumbnails: [], hasError: true };
  }

  const propertyIds = (rows ?? []).map((row) => row.property_id);
  if (propertyIds.length === 0) {
    return { thumbnails: [], hasError: false };
  }

  const { listings, hasError } =
    await getPublicListingSummariesByIds(propertyIds);
  if (hasError) {
    return { thumbnails: [], hasError: true };
  }

  const listingMap = new Map(listings.map((item) => [item.id, item]));
  return {
    thumbnails: propertyIds
      .map((propertyId) => listingMap.get(propertyId))
      .filter((item): item is PublicListingSummary => Boolean(item))
      .slice(0, limit)
      .map((item) => ({
        propertyId: item.id,
        title: item.title,
        coverImageUrl: item.coverImageUrl,
        coverImageAlt: item.coverImageAlt,
      })),
    hasError: false,
  };
}
