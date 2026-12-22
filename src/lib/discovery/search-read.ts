import { MAP_LIMIT, type Bounds } from "@/lib/maps/validation";
import { diagnose, timed } from "@/lib/runtime-diagnostics";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SEARCH_PAGE_SIZE, UUID_PATTERN } from "./constants";
import { isOutOfRangeSearchPageError, type DiscoverySearchFilters } from "./search-params";

function sanitizePostgrestSearchTerm(value: string): string {
  return value
    .replaceAll("\\", "")
    .replaceAll("%", "")
    .replaceAll("_", "")
    .replaceAll(",", " ")
    .replaceAll("(", " ")
    .replaceAll(")", " ")
    .replaceAll("*", "")
    .trim();
}

type SearchCatalog = {
  amenities: readonly { id: string; slug: string }[];
  hasError?: boolean;
};

/** Return null on a failed read. An empty page can still have a nonzero count. */
export async function readSearchPage(
  client: SupabaseClient,
  filters: DiscoverySearchFilters,
  catalog: SearchCatalog,
  columns: string,
  options: { map?: boolean; area?: Bounds | null; onError?:(code:string)=>void } = {}
): Promise<{ rows: unknown[]; count: number } | null> {
  const empty = { rows: [], count: 0 };
  const amenities = new Set<string>();
  if (filters.amenities.length) {
    if (catalog.hasError) return null;
    const ids = new Map<string, string>();
    for (const item of catalog.amenities) {
      ids.set(item.slug.toLowerCase(), item.id);
      ids.set(item.id.toLowerCase(), item.id);
    }
    for (const token of filters.amenities) {
      const id = ids.get(token.toLowerCase());
      if (!id) return empty;
      amenities.add(id);
    }
  }

  const locality = sanitizePostgrestSearchTerm(filters.locality ?? "");
  if (filters.locality && !locality) return empty;
  const needsRoom = filters.roomType !== null || filters.minRent !== null || filters.maxRent !== null;

  // Build a fresh request for recovery. PostgREST builders mutate on range/order.
  function matching(select: string) {
    let query = filters.radiusKm || options.map || options.area
      ? client.rpc("geo_listing_search", {
          p_room_type: filters.roomType, p_min_rent: filters.minRent, p_max_rent: filters.maxRent,
          p_amenities: [...amenities], p_college: filters.college, p_radius: filters.radiusKm ?? null,
          p_south:options.area?.south??null,p_west:options.area?.west??null,p_north:options.area?.north??null,p_east:options.area?.east??null,
        }, { count: "exact" }).select(select)
      : needsRoom || amenities.size
      ? client.rpc("search_available_listings", {
          p_room_type: filters.roomType,
          p_min_rent: filters.minRent,
          p_max_rent: filters.maxRent,
          p_amenities: [...amenities],
        }, { count: "exact" }).select(select)
      : client.from("public_property_listings").select(select, { count: "exact" });

    if (filters.city) {
      query = query.eq(UUID_PATTERN.test(filters.city) ? "city_id" : "city_slug", filters.city);
    }
    if (filters.college && !filters.radiusKm) {
      query = query.eq(UUID_PATTERN.test(filters.college) ? "nearby_college_id" : "college_slug", filters.college);
    }
    if (filters.propertyType) query = query.eq("property_type", filters.propertyType);
    if (filters.genderPolicy) query = query.eq("gender_policy", filters.genderPolicy);
    if (locality) {
      const pattern = "%" + locality + "%";
      query = query.or(`locality.ilike.${pattern},nearby_landmark.ilike.${pattern},title.ilike.${pattern}`);
    }
    if (options.map) query=query.not("latitude","is",null).not("longitude","is",null);
    return query;
  }

  let listingQuery = matching(columns);
  if (filters.sort === "rent_asc") {
    listingQuery = listingQuery
      .order("starting_rent_inr", { ascending: true })
      .order("published_at", { ascending: false, nullsFirst: false });
  } else if (filters.sort === "rent_desc") {
    listingQuery = listingQuery
      .order("starting_rent_inr", { ascending: false })
      .order("published_at", { ascending: false, nullsFirst: false });
  } else {
    listingQuery = listingQuery
      .order("published_at", { ascending: false, nullsFirst: false })
      .order("starting_rent_inr", { ascending: true });
  }

  const size=options.map?MAP_LIMIT:SEARCH_PAGE_SIZE;
  const from = options.map?0:(filters.page - 1)*size;
  const started = performance.now();
  const result = await listingQuery.order("id").range(from, from + size - 1);
  if (from > 0 && isOutOfRangeSearchPageError(result.error)) {
    const recovery = await timed("listing.count", matching("id").limit(1));
    if (!recovery.error && recovery.count !== null) return { rows: [], count: recovery.count };
    if (!recovery.error) diagnose("listing.count", started, new Error("Missing count"), recovery.status);
    return null;
  }
  const { data, error, count, status } = result;
  if (error || count === null || !Array.isArray(data) ||
      data.length !== Math.min(size, Math.max(0, count - from))) {
    if(error?.code)options.onError?.(error.code);
    diagnose("listing", started, error ?? new Error("Incomplete page"), status);
    return null;
  }
  diagnose("listing", started, null, status, undefined, undefined, !data.length);
  return { rows: data, count };
}
