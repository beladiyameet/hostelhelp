import "server-only";

import { connection } from "next/server";
import { getCachedPublicCatalogs } from "@/lib/discovery/catalogs";
import { createClient } from "@/lib/supabase/server";
import {
  isValidUuid,
  type DbAmenityCategory,
  type DbGenderPolicy,
  type DbPropertyStatus,
  type DbPropertyType,
  type DbRoomType,
  type DbVerificationDecision,
} from "@/lib/owner/validation";

export interface CatalogCity {
  id: string;
  name: string;
  slug: string;
  state: string;
  is_launch_city: boolean;
}

export interface CatalogCollege {
  id: string;
  city_id: string;
  name: string;
  short_name: string | null;
  locality: string;
}

export interface CatalogAmenity {
  id: string;
  name: string;
  slug: string;
  category: DbAmenityCategory;
  icon_name: string | null;
}

export interface OwnerRoomOption {
  id: string;
  property_id: string;
  label: string;
  room_type: DbRoomType;
  sharing_capacity: number;
  is_ac: boolean;
  has_attached_bath: boolean;
  monthly_rent_inr: number;
  security_deposit_inr: number;
  total_beds: number;
  available_beds: number;
  is_available: boolean;
  sort_order: number;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface OwnerPropertyImage {
  id: string;
  property_id: string;
  storage_path: string;
  caption: string | null;
  alt_text: string | null;
  is_cover: boolean;
  sort_order: number;
  created_at: string;
  signedUrl: string | null;
}

export interface OwnerPropertyAmenity {
  amenity_id: string;
  notes: string | null;
}

export interface OwnerVerificationRecord {
  id: string;
  property_id: string;
  decision: DbVerificationDecision;
  evidence_notes: string | null;
  evidence_storage_paths: string[];
  review_notes: string | null;
  reviewed_at: string | null;
  created_at: string;
  signedEvidenceUrls: { path: string; signedUrl: string | null }[];
}

export interface OwnerPropertySummary {
  id: string;
  title: string;
  slug: string;
  property_type: DbPropertyType;
  gender_policy: DbGenderPolicy;
  locality: string;
  city_name: string;
  city_slug: string;
  status: DbPropertyStatus;
  is_verified: boolean;
  is_available: boolean;
  archived_at: string | null;
  updated_at: string;
  coverSignedUrl: string | null;
  roomCount: number;
  availableRoomCount: number;
  inventoryKnown: boolean;
  operationalAvailableBeds: number;
  publicAvailableBeds: number;
  minRentInr: number | null;
  imageCount: number;
  inquiryCount: number | null;
  completionPercent: number | null;
  completionMissing: string[];
  latestDecision: DbVerificationDecision | null;
  latestReviewNotes: string | null;
}

export interface OwnerPropertyDetail {
  id: string;
  owner_id: string;
  city_id: string;
  nearby_college_id: string | null;
  title: string;
  slug: string;
  description: string;
  property_type: DbPropertyType;
  gender_policy: DbGenderPolicy;
  locality: string;
  address_line: string;
  postal_code: string | null;
  nearby_landmark: string | null;
  is_available: boolean;
  status: DbPropertyStatus;
  is_verified: boolean;
  published_at: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
  city_name: string;
  rooms: OwnerRoomOption[];
  images: OwnerPropertyImage[];
  selectedAmenities: OwnerPropertyAmenity[];
  verificationRecords: OwnerVerificationRecord[];
  hasPendingVerification: boolean;
  pendingAgeDays: number | null;
  canDeleteDraft: boolean;
  readiness: {
    hasHostDisplayName: boolean;
    hasImage: boolean;
    hasAvailableRoom: boolean;
    canSubmit: boolean;
    missingRequirements: string[];
  };
  permissions: {
    canEditMaterialDetails: boolean;
    canToggleAvailability: boolean;
    canReopenDraft: boolean;
    canManageAmenities: boolean;
    canAddRooms: boolean;
    canUploadImages: boolean;
    canDeleteProperty: boolean;
  };
}

export interface OwnerDashboardOverview {
  counts: {
    total: number;
    draft: number;
    pending: number;
    approved: number;
    rejected: number;
    archived: number;
  } | null;
  properties: OwnerPropertySummary[];
  portfolioComplete: boolean;
  inventoryComplete: boolean;
  hasError: boolean;
}

async function signStoragePaths(
  bucket: "property-images" | "verification-evidence",
  paths: string[]
): Promise<Map<string, string | null>> {
  const result = new Map<string, string | null>();
  const uniquePaths = Array.from(new Set(paths.filter(Boolean)));
  if (uniquePaths.length === 0) return result;

  const supabase = await createClient();
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrls(uniquePaths, 3600);

  if (error || !data) {
    for (const p of uniquePaths) result.set(p, null);
    return result;
  }

  for (const item of data) {
    if (item.path) {
      result.set(item.path, item.signedUrl ?? null);
    }
  }
  return result;
}

export async function getOwnerCatalogs(): Promise<{
  cities: CatalogCity[];
  colleges: CatalogCollege[];
  amenities: CatalogAmenity[];
}> {
  const cached = await getCachedPublicCatalogs();

  return {
    cities: cached.cities.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      state: c.state,
      is_launch_city: c.isLaunchCity,
    })),
    colleges: cached.colleges.map((col) => ({
      id: col.id,
      city_id: col.cityId,
      name: col.name,
      short_name: col.shortName,
      locality: col.locality,
    })),
    amenities: cached.amenities.map((a) => ({
      id: a.id,
      name: a.name,
      slug: a.slug,
      category: a.category as DbAmenityCategory,
      icon_name: a.iconName,
    })),
  };
}

export async function getOwnerDashboardOverview(
  ownerId: string
): Promise<OwnerDashboardOverview> {
  await connection();
  const supabase = await createClient();

  const { data: rawProps, error, count: exactTotal } = await supabase
    .from("properties")
    .select(
      "id, city_id, title, slug, description, property_type, gender_policy, locality, address_line, status, is_verified, is_available, archived_at, updated_at",
      { count: "exact" }
    )
    .eq("owner_id", ownerId)
    .order("updated_at", { ascending: false });

  if (error || !rawProps) {
    return {
      counts: null,
      properties: [],
      portfolioComplete: false,
      inventoryComplete: false,
      hasError: true,
    };
  }

  if (rawProps.length === 0) {
    return {
      counts: {
        total: 0,
        draft: 0,
        pending: 0,
        approved: 0,
        rejected: 0,
        archived: 0,
      },
      properties: [],
      portfolioComplete: true,
      inventoryComplete: true,
      hasError: false,
    };
  }

  const propertyIds = rawProps.map((p) => p.id);

  const [
    catalogsResult,
    roomsResult,
    imagesResult,
    verificationResult,
    amenitiesResult,
    inquiriesResult,
    profileResult,
  ] = await Promise.allSettled([
    getCachedPublicCatalogs(),
    supabase
      .from("room_options")
      .select(
        "property_id, monthly_rent_inr, available_beds, is_available, archived_at",
        { count: "exact" }
      )
      .in("property_id", propertyIds),
    supabase
      .from("property_images")
      .select("property_id, storage_path, is_cover, sort_order")
      .in("property_id", propertyIds),
    supabase
      .from("verification_records")
      .select("property_id, decision, review_notes, created_at")
      .in("property_id", propertyIds)
      .order("created_at", { ascending: false }),
    supabase
      .from("property_amenities")
      .select("property_id")
      .in("property_id", propertyIds),
    supabase
      .from("inquiries")
      .select("property_id", { count: "exact" })
      .eq("owner_id", ownerId),
    supabase
      .from("public_profiles")
      .select("host_display_name")
      .eq("id", ownerId)
      .maybeSingle(),
  ]);

  const portfolioComplete = exactTotal === rawProps.length;
  const inventoryKnown = roomsResult.status === "fulfilled" &&
    !roomsResult.value.error && roomsResult.value.count === roomsResult.value.data?.length;
  const inquiryCountsKnown = inquiriesResult.status === "fulfilled" &&
    !inquiriesResult.value.error && inquiriesResult.value.count === inquiriesResult.value.data?.length;
  const childReadFailed =
    !portfolioComplete || !inventoryKnown || !inquiryCountsKnown ||
    catalogsResult.status === "rejected" ||
    imagesResult.status === "rejected" ||
    verificationResult.status === "rejected" ||
    amenitiesResult.status === "rejected" ||
    profileResult.status === "rejected" ||
    (roomsResult.status === "fulfilled" &&
      Boolean(roomsResult.value.error)) ||
    (imagesResult.status === "fulfilled" &&
      Boolean(imagesResult.value.error)) ||
    (verificationResult.status === "fulfilled" &&
      Boolean(verificationResult.value.error)) ||
    (amenitiesResult.status === "fulfilled" &&
      Boolean(amenitiesResult.value.error)) ||
    (inquiriesResult.status === "fulfilled" &&
      Boolean(inquiriesResult.value.error)) ||
    (profileResult.status === "fulfilled" &&
      Boolean(profileResult.value.error));

  const catalogs =
    catalogsResult.status === "fulfilled"
      ? catalogsResult.value
      : { cities: [], colleges: [], amenities: [] };
  const roomsRes =
    roomsResult.status === "fulfilled"
      ? roomsResult.value
      : { data: null, error: null };
  const imagesRes =
    imagesResult.status === "fulfilled"
      ? imagesResult.value
      : { data: null, error: null };
  const vrRes =
    verificationResult.status === "fulfilled"
      ? verificationResult.value
      : { data: null, error: null };
  const amenitiesRes =
    amenitiesResult.status === "fulfilled"
      ? amenitiesResult.value
      : { data: null, error: null };
  const inquiriesRes =
    inquiriesResult.status === "fulfilled"
      ? inquiriesResult.value
      : { data: null, error: null };
  const profile =
    profileResult.status === "fulfilled" ? profileResult.value.data : null;

  const cityById = new Map(catalogs.cities.map((c) => [c.id, c]));

  const roomsByProp = new Map<
    string,
    {
      monthly_rent_inr: number;
      available_beds: number;
      is_available: boolean;
      archived_at: string | null;
    }[]
  >();
  for (const r of roomsRes.data ?? []) {
    const arr = roomsByProp.get(r.property_id) ?? [];
    arr.push(r);
    roomsByProp.set(r.property_id, arr);
  }

  const imgsByProp = new Map<
    string,
    { storage_path: string; is_cover: boolean; sort_order: number }[]
  >();
  for (const img of imagesRes.data ?? []) {
    const arr = imgsByProp.get(img.property_id) ?? [];
    arr.push(img);
    imgsByProp.set(img.property_id, arr);
  }

  const latestVrByProp = new Map<
    string,
    { decision: DbVerificationDecision; review_notes: string | null }
  >();
  for (const vr of vrRes.data ?? []) {
    if (!latestVrByProp.has(vr.property_id)) {
      latestVrByProp.set(vr.property_id, {
        decision: vr.decision as DbVerificationDecision,
        review_notes: vr.review_notes,
      });
    }
  }

  const amenityPropertyIds = new Set(
    (amenitiesRes.data ?? []).map((row) => row.property_id)
  );
  const inquiryCountByProp = new Map<string, number>();
  for (const row of inquiriesRes.data ?? []) {
    inquiryCountByProp.set(
      row.property_id,
      (inquiryCountByProp.get(row.property_id) ?? 0) + 1
    );
  }

  const coverPaths: string[] = [];
  const chosenCoverByProp = new Map<string, string>();
  for (const row of rawProps) {
    const imgs = [...(imgsByProp.get(row.id) ?? [])].sort((a, b) => {
      if (a.is_cover !== b.is_cover) return a.is_cover ? -1 : 1;
      return a.sort_order - b.sort_order;
    });
    if (imgs[0]?.storage_path) {
      chosenCoverByProp.set(row.id, imgs[0].storage_path);
      coverPaths.push(imgs[0].storage_path);
    }
  }

  const signedCovers = await signStoragePaths("property-images", coverPaths);

  const counts = {
    total: exactTotal ?? rawProps.length,
    draft: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
    archived: 0,
  };

  const properties: OwnerPropertySummary[] = rawProps.map((row) => {
    if (row.archived_at) counts.archived += 1;
    else if (row.status === "draft") counts.draft += 1;
    else if (row.status === "pending") counts.pending += 1;
    else if (row.status === "approved") counts.approved += 1;
    else if (row.status === "rejected") counts.rejected += 1;

    const cityObj = cityById.get(row.city_id);
    const propRooms = roomsByProp.get(row.id) ?? [];
    const activeRooms = propRooms.filter((r) => r.archived_at === null);
    const availableRooms = (row.archived_at !== null ? [] : activeRooms).filter(
      (r) => r.is_available && r.available_beds > 0
    );
    const operationalAvailableBeds = availableRooms.reduce(
      (total, room) => total + room.available_beds,
      0
    );
    const publiclyEligible =
      row.status === "approved" &&
      row.is_available &&
      row.archived_at === null;
    const publicAvailableBeds = publiclyEligible
      ? operationalAvailableBeds
      : 0;
    const minRentInr =
      activeRooms.length > 0
        ? Math.min(...activeRooms.map((r) => r.monthly_rent_inr))
        : null;

    const latestVr = latestVrByProp.get(row.id) ?? null;
    const coverPath = chosenCoverByProp.get(row.id);
    const imageCount = imgsByProp.get(row.id)?.length ?? 0;
    const hasDetails =
      Boolean(row.title?.trim()) &&
      Boolean(row.description?.trim()) &&
      Boolean(row.locality?.trim()) &&
      Boolean(row.address_line?.trim()) &&
      Boolean(row.city_id) &&
      Boolean(row.property_type) &&
      Boolean(row.gender_policy);
    const hasEligibleRoom = availableRooms.length > 0;
    const hasHostBrand =
      Boolean(profile?.host_display_name) &&
      (profile?.host_display_name?.trim().length ?? 0) >= 2;
    const hasAmenities = amenityPropertyIds.has(row.id);
    const completionItems = [
      { label: "Saved details", ok: hasDetails },
      { label: "Eligible room inventory", ok: hasEligibleRoom },
      { label: "Property photo", ok: imageCount > 0 },
      { label: "Host brand", ok: hasHostBrand },
      { label: "Amenities", ok: hasAmenities },
    ];
    const completionUnavailable =
      !inventoryKnown ||
      imagesResult.status === "rejected" ||
      amenitiesResult.status === "rejected" ||
      profileResult.status === "rejected" ||
      (roomsResult.status === "fulfilled" &&
        Boolean(roomsResult.value.error)) ||
      (imagesResult.status === "fulfilled" &&
        Boolean(imagesResult.value.error)) ||
      (amenitiesResult.status === "fulfilled" &&
        Boolean(amenitiesResult.value.error)) ||
      (profileResult.status === "fulfilled" &&
        Boolean(profileResult.value.error));

    return {
      id: row.id,
      title: row.title,
      slug: row.slug,
      property_type: row.property_type as DbPropertyType,
      gender_policy: row.gender_policy as DbGenderPolicy,
      locality: row.locality,
      city_name: cityObj?.name ?? "Gujarat",
      city_slug: cityObj?.slug ?? "",
      status: row.status as DbPropertyStatus,
      is_verified: Boolean(row.is_verified),
      is_available: Boolean(row.is_available),
      archived_at: row.archived_at,
      updated_at: row.updated_at,
      coverSignedUrl: coverPath ? signedCovers.get(coverPath) ?? null : null,
      roomCount: activeRooms.length,
      availableRoomCount: availableRooms.length,
      inventoryKnown,
      operationalAvailableBeds,
      publicAvailableBeds,
      minRentInr,
      imageCount,
      inquiryCount: inquiryCountsKnown ? inquiryCountByProp.get(row.id) ?? 0 : null,
      completionPercent: completionUnavailable
        ? null
        : Math.round(
            (completionItems.filter((item) => item.ok).length /
              completionItems.length) *
              100
          ),
      completionMissing: completionUnavailable
        ? []
        : completionItems
            .filter((item) => !item.ok)
            .map((item) => item.label),
      latestDecision: latestVr?.decision ?? null,
      latestReviewNotes: latestVr?.review_notes ?? null,
    };
  });

  return { counts, properties, portfolioComplete, inventoryComplete: portfolioComplete && inventoryKnown, hasError: childReadFailed };
}

export async function getOwnerPropertyDetail(
  propertyId: string,
  ownerId: string,
  ownerHostDisplayName: string | null
): Promise<OwnerPropertyDetail | null> {
  await connection();
  if (!isValidUuid(propertyId)) return null;

  const supabase = await createClient();

  const { data: prop, error } = await supabase
    .from("properties")
    .select(
      `
      id,
      owner_id,
      city_id,
      nearby_college_id,
      title,
      slug,
      description,
      property_type,
      gender_policy,
      locality,
      address_line,
      postal_code,
      nearby_landmark,
      is_available,
      status,
      is_verified,
      published_at,
      archived_at,
      created_at,
      updated_at,
      cities ( name )
    `
    )
    .eq("id", propertyId)
    .eq("owner_id", ownerId)
    .maybeSingle();

  if (error || !prop) {
    return null;
  }

  const [roomsRes, imagesRes, amenitiesRes, vrRes, inquiriesCountRes] =
    await Promise.all([
      supabase
        .from("room_options")
        .select("*")
        .eq("property_id", propertyId)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true }),
      supabase
        .from("property_images")
        .select("*")
        .eq("property_id", propertyId)
        .order("is_cover", { ascending: false })
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true }),
      supabase
        .from("property_amenities")
        .select("amenity_id, notes")
        .eq("property_id", propertyId),
      supabase
        .from("verification_records")
        .select(
          "id, property_id, decision, evidence_notes, evidence_storage_paths, review_notes, reviewed_at, created_at"
        )
        .eq("property_id", propertyId)
        .order("created_at", { ascending: false }),
      supabase
        .from("inquiries")
        .select("id", { count: "exact", head: true })
        .eq("property_id", propertyId),
    ]);

  const rawRooms = (roomsRes.data ?? []) as OwnerRoomOption[];
  const rawImages = (imagesRes.data ?? []) as Omit<
    OwnerPropertyImage,
    "signedUrl"
  >[];
  const selectedAmenities = (amenitiesRes.data ?? []) as OwnerPropertyAmenity[];
  const rawVerifications = (vrRes.data ?? []) as Omit<
    OwnerVerificationRecord,
    "signedEvidenceUrls"
  >[];

  const [signedImageMap, signedEvidenceMap] = await Promise.all([
    signStoragePaths(
      "property-images",
      rawImages.map((img) => img.storage_path)
    ),
    signStoragePaths(
      "verification-evidence",
      rawVerifications.flatMap((v) => v.evidence_storage_paths ?? [])
    ),
  ]);

  const images: OwnerPropertyImage[] = rawImages.map((img) => ({
    ...img,
    signedUrl: signedImageMap.get(img.storage_path) ?? null,
  }));

  const verificationRecords: OwnerVerificationRecord[] = rawVerifications.map(
    (vr) => ({
      ...vr,
      evidence_storage_paths: vr.evidence_storage_paths ?? [],
      signedEvidenceUrls: (vr.evidence_storage_paths ?? []).map((p) => ({
        path: p,
        signedUrl: signedEvidenceMap.get(p) ?? null,
      })),
    })
  );

  const hasPendingVerification = verificationRecords.some(
    (vr) => vr.decision === "pending"
  );
  const pendingRecord = verificationRecords.find(
    (vr) => vr.decision === "pending"
  );
  const pendingAgeDays = pendingRecord
    ? Math.max(
        0,
        Math.floor(
          (Date.now() - new Date(pendingRecord.created_at).getTime()) /
            (1000 * 60 * 60 * 24)
        )
      )
    : null;
  const status = prop.status as DbPropertyStatus;
  const isArchived = prop.archived_at !== null;
  const isSuspended = status === "suspended";

  const hasHostDisplayName =
    Boolean(ownerHostDisplayName) &&
    (ownerHostDisplayName?.trim().length ?? 0) >= 2;
  const hasImage = images.length >= 1;
  const hasAvailableRoom = rawRooms.some(
    (r) => r.archived_at === null && r.is_available && r.available_beds > 0
  );

  const missingRequirements: string[] = [];
  if (!hasHostDisplayName) {
    missingRequirements.push(
      "Set your Host Brand Name in your owner profile before submitting."
    );
  }
  if (!hasImage) {
    missingRequirements.push("Upload at least 1 property photo.");
  }
  if (!hasAvailableRoom) {
    missingRequirements.push(
      "Add at least 1 active room option with available_beds > 0 and Available enabled."
    );
  }

  const canSubmitStatus =
    !isArchived &&
    !hasPendingVerification &&
    (status === "draft" || status === "rejected");

  const canDeleteDraft =
    status === "draft" &&
    !hasPendingVerification &&
    verificationRecords.length === 0 &&
    (inquiriesCountRes.count ?? 0) === 0;

  const cityObj = Array.isArray(prop.cities) ? prop.cities[0] : prop.cities;

  return {
    id: prop.id,
    owner_id: prop.owner_id,
    city_id: prop.city_id,
    nearby_college_id: prop.nearby_college_id,
    title: prop.title,
    slug: prop.slug,
    description: prop.description,
    property_type: prop.property_type as DbPropertyType,
    gender_policy: prop.gender_policy as DbGenderPolicy,
    locality: prop.locality,
    address_line: prop.address_line,
    postal_code: prop.postal_code,
    nearby_landmark: prop.nearby_landmark,
    is_available: Boolean(prop.is_available),
    status,
    is_verified: Boolean(prop.is_verified),
    published_at: prop.published_at,
    archived_at: prop.archived_at,
    created_at: prop.created_at,
    updated_at: prop.updated_at,
    city_name: (cityObj as { name?: string } | null)?.name ?? "Gujarat",
    rooms: rawRooms,
    images,
    selectedAmenities,
    verificationRecords,
    hasPendingVerification,
    pendingAgeDays,
    canDeleteDraft,
    readiness: {
      hasHostDisplayName,
      hasImage,
      hasAvailableRoom,
      canSubmit:
        canSubmitStatus &&
        hasHostDisplayName &&
        hasImage &&
        hasAvailableRoom,
      missingRequirements,
    },
    permissions: {
      canEditMaterialDetails:
        !isArchived &&
        !isSuspended &&
        !hasPendingVerification &&
        (status === "draft" || status === "rejected"),
      canToggleAvailability:
        !isArchived &&
        !isSuspended &&
        !hasPendingVerification &&
        status === "approved",
      canReopenDraft:
        !isSuspended &&
        !hasPendingVerification &&
        (status === "approved" || status === "rejected"),
      canManageAmenities:
        !isArchived && !isSuspended && !hasPendingVerification,
      canAddRooms:
        !isArchived &&
        !isSuspended &&
        !hasPendingVerification &&
        (status === "draft" || status === "rejected"),
      canUploadImages:
        !isArchived &&
        !isSuspended &&
        !hasPendingVerification &&
        (status === "draft" || status === "rejected"),
      canDeleteProperty: canDeleteDraft,
    },
  };
}
