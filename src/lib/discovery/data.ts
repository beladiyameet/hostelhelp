import "server-only";
import { ids, pairRoom, rankStays } from "./tools";
import { publicRead, inventory } from "@/lib/read-state";

import { connection } from "next/server";
import { getPublicCatalogsWithFallback } from "@/lib/discovery/catalogs";
import { getAnonPublicSupabaseClient } from "@/lib/supabase/public";
import {
  SEARCH_PAGE_SIZE,
  UUID_PATTERN,
  type DiscoveryGenderPolicy,
  type DiscoveryPropertyType,
  type DiscoveryRoomType,
} from "@/lib/discovery/constants";
import {
  getTotalSearchPages,
  isOutOfRangeSearchPageError,
  type DiscoverySearchFilters,
} from "@/lib/discovery/search-params";
import { groupPublicPropertyImages } from "@/lib/discovery/image-metadata";

export interface DiscoveryCity {
  id: string;
  name: string;
  slug: string;
  state: string;
  tagline: string | null;
  isLaunchCity: boolean;
}

export interface DiscoveryCollege {
  id: string;
  cityId: string;
  name: string;
  shortName: string | null;
  slug: string;
  locality: string;
}

export interface DiscoveryAmenity {
  id: string;
  name: string;
  slug: string;
  category: string;
  iconName: string | null;
}

export interface DiscoveryCatalogs {
  cities: DiscoveryCity[];
  colleges: DiscoveryCollege[];
  amenities: DiscoveryAmenity[];
}

export interface PublicRoomOptionSummary {
  id: string;
  label: string;
  roomType: DiscoveryRoomType;
  sharingCapacity: number;
  isAc: boolean;
  hasAttachedBath: boolean;
  monthlyRentInr: number;
  securityDepositInr: number;
  availableBeds: number;
}

export interface PublicPropertyAmenityItem {
  id: string;
  name: string;
  slug: string;
  category: string;
  iconName: string | null;
  notes: string | null;
}

export interface PublicPropertyImageMeta {
  id: string;
  caption: string | null;
  altText: string | null;
  isCover: boolean;
  sortOrder: number;
  imageUrl: string;
}

export interface PublicListingSummary {
  id: string;
  title: string;
  slug: string;
  propertyType: DiscoveryPropertyType;
  genderPolicy: DiscoveryGenderPolicy;
  locality: string;
  nearbyLandmark: string | null;
  isVerified: boolean;
  publishedAt: string | null;
  cityId: string;
  cityName: string;
  citySlug: string;
  cityState: string;
  collegeName: string | null;
  collegeShortName: string | null;
  collegeSlug: string | null;
  hostDisplayName: string;
  isVerifiedOwner: boolean;
  startingRentInr: number;
  totalAvailableBeds: number;
  availableRoomCount: number;
  hasCoverImageMeta: boolean;
  coverImageId: string | null;
  coverImageUrl: string | null;
  coverImageAlt: string | null;
  roomTypes: DiscoveryRoomType[];
  amenities: PublicPropertyAmenityItem[];
  imageCount: number;
  galleryImages?: PublicPropertyImageMeta[];
}

export interface PublicListingDetail extends PublicListingSummary {
  roomFailure?: boolean;
  amenityFailure?: boolean;
  imageFailure?: boolean;
  description: string;
  addressLine: string;
  postalCode: string | null;
  roomOptions: PublicRoomOptionSummary[];
  images: PublicPropertyImageMeta[];
}

export interface SearchPublicListingsResult {
  listings: PublicListingSummary[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasError: boolean;
}

interface PublicListingRow {
  id: string;
  city_id: string;
  nearby_college_id: string | null;
  title: string;
  slug: string;
  description: string;
  property_type: DiscoveryPropertyType;
  gender_policy: DiscoveryGenderPolicy;
  locality: string;
  address_line: string;
  postal_code: string | null;
  nearby_landmark: string | null;
  is_verified: boolean;
  published_at: string | null;
  city_name: string;
  city_slug: string;
  city_state: string;
  college_name: string | null;
  college_short_name: string | null;
  college_slug: string | null;
  host_display_name: string;
  is_verified_owner: boolean;
  starting_rent_inr: number;
  total_available_beds: number;
  available_room_count: number;
  cover_image_path: string | null;
}

const PUBLIC_LISTING_SELECT =
  "id, city_id, nearby_college_id, title, slug, description, property_type, gender_policy, locality, address_line, postal_code, nearby_landmark, is_verified, published_at, city_name, city_slug, city_state, college_name, college_short_name, college_slug, host_display_name, is_verified_owner, starting_rent_inr, total_available_beds, available_room_count, cover_image_path";

export function buildPublicPropertyImageUrl(imageId: string): string {
  return `/api/property-images/${imageId}`;
}

/**
 * Cookie-less anonymous Supabase client for strictly public, RLS-enforced reads.
 * Never uses service_role and never bypasses public_property_listings or RLS.
 */
export async function createPublicAnonClient() {
  await connection();
  return getAnonPublicSupabaseClient();
}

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

function intersectIdSets(sets: Set<string>[]): string[] {
  if (sets.length === 0) return [];
  const [first, ...rest] = sets;
  const result: string[] = [];
  for (const id of first) {
    if (rest.every((set) => set.has(id))) {
      result.push(id);
    }
  }
  return result;
}

/**
 * Returns active Gujarat cities, colleges, and amenities from Next.js cache.
 */
export async function getDiscoveryCatalogs(): Promise<DiscoveryCatalogs> {
  return getPublicCatalogsWithFallback();
}

function emptySearchResult(
  page: number,
  hasError = false
): SearchPublicListingsResult {
  return {
    listings: [],
    totalCount: 0,
    page,
    pageSize: SEARCH_PAGE_SIZE,
    totalPages: 0,
    hasError,
  };
}

async function countMatchingPublicListings(
  supabase: ReturnType<typeof getAnonPublicSupabaseClient>,
  filters: DiscoverySearchFilters,
  intersectedIds: string[] | null
) {
  let query = supabase
    .from("public_property_listings")
    .select("id", { count: "exact", head: true });

  if (intersectedIds !== null) {
    query = query.in("id", intersectedIds);
  }
  if (filters.city) {
    query = UUID_PATTERN.test(filters.city)
      ? query.eq("city_id", filters.city)
      : query.eq("city_slug", filters.city);
  }
  if (filters.college) {
    query = UUID_PATTERN.test(filters.college)
      ? query.eq("nearby_college_id", filters.college)
      : query.eq("college_slug", filters.college);
  }
  if (filters.propertyType) {
    query = query.eq("property_type", filters.propertyType);
  }
  if (filters.genderPolicy) {
    query = query.eq("gender_policy", filters.genderPolicy);
  }
  if (filters.locality) {
    const cleanTerm = sanitizePostgrestSearchTerm(filters.locality);
    if (!cleanTerm) {
      return { count: null, error: new Error("Invalid locality search term.") };
    }
    const pattern = `%${cleanTerm}%`;
    query = query.or(
      `locality.ilike.${pattern},nearby_landmark.ilike.${pattern},title.ilike.${pattern}`
    );
  }

  return query;
}

/**
 * Searches approved, verified-ready, available listings from public.public_property_listings
 * with database-level filters, sorting, and pagination.
 */
export async function searchPublicListings(
  filters: DiscoverySearchFilters,
  catalogs: DiscoveryCatalogs,
  options: { includeGalleryImages?: boolean } = {}
): Promise<SearchPublicListingsResult> {
  const supabase = await createPublicAnonClient();
  const constraintIdSets: Set<string>[] = [];

  // Resolve roomType / minRent / maxRent against public available room_options
  if (
    filters.roomType !== null ||
    filters.minRent !== null ||
    filters.maxRent !== null
  ) {
    let roomQuery = supabase
      .from("room_options")
      .select("property_id")
      .eq("is_available", true)
      .gt("available_beds", 0)
      .is("archived_at", null);

    if (filters.roomType) {
      roomQuery = roomQuery.eq("room_type", filters.roomType);
    }
    if (filters.minRent !== null) {
      roomQuery = roomQuery.gte("monthly_rent_inr", filters.minRent);
    }
    if (filters.maxRent !== null) {
      roomQuery = roomQuery.lte("monthly_rent_inr", filters.maxRent);
    }

    const roomStart = performance.now();
    const { data: roomMatches, error: roomError, status: roomStatus } = await roomQuery;
    const elapsed = Math.round(performance.now() - roomStart);
    if (elapsed >= 2000) console.warn("Slow room filter", { elapsed, status: roomStatus });
    if (roomError) {
      console.error("Error filtering room options:", roomError.code);
      return emptySearchResult(filters.page, true);
    }

    const matchedRoomPropertyIds = new Set(
      (roomMatches ?? []).map((row) => row.property_id as string)
    );
    if (matchedRoomPropertyIds.size === 0) {
      return emptySearchResult(1, false);
    }
    constraintIdSets.push(matchedRoomPropertyIds);
  }

  // Resolve multi-amenity AND filter against public property_amenities
  if (filters.amenities.length > 0) {
    const amenityBySlugOrId = new Map<string, string>();
    for (const amenity of catalogs.amenities) {
      amenityBySlugOrId.set(amenity.slug.toLowerCase(), amenity.id);
      amenityBySlugOrId.set(amenity.id.toLowerCase(), amenity.id);
    }

    const selectedAmenityIds: string[] = [];
    for (const token of filters.amenities) {
      const matchedId = amenityBySlugOrId.get(token.toLowerCase());
      if (!matchedId) {
        return emptySearchResult(1, false);
      }
      if (!selectedAmenityIds.includes(matchedId)) {
        selectedAmenityIds.push(matchedId);
      }
    }

    const { data: paRows, error: paError } = await supabase
      .from("property_amenities")
      .select("property_id, amenity_id")
      .in("amenity_id", selectedAmenityIds);

    if (paError) {
      console.error("Error filtering property amenities:", paError.code);
      return emptySearchResult(filters.page, true);
    }

    const countsByProperty = new Map<string, Set<string>>();
    for (const row of paRows ?? []) {
      const propId = row.property_id as string;
      const amenId = row.amenity_id as string;
      const current = countsByProperty.get(propId) ?? new Set<string>();
      current.add(amenId);
      countsByProperty.set(propId, current);
    }

    const matchedAmenityPropertyIds = new Set<string>();
    for (const [propId, matchedSet] of countsByProperty.entries()) {
      if (matchedSet.size === selectedAmenityIds.length) {
        matchedAmenityPropertyIds.add(propId);
      }
    }

    if (matchedAmenityPropertyIds.size === 0) {
      return emptySearchResult(1, false);
    }
    constraintIdSets.push(matchedAmenityPropertyIds);
  }

  let intersectedIds: string[] | null = null;
  if (constraintIdSets.length > 0) {
    intersectedIds = intersectIdSets(constraintIdSets);
    if (intersectedIds.length === 0) {
      return emptySearchResult(1, false);
    }
  }

  let listingQuery = supabase
    .from("public_property_listings")
    .select(PUBLIC_LISTING_SELECT, { count: "exact" });

  if (intersectedIds !== null) {
    listingQuery = listingQuery.in("id", intersectedIds);
  }

  if (filters.city) {
    if (UUID_PATTERN.test(filters.city)) {
      listingQuery = listingQuery.eq("city_id", filters.city);
    } else {
      listingQuery = listingQuery.eq("city_slug", filters.city);
    }
  }

  if (filters.college) {
    if (UUID_PATTERN.test(filters.college)) {
      listingQuery = listingQuery.eq("nearby_college_id", filters.college);
    } else {
      listingQuery = listingQuery.eq("college_slug", filters.college);
    }
  }

  if (filters.propertyType) {
    listingQuery = listingQuery.eq("property_type", filters.propertyType);
  }

  if (filters.genderPolicy) {
    listingQuery = listingQuery.eq("gender_policy", filters.genderPolicy);
  }

  if (filters.locality) {
    const cleanTerm = sanitizePostgrestSearchTerm(filters.locality);
    if (!cleanTerm) {
      return emptySearchResult(1, false);
    }
    const pattern = `%${cleanTerm}%`;
    listingQuery = listingQuery.or(
      `locality.ilike.${pattern},nearby_landmark.ilike.${pattern},title.ilike.${pattern}`
    );
  }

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
  const to = from + SEARCH_PAGE_SIZE - 1;
  listingQuery = listingQuery.range(from, to);

  const started = performance.now();
  const { data: rows, error, count, status } = await listingQuery;
  if (error) {
    if (isOutOfRangeSearchPageError(error)) {
      const { count: recoveredCount, error: countError } =
        await countMatchingPublicListings(supabase, filters, intersectedIds);
      if (countError) {
        console.error(
          "Error recovering public search pagination:",
          countError.message
        );
        return emptySearchResult(filters.page, true);
      }

      const totalCount = recoveredCount ?? 0;
      return {
        listings: [],
        totalCount,
        page: filters.page,
        pageSize: SEARCH_PAGE_SIZE,
        totalPages: getTotalSearchPages(totalCount, SEARCH_PAGE_SIZE),
        hasError: false,
      };
    }

    console.error("Public listing read failed", {
      status, code: error.code, durationMs: Math.round(performance.now() - started),
    });
    return emptySearchResult(filters.page, true);
  }

  const totalCount = count ?? 0;
  const totalPages = getTotalSearchPages(totalCount, SEARCH_PAGE_SIZE);
  const typedRows = (rows ?? []) as PublicListingRow[];

  if (typedRows.length === 0) {
    return {
      listings: [],
      totalCount,
      page: filters.page,
      pageSize: SEARCH_PAGE_SIZE,
      totalPages,
      hasError: false,
    };
  }

  const listings = await hydratePublicListingRows(
    supabase,
    typedRows,
    options.includeGalleryImages ?? false
  );

  return {
    listings,
    totalCount,
    page: filters.page,
    pageSize: SEARCH_PAGE_SIZE,
    totalPages,
    hasError: false,
  };
}

/**
 * Hydrates public listing rows with batched room types, amenities, and cover image metadata.
 */
async function hydratePublicListingRows(
  supabase: ReturnType<typeof getAnonPublicSupabaseClient>,
  typedRows: PublicListingRow[],
  includeGalleryImages = false,
  strict = false,
  roomRead?: PromiseLike<{data: {property_id: string; room_type: string}[] | null; error: unknown}>
): Promise<PublicListingSummary[]> {
  if (typedRows.length === 0) {
    return [];
  }

  const pagePropertyIds = typedRows.map((row) => row.id);

  const imageQuery = supabase.from("property_images")
    .select("id, property_id, caption, alt_text, is_cover, sort_order")
    .in("property_id", pagePropertyIds);
  // The view falls back to the first photo when no cover is marked.
  if (strict && typedRows.every(row => !row.cover_image_path)) imageQuery.limit(0);

  // Batch-load safe summary metadata for only the requested IDs (no N+1 queries)
  const [roomsRes, amenitiesRes, imagesRes] = await Promise.all([
    roomRead ?? supabase
      .from("room_options")
      .select("property_id, room_type")
      .in("property_id", pagePropertyIds)
      .eq("is_available", true)
      .gt("available_beds", 0)
      .is("archived_at", null)
      .order("sort_order", { ascending: true })
      .order("monthly_rent_inr", { ascending: true }),
    supabase
      .from("property_amenities")
      .select(
        "property_id, notes, amenity:amenities(id, name, slug, category, icon_name)"
      )
      .in("property_id", pagePropertyIds),
    imageQuery
      .order("is_cover", { ascending: false })
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
  ]);

  if (strict && (roomsRes.error || amenitiesRes.error || imagesRes.error)) throw Error("Listing details unavailable");
  const roomTypesByProperty = new Map<string, Set<DiscoveryRoomType>>();
  for (const row of roomsRes.data ?? []) {
    const propId = row.property_id as string;
    const current =
      roomTypesByProperty.get(propId) ?? new Set<DiscoveryRoomType>();
    current.add(row.room_type as DiscoveryRoomType);
    roomTypesByProperty.set(propId, current);
  }

  const amenitiesByProperty = new Map<string, PublicPropertyAmenityItem[]>();
  for (const row of amenitiesRes.data ?? []) {
    const propId = row.property_id as string;
    const amenityRel = Array.isArray(row.amenity) ? row.amenity[0] : row.amenity;
    if (!amenityRel) continue;
    const list = amenitiesByProperty.get(propId) ?? [];
    list.push({
      id: amenityRel.id,
      name: amenityRel.name,
      slug: amenityRel.slug,
      category: amenityRel.category,
      iconName: amenityRel.icon_name,
      notes: row.notes,
    });
    amenitiesByProperty.set(propId, list);
  }

  const imagesByProperty = groupPublicPropertyImages(imagesRes.data ?? []);

  return typedRows.map((row) => {
    const propertyImages = imagesByProperty.get(row.id) ?? [];
    const coverMeta = propertyImages[0] ?? null;
    return {
      id: row.id,
      title: row.title,
      slug: row.slug,
      propertyType: row.property_type,
      genderPolicy: row.gender_policy,
      locality: row.locality,
      nearbyLandmark: row.nearby_landmark,
      isVerified: row.is_verified,
      publishedAt: row.published_at,
      cityId: row.city_id,
      cityName: row.city_name,
      citySlug: row.city_slug,
      cityState: row.city_state,
      collegeName: row.college_name,
      collegeShortName: row.college_short_name,
      collegeSlug: row.college_slug,
      hostDisplayName: row.host_display_name,
      isVerifiedOwner: row.is_verified_owner,
      startingRentInr: row.starting_rent_inr,
      totalAvailableBeds: row.total_available_beds,
      availableRoomCount: row.available_room_count,
      hasCoverImageMeta: Boolean(row.cover_image_path),
      coverImageId: coverMeta?.id ?? null,
      coverImageUrl: coverMeta
        ? buildPublicPropertyImageUrl(coverMeta.id)
        : null,
      coverImageAlt: coverMeta?.altText ?? null,
      roomTypes: Array.from(roomTypesByProperty.get(row.id) ?? []),
      amenities: (amenitiesByProperty.get(row.id) ?? []).sort((a, b) =>
        a.name.localeCompare(b.name)
      ),
      imageCount: propertyImages.length,
      ...(includeGalleryImages
        ? {
            galleryImages: propertyImages.map((image) => ({
              id: image.id,
              caption: image.caption,
              altText: image.altText,
              isCover: image.isCover,
              sortOrder: image.sortOrder,
              imageUrl: image.imageUrl,
            })),
          }
        : {}),
    };
  });
}

/**
 * Fetches publicly eligible listing summaries for a specific list of property IDs.
 * Listings that are suspended, archived, unapproved, or full are naturally omitted.
 */
export async function getPublicListingSummariesByIds(
  propertyIds: string[]
): Promise<{ listings: PublicListingSummary[]; hasError: boolean }> {
  const uniqueIds = Array.from(
    new Set(propertyIds.filter((id) => UUID_PATTERN.test(id)))
  );

  if (uniqueIds.length === 0) {
    return { listings: [], hasError: false };
  }

  const supabase = await createPublicAnonClient();
  const { data: rows, error } = await supabase
    .from("public_property_listings")
    .select(PUBLIC_LISTING_SELECT)
    .in("id", uniqueIds);

  if (error) {
    console.error(
      "Error fetching public_property_listings by ID:",
      error.message
    );
    return { listings: [], hasError: true };
  }

  const typedRows = (rows ?? []) as PublicListingRow[];
  const listings = await hydratePublicListingRows(supabase, typedRows);
  return { listings, hasError: false };
}

/**
 * Fetches full public detail for a single approved, available property.
 * Returns null for invalid IDs or non-public listings (draft/pending/rejected/suspended/archived).
 */
export async function getPublicPropertyDetail(
  id: string
): Promise<PublicListingDetail | null> {
  if (!UUID_PATTERN.test(id)) {
    return null;
  }

  const supabase = await createPublicAnonClient();

  const { data: row, error } = await supabase
    .from("public_property_listings")
    .select(
      "id, city_id, nearby_college_id, title, slug, description, property_type, gender_policy, locality, address_line, postal_code, nearby_landmark, is_verified, published_at, city_name, city_slug, city_state, college_name, college_short_name, college_slug, host_display_name, is_verified_owner, starting_rent_inr, total_available_beds, available_room_count, cover_image_path"
    )
    .eq("id", id)
    .maybeSingle();

  if (publicRead(error, Boolean(row)) === "failed") {
    throw new Error("Property details are temporarily unavailable.");
  }

  if (!row) {
    return null;
  }

  if (error) return null;
  const typedRow = row as PublicListingRow;

  const [roomsRes, amenitiesRes, imagesRes] = await Promise.all([
    supabase
      .from("room_options")
      .select(
        "id, label, room_type, sharing_capacity, is_ac, has_attached_bath, monthly_rent_inr, security_deposit_inr, available_beds, sort_order"
      )
      .eq("property_id", typedRow.id)
      .eq("is_available", true)
      .gt("available_beds", 0)
      .is("archived_at", null)
      .order("sort_order", { ascending: true })
      .order("monthly_rent_inr", { ascending: true }),
    supabase
      .from("property_amenities")
      .select(
        "notes, amenity:amenities(id, name, slug, category, icon_name)"
      )
      .eq("property_id", typedRow.id),
    supabase
      .from("property_images")
      .select("id, caption, alt_text, is_cover, sort_order")
      .eq("property_id", typedRow.id)
      .order("is_cover", { ascending: false })
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
  ]);

  const roomFailure = inventory(roomsRes.error, roomsRes.data?.length ?? 0) === "unavailable";
  const roomOptions: PublicRoomOptionSummary[] = (roomFailure ? [] : roomsRes.data ?? []).map(
    (room) => ({
      id: room.id,
      label: room.label,
      roomType: room.room_type as DiscoveryRoomType,
      sharingCapacity: room.sharing_capacity,
      isAc: room.is_ac,
      hasAttachedBath: room.has_attached_bath,
      monthlyRentInr: room.monthly_rent_inr,
      securityDepositInr: room.security_deposit_inr,
      availableBeds: room.available_beds,
    })
  );

  const amenities: PublicPropertyAmenityItem[] = [];
  for (const item of amenitiesRes.error ? [] : amenitiesRes.data ?? []) {
    const rel = Array.isArray(item.amenity) ? item.amenity[0] : item.amenity;
    if (!rel) continue;
    amenities.push({
      id: rel.id,
      name: rel.name,
      slug: rel.slug,
      category: rel.category,
      iconName: rel.icon_name,
      notes: item.notes,
    });
  }
  amenities.sort((a, b) => a.name.localeCompare(b.name));

  const images: PublicPropertyImageMeta[] = (imagesRes.error ? [] : imagesRes.data ?? []).map(
    (img) => ({
      id: img.id,
      caption: img.caption,
      altText: img.alt_text,
      isCover: img.is_cover,
      sortOrder: img.sort_order,
      imageUrl: buildPublicPropertyImageUrl(img.id),
    })
  );

  const coverImage = images[0] ?? null;

  return {
    roomFailure,
    amenityFailure: Boolean(amenitiesRes.error),
    imageFailure: Boolean(imagesRes.error),
    id: typedRow.id,
    title: typedRow.title,
    slug: typedRow.slug,
    description: typedRow.description,
    propertyType: typedRow.property_type,
    genderPolicy: typedRow.gender_policy,
    locality: typedRow.locality,
    addressLine: typedRow.address_line,
    postalCode: typedRow.postal_code,
    nearbyLandmark: typedRow.nearby_landmark,
    isVerified: typedRow.is_verified,
    publishedAt: typedRow.published_at,
    cityId: typedRow.city_id,
    cityName: typedRow.city_name,
    citySlug: typedRow.city_slug,
    cityState: typedRow.city_state,
    collegeName: typedRow.college_name,
    collegeShortName: typedRow.college_short_name,
    collegeSlug: typedRow.college_slug,
    hostDisplayName: typedRow.host_display_name,
    isVerifiedOwner: typedRow.is_verified_owner,
    startingRentInr: typedRow.starting_rent_inr,
    totalAvailableBeds: typedRow.total_available_beds,
    availableRoomCount: typedRow.available_room_count,
    hasCoverImageMeta: Boolean(typedRow.cover_image_path),
    coverImageId: coverImage?.id ?? null,
    coverImageUrl: coverImage?.imageUrl ?? null,
    coverImageAlt: coverImage?.altText ?? coverImage?.caption ?? null,
    roomTypes: Array.from(new Set(roomOptions.map((room) => room.roomType))),
    amenities,
    imageCount: images.length,
    roomOptions,
    images,
  };
}

export async function comparison(values: string[]) {
  const selected = ids(values);
  if (!selected.length) return [];
  const client = await createPublicAnonClient();
  const properties = await client.from("public_property_listings").select(PUBLIC_LISTING_SELECT)
    .in("id",selected).gt("total_available_beds",0);
  if (properties.error) throw Error("Listings unavailable");
  const rows = (properties.data ?? []) as PublicListingRow[];
  if (!rows.length) return [];
  const roomRead = Promise.resolve(client.from("room_options").select("id, property_id, room_type, sharing_capacity, monthly_rent_inr, security_deposit_inr, available_beds, is_ac, has_attached_bath", { count: "exact" })
      .in("property_id",rows.map(v => v.id)).eq("is_available",true).gt("available_beds",0)
      .is("archived_at",null).order("monthly_rent_inr").order("id"));
  const [listings, rooms] = await Promise.all([
    hydratePublicListingRows(client, rows, false, true, roomRead), roomRead,
  ]);
  if (rooms.error || rooms.count !== rooms.data?.length) throw Error("Room data unavailable");
  return selected.flatMap(id => {
    const listing = listings.find(v => v.id === id);
    const room = pairRoom(rooms.data ?? [],id);
    return listing && room ? [{listing,room}] : [];
  });
}

export async function recommendations(source:PublicListingDetail) {
  if (source.roomFailure || source.amenityFailure || source.imageFailure) return [];
  const client = await createPublicAnonClient();
  const result = await client.from("public_property_listings").select(PUBLIC_LISTING_SELECT)
    .neq("id",source.id).eq("city_id",source.cityId).gt("total_available_beds",0)
    .in("gender_policy",[source.genderPolicy,"co_ed"]).order("id").limit(24);
  if (result.error) return [];
  const rows = await hydratePublicListingRows(client, (result.data ?? []) as PublicListingRow[],false,true);
  return rankStays(source, rows.filter(row => row.roomTypes.length > 0));
}
