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
  columns: string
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
    let query = needsRoom || amenities.size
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
    if (filters.college) {
      query = query.eq(UUID_PATTERN.test(filters.college) ? "nearby_college_id" : "college_slug", filters.college);
    }
    if (filters.propertyType) query = query.eq("property_type", filters.propertyType);
    if (filters.genderPolicy) query = query.eq("gender_policy", filters.genderPolicy);
    if (locality) {
      const pattern = "%" + locality + "%";
      query = query.or(`locality.ilike.${pattern},nearby_landmark.ilike.${pattern},title.ilike.${pattern}`);
    }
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

  const from = (filters.page - 1) * SEARCH_PAGE_SIZE;
  const started = performance.now();
  const result = await listingQuery.order("id").range(from, from + SEARCH_PAGE_SIZE - 1);
  const durationMs = Math.round(performance.now() - started);
  if (durationMs >= 2000) console.warn("Slow listing search", { durationMs, status: result.status });

  if (from > 0 && isOutOfRangeSearchPageError(result.error)) {
    const recovery = await matching("id").limit(1);
    if (!recovery.error && recovery.count !== null) return { rows: [], count: recovery.count };
    console.error("Listing count unavailable", { status: recovery.status, code: recovery.error?.code });
    return null;
  }
  const { data, error, count, status } = result;
  if (error || count === null || !Array.isArray(data) ||
      data.length !== Math.min(SEARCH_PAGE_SIZE, Math.max(0, count - from))) {
    console.error("Public listing read failed", { status, code: error?.code, durationMs });
    return null;
  }
  return { rows: data, count };
}
