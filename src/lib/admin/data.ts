import "server-only";

import { connection } from "next/server";
import { getCurrentUser, type AuthenticatedUser } from "@/lib/auth/session";
import {
  ADMIN_SIGNED_MEDIA_TTL_SECONDS,
  type AdminAmenityCategory,
  type PropertyLifecycleStatus,
  type ReportReason,
  type ReportStatus,
  type UserAccountRole,
  type VerificationChecklistKey,
  type VerificationDecision,
} from "@/lib/admin/constants";
import {
  isPropertyLifecycleStatus,
  isReportStatus,
  isScopedPropertyStoragePath,
  isUserAccountRole,
  isValidUuid,
  normalizePagination,
  sanitizeAdminSearchTerm,
} from "@/lib/admin/validation";
import { createClient } from "@/lib/supabase/server";

export class AdminAuthorizationError extends Error {
  constructor(message = "Active administrator privileges are required.") {
    super(message);
    this.name = "AdminAuthorizationError";
  }
}

async function requireAdminContext(): Promise<{
  admin: AuthenticatedUser;
  supabase: Awaited<ReturnType<typeof createClient>>;
}> {
  await connection();
  const user = await getCurrentUser();
  if (!user || user.role !== "admin" || !user.isActive) {
    throw new AdminAuthorizationError();
  }
  const supabase = await createClient();
  return { admin: user, supabase };
}

export interface PaginatedAdminResult<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface AdminOverviewStats {
  properties: {
    total: number;
    draft: number;
    pending: number;
    approved: number;
    rejected: number;
    suspended: number;
  };
  pendingVerificationCount: number;
  users: {
    ownersTotal: number;
    seekersTotal: number;
    adminsTotal: number;
    activeAccounts: number;
    suspendedAccounts: number;
  };
  reports: {
    openCount: number;
    underReviewCount: number;
  };
}

export interface AdminVerificationQueueItem {
  verificationId: string;
  propertyId: string;
  submittedBy: string;
  decision: VerificationDecision;
  checklist: Record<string, string>;
  evidenceNotes: string | null;
  evidenceCount: number;
  reviewNotes: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
  property: {
    id: string;
    title: string;
    slug: string;
    propertyType: string;
    genderPolicy: string;
    locality: string;
    cityName: string;
    status: PropertyLifecycleStatus;
    isVerified: boolean;
    archivedAt: string | null;
    updatedAt: string;
    imageCount: number;
    activeRoomCount: number;
  } | null;
  owner: {
    id: string;
    fullName: string;
    displayName: string;
    hostDisplayName: string | null;
    isVerifiedOwner: boolean;
    isActive: boolean;
  } | null;
}

export interface AdminVerificationEvidenceItem {
  storagePath: string;
  signedUrl: string | null;
}

export interface AdminVerificationRecordDetail {
  id: string;
  propertyId: string;
  submittedBy: string;
  reviewedBy: string | null;
  decision: VerificationDecision;
  checklist: Record<VerificationChecklistKey | string, string>;
  evidenceNotes: string | null;
  evidenceItems: AdminVerificationEvidenceItem[];
  reviewNotes: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface AdminVerificationDetail {
  property: {
    id: string;
    ownerId: string;
    title: string;
    slug: string;
    description: string;
    propertyType: string;
    genderPolicy: string;
    locality: string;
    addressLine: string;
    postalCode: string | null;
    nearbyLandmark: string | null;
    cityName: string;
    cityState: string;
    collegeName: string | null;
    status: PropertyLifecycleStatus;
    isVerified: boolean;
    isAvailable: boolean;
    publishedAt: string | null;
    archivedAt: string | null;
    createdAt: string;
    updatedAt: string;
  };
  owner: {
    id: string;
    fullName: string;
    email: string;
    phone: string | null;
    organizationName: string | null;
    displayName: string;
    hostDisplayName: string | null;
    isVerifiedOwner: boolean;
    isActive: boolean;
  };
  rooms: {
    id: string;
    label: string;
    roomType: string;
    sharingCapacity: number;
    isAc: boolean;
    hasAttachedBath: boolean;
    monthlyRentInr: number;
    securityDepositInr: number;
    totalBeds: number;
    availableBeds: number;
    isAvailable: boolean;
    archivedAt: string | null;
  }[];
  images: {
    id: string;
    storagePath: string;
    caption: string | null;
    altText: string | null;
    isCover: boolean;
    sortOrder: number;
    signedUrl: string | null;
  }[];
  amenities: {
    id: string;
    name: string;
    category: string;
    notes: string | null;
  }[];
  verificationRecords: AdminVerificationRecordDetail[];
}

export interface AdminPropertyDirectoryItem {
  id: string;
  title: string;
  slug: string;
  propertyType: string;
  genderPolicy: string;
  locality: string;
  cityName: string;
  status: PropertyLifecycleStatus;
  isVerified: boolean;
  isAvailable: boolean;
  archivedAt: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  owner: {
    id: string;
    displayName: string;
    hostDisplayName: string | null;
    isVerifiedOwner: boolean;
  } | null;
  roomCount: number;
  imageCount: number;
}

export interface AdminUserDirectoryItem {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: UserAccountRole;
  userType: string | null;
  organizationName: string | null;
  isVerifiedOwner: boolean;
  isActive: boolean;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
  displayName: string;
  hostDisplayName: string | null;
}

export interface AdminReportItem {
  id: string;
  propertyId: string;
  propertyTitle: string | null;
  propertyLocality: string | null;
  propertyStatus: PropertyLifecycleStatus | null;
  reporterId: string | null;
  reporterDisplayName: string | null;
  reason: ReportReason;
  details: string | null;
  status: ReportStatus;
  reviewedBy: string | null;
  reviewerDisplayName: string | null;
  resolutionNotes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminCatalogData {
  cities: {
    id: string;
    name: string;
    slug: string;
    state: string;
    tagline: string | null;
    isLaunchCity: boolean;
    isActive: boolean;
    displayOrder: number;
    createdAt: string;
    updatedAt: string;
  }[];
  colleges: {
    id: string;
    cityId: string;
    name: string;
    shortName: string | null;
    slug: string;
    locality: string;
    latitude: number | null;
    longitude: number | null;
    isActive: boolean;
    createdAt: string;
    updatedAt: string;
  }[];
  amenities: {
    id: string;
    name: string;
    slug: string;
    category: AdminAmenityCategory;
    iconName: string | null;
    isActive: boolean;
    createdAt: string;
  }[];
}

async function createSignedUrlBatch(
  supabase: Awaited<ReturnType<typeof createClient>>,
  bucket: "property-images" | "verification-evidence",
  paths: string[]
): Promise<Map<string, string | null>> {
  const result = new Map<string, string | null>();
  const uniquePaths = Array.from(new Set(paths.filter(Boolean)));
  if (uniquePaths.length === 0) return result;

  const signedPairs = await Promise.all(
    uniquePaths.map(async (path) => {
      const { data, error } = await supabase.storage
        .from(bucket)
        .createSignedUrl(path, ADMIN_SIGNED_MEDIA_TTL_SECONDS);
      return [path, error ? null : data?.signedUrl ?? null] as const;
    })
  );

  for (const [path, url] of signedPairs) {
    result.set(path, url);
  }
  return result;
}

/**
 * Loads platform-wide overview counts via authenticated Admin RLS client.
 */
export async function getAdminOverviewStats(): Promise<AdminOverviewStats> {
  const { supabase } = await requireAdminContext();

  const [
    totalPropsRes,
    draftPropsRes,
    pendingPropsRes,
    approvedPropsRes,
    rejectedPropsRes,
    suspendedPropsRes,
    pendingVrRes,
    ownersRes,
    seekersRes,
    adminsRes,
    activeAccountsRes,
    suspendedAccountsRes,
    openReportsRes,
    underReviewReportsRes,
  ] = await Promise.all([
    supabase.from("properties").select("id", { count: "exact", head: true }),
    supabase
      .from("properties")
      .select("id", { count: "exact", head: true })
      .eq("status", "draft"),
    supabase
      .from("properties")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending"),
    supabase
      .from("properties")
      .select("id", { count: "exact", head: true })
      .eq("status", "approved"),
    supabase
      .from("properties")
      .select("id", { count: "exact", head: true })
      .eq("status", "rejected"),
    supabase
      .from("properties")
      .select("id", { count: "exact", head: true })
      .eq("status", "suspended"),
    supabase
      .from("verification_records")
      .select("id", { count: "exact", head: true })
      .eq("decision", "pending"),
    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "owner")
      .is("deleted_at", null),
    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "seeker")
      .is("deleted_at", null),
    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "admin")
      .is("deleted_at", null),
    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("is_active", true)
      .is("deleted_at", null),
    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("is_active", false)
      .is("deleted_at", null),
    supabase
      .from("reports")
      .select("id", { count: "exact", head: true })
      .eq("status", "open"),
    supabase
      .from("reports")
      .select("id", { count: "exact", head: true })
      .eq("status", "under_review"),
  ]);

  return {
    properties: {
      total: totalPropsRes.count ?? 0,
      draft: draftPropsRes.count ?? 0,
      pending: pendingPropsRes.count ?? 0,
      approved: approvedPropsRes.count ?? 0,
      rejected: rejectedPropsRes.count ?? 0,
      suspended: suspendedPropsRes.count ?? 0,
    },
    pendingVerificationCount: pendingVrRes.count ?? 0,
    users: {
      ownersTotal: ownersRes.count ?? 0,
      seekersTotal: seekersRes.count ?? 0,
      adminsTotal: adminsRes.count ?? 0,
      activeAccounts: activeAccountsRes.count ?? 0,
      suspendedAccounts: suspendedAccountsRes.count ?? 0,
    },
    reports: {
      openCount: openReportsRes.count ?? 0,
      underReviewCount: underReviewReportsRes.count ?? 0,
    },
  };
}

/**
 * Loads paginated verification records (defaults to pending queue FIFO) with batched metadata,
 * optional property search across name/location/slug, and optional city filter.
 */
export async function getAdminVerificationQueue(options?: {
  page?: number;
  pageSize?: number;
  decision?: VerificationDecision | "all";
  search?: string;
  cityId?: string | null;
}): Promise<PaginatedAdminResult<AdminVerificationQueueItem>> {
  const { supabase } = await requireAdminContext();
  const { page, pageSize, from, to } = normalizePagination(options);
  const decisionFilter = options?.decision ?? "pending";
  const search = sanitizeAdminSearchTerm(options?.search);
  const cityId =
    options?.cityId && isValidUuid(options.cityId)
      ? options.cityId.trim()
      : null;

  let query = supabase
    .from("verification_records")
    .select(
      "id, property_id, submitted_by, reviewed_by, decision, checklist, evidence_notes, evidence_storage_paths, review_notes, reviewed_at, created_at, properties!inner(id)",
      { count: "exact" }
    )
    .order("created_at", { ascending: decisionFilter === "pending" })
    .range(from, to);

  if (decisionFilter !== "all") {
    query = query.eq("decision", decisionFilter);
  }
  if (cityId) {
    query = query.eq("properties.city_id", cityId);
  }
  if (search) {
    query = query.or(
      `title.ilike.%${search}%,locality.ilike.%${search}%,address_line.ilike.%${search}%,slug.ilike.%${search}%`,
      { referencedTable: "properties" }
    );
  }

  const { data: vrRows, count, error } = await query;
  const totalCount = count ?? 0;

  if (error || !vrRows || vrRows.length === 0) {
    return {
      items: [],
      totalCount,
      page,
      pageSize,
      totalPages: totalCount > 0 ? Math.ceil(totalCount / pageSize) : 0,
    };
  }

  const propertyIds = Array.from(new Set(vrRows.map((vr) => vr.property_id)));
  const ownerIds = Array.from(new Set(vrRows.map((vr) => vr.submitted_by)));

  const [propsRes, citiesRes, profilesRes, publicProfilesRes, imgRes, roomRes] =
    await Promise.all([
      supabase
        .from("properties")
        .select(
          "id, city_id, title, slug, property_type, gender_policy, locality, status, is_verified, archived_at, updated_at"
        )
        .in("id", propertyIds),
      supabase.from("cities").select("id, name"),
      supabase
        .from("profiles")
        .select("id, full_name, is_verified_owner, is_active")
        .in("id", ownerIds),
      supabase
        .from("public_profiles")
        .select("id, display_name, host_display_name, is_verified_owner")
        .in("id", ownerIds),
      supabase
        .from("property_images")
        .select("property_id")
        .in("property_id", propertyIds),
      supabase
        .from("room_options")
        .select("property_id")
        .in("property_id", propertyIds)
        .is("archived_at", null),
    ]);

  const cityNameById = new Map((citiesRes.data ?? []).map((c) => [c.id, c.name]));
  const propById = new Map((propsRes.data ?? []).map((p) => [p.id, p]));
  const profileById = new Map((profilesRes.data ?? []).map((p) => [p.id, p]));
  const pubProfileById = new Map(
    (publicProfilesRes.data ?? []).map((p) => [p.id, p])
  );

  const imgCountByProp = new Map<string, number>();
  for (const row of imgRes.data ?? []) {
    imgCountByProp.set(
      row.property_id,
      (imgCountByProp.get(row.property_id) ?? 0) + 1
    );
  }

  const roomCountByProp = new Map<string, number>();
  for (const row of roomRes.data ?? []) {
    roomCountByProp.set(
      row.property_id,
      (roomCountByProp.get(row.property_id) ?? 0) + 1
    );
  }

  const items: AdminVerificationQueueItem[] = vrRows.map((vr) => {
    const prop = propById.get(vr.property_id);
    const prof = profileById.get(vr.submitted_by);
    const pub = pubProfileById.get(vr.submitted_by);

    return {
      verificationId: vr.id,
      propertyId: vr.property_id,
      submittedBy: vr.submitted_by,
      decision: vr.decision as VerificationDecision,
      checklist: (vr.checklist ?? {}) as Record<string, string>,
      evidenceNotes: vr.evidence_notes,
      evidenceCount: Array.isArray(vr.evidence_storage_paths)
        ? vr.evidence_storage_paths.length
        : 0,
      reviewNotes: vr.review_notes,
      reviewedBy: vr.reviewed_by,
      reviewedAt: vr.reviewed_at,
      createdAt: vr.created_at,
      property: prop
        ? {
            id: prop.id,
            title: prop.title,
            slug: prop.slug,
            propertyType: prop.property_type,
            genderPolicy: prop.gender_policy,
            locality: prop.locality,
            cityName: cityNameById.get(prop.city_id) ?? "Gujarat",
            status: prop.status as PropertyLifecycleStatus,
            isVerified: Boolean(prop.is_verified),
            archivedAt: prop.archived_at,
            updatedAt: prop.updated_at,
            imageCount: imgCountByProp.get(prop.id) ?? 0,
            activeRoomCount: roomCountByProp.get(prop.id) ?? 0,
          }
        : null,
      owner: prof
        ? {
            id: prof.id,
            fullName: prof.full_name,
            displayName: pub?.display_name ?? prof.full_name,
            hostDisplayName: pub?.host_display_name ?? null,
            isVerifiedOwner: Boolean(prof.is_verified_owner),
            isActive: Boolean(prof.is_active),
          }
        : null,
    };
  });

  return {
    items,
    totalCount,
    page,
    pageSize,
    totalPages: Math.ceil(totalCount / pageSize),
  };
}

/**
 * Loads full property moderation context including short-lived signed URLs for
 * private property-images and verification-evidence via authenticated Admin RLS.
 */
export async function getAdminVerificationDetail(
  propertyId: string
): Promise<AdminVerificationDetail | null> {
  const { supabase } = await requireAdminContext();
  if (!isValidUuid(propertyId)) {
    return null;
  }

  const { data: prop, error: propErr } = await supabase
    .from("properties")
    .select(
      "id, owner_id, city_id, nearby_college_id, title, slug, description, property_type, gender_policy, locality, address_line, postal_code, nearby_landmark, is_available, status, is_verified, published_at, archived_at, created_at, updated_at"
    )
    .eq("id", propertyId)
    .maybeSingle();

  if (propErr || !prop) {
    return null;
  }

  const [
    cityRes,
    collegeRes,
    ownerProfileRes,
    ownerPubRes,
    roomsRes,
    imagesRes,
    propAmenitiesRes,
    amenitiesRes,
    vrRes,
  ] = await Promise.all([
    supabase
      .from("cities")
      .select("id, name, state")
      .eq("id", prop.city_id)
      .maybeSingle(),
    prop.nearby_college_id
      ? supabase
          .from("colleges")
          .select("id, name")
          .eq("id", prop.nearby_college_id)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    supabase
      .from("profiles")
      .select(
        "id, full_name, email, phone, organization_name, is_verified_owner, is_active"
      )
      .eq("id", prop.owner_id)
      .maybeSingle(),
    supabase
      .from("public_profiles")
      .select("id, display_name, host_display_name")
      .eq("id", prop.owner_id)
      .maybeSingle(),
    supabase
      .from("room_options")
      .select(
        "id, label, room_type, sharing_capacity, is_ac, has_attached_bath, monthly_rent_inr, security_deposit_inr, total_beds, available_beds, is_available, archived_at"
      )
      .eq("property_id", propertyId)
      .order("sort_order", { ascending: true }),
    supabase
      .from("property_images")
      .select("id, storage_path, caption, alt_text, is_cover, sort_order")
      .eq("property_id", propertyId)
      .order("is_cover", { ascending: false })
      .order("sort_order", { ascending: true }),
    supabase
      .from("property_amenities")
      .select("amenity_id, notes")
      .eq("property_id", propertyId),
    supabase.from("amenities").select("id, name, category"),
    supabase
      .from("verification_records")
      .select(
        "id, property_id, submitted_by, reviewed_by, decision, checklist, evidence_notes, evidence_storage_paths, review_notes, reviewed_at, created_at"
      )
      .eq("property_id", propertyId)
      .order("created_at", { ascending: false }),
  ]);

  const rawImages = imagesRes.data ?? [];
  const rawVrList = vrRes.data ?? [];

  const validImagePaths = rawImages
    .map((img) => img.storage_path)
    .filter((path) => isScopedPropertyStoragePath(path, prop.owner_id, prop.id));

  const allEvidencePaths = rawVrList
    .flatMap((vr) =>
      Array.isArray(vr.evidence_storage_paths) ? vr.evidence_storage_paths : []
    )
    .filter((path) => isScopedPropertyStoragePath(path, prop.owner_id, prop.id));

  const [signedImages, signedEvidence] = await Promise.all([
    createSignedUrlBatch(supabase, "property-images", validImagePaths),
    createSignedUrlBatch(supabase, "verification-evidence", allEvidencePaths),
  ]);

  const amenityById = new Map((amenitiesRes.data ?? []).map((a) => [a.id, a]));
  const ownerProf = ownerProfileRes.data;
  const ownerPub = ownerPubRes.data;

  return {
    property: {
      id: prop.id,
      ownerId: prop.owner_id,
      title: prop.title,
      slug: prop.slug,
      description: prop.description,
      propertyType: prop.property_type,
      genderPolicy: prop.gender_policy,
      locality: prop.locality,
      addressLine: prop.address_line,
      postalCode: prop.postal_code,
      nearbyLandmark: prop.nearby_landmark,
      cityName: cityRes.data?.name ?? "Gujarat",
      cityState: cityRes.data?.state ?? "Gujarat",
      collegeName: collegeRes.data?.name ?? null,
      status: prop.status as PropertyLifecycleStatus,
      isVerified: Boolean(prop.is_verified),
      isAvailable: Boolean(prop.is_available),
      publishedAt: prop.published_at,
      archivedAt: prop.archived_at,
      createdAt: prop.created_at,
      updatedAt: prop.updated_at,
    },
    owner: {
      id: prop.owner_id,
      fullName: ownerProf?.full_name ?? "Property Owner",
      email: ownerProf?.email ?? "",
      phone: ownerProf?.phone ?? null,
      organizationName: ownerProf?.organization_name ?? null,
      displayName: ownerPub?.display_name ?? ownerProf?.full_name ?? "Owner",
      hostDisplayName: ownerPub?.host_display_name ?? null,
      isVerifiedOwner: Boolean(ownerProf?.is_verified_owner),
      isActive: Boolean(ownerProf?.is_active ?? true),
    },
    rooms: (roomsRes.data ?? []).map((r) => ({
      id: r.id,
      label: r.label,
      roomType: r.room_type,
      sharingCapacity: r.sharing_capacity,
      isAc: Boolean(r.is_ac),
      hasAttachedBath: Boolean(r.has_attached_bath),
      monthlyRentInr: r.monthly_rent_inr,
      securityDepositInr: r.security_deposit_inr,
      totalBeds: r.total_beds,
      availableBeds: r.available_beds,
      isAvailable: Boolean(r.is_available),
      archivedAt: r.archived_at,
    })),
    images: rawImages.map((img) => ({
      id: img.id,
      storagePath: img.storage_path,
      caption: img.caption,
      altText: img.alt_text,
      isCover: Boolean(img.is_cover),
      sortOrder: img.sort_order,
      signedUrl: signedImages.get(img.storage_path) ?? null,
    })),
    amenities: (propAmenitiesRes.data ?? []).map((pa) => {
      const meta = amenityById.get(pa.amenity_id);
      return {
        id: pa.amenity_id,
        name: meta?.name ?? "Amenity",
        category: meta?.category ?? "general",
        notes: pa.notes,
      };
    }),
    verificationRecords: rawVrList.map((vr) => ({
      id: vr.id,
      propertyId: vr.property_id,
      submittedBy: vr.submitted_by,
      reviewedBy: vr.reviewed_by,
      decision: vr.decision as VerificationDecision,
      checklist: (vr.checklist ?? {}) as Record<string, string>,
      evidenceNotes: vr.evidence_notes,
      evidenceItems: (Array.isArray(vr.evidence_storage_paths)
        ? vr.evidence_storage_paths
        : []
      ).map((path) => ({
        storagePath: path,
        signedUrl: signedEvidence.get(path) ?? null,
      })),
      reviewNotes: vr.review_notes,
      reviewedAt: vr.reviewed_at,
      createdAt: vr.created_at,
    })),
  };
}

/**
 * Paginated property directory for Admin moderation. Excludes private verification evidence.
 */
export async function getAdminPropertyDirectory(options?: {
  page?: number;
  pageSize?: number;
  status?: PropertyLifecycleStatus | "all";
  search?: string;
  isVerified?: boolean | null;
}): Promise<PaginatedAdminResult<AdminPropertyDirectoryItem>> {
  const { supabase } = await requireAdminContext();
  const { page, pageSize, from, to } = normalizePagination(options);
  const search = sanitizeAdminSearchTerm(options?.search);

  let query = supabase
    .from("properties")
    .select(
      "id, owner_id, city_id, title, slug, property_type, gender_policy, locality, status, is_verified, is_available, archived_at, published_at, created_at, updated_at",
      { count: "exact" }
    )
    .order("updated_at", { ascending: false })
    .range(from, to);

  if (options?.status && options.status !== "all" && isPropertyLifecycleStatus(options.status)) {
    query = query.eq("status", options.status);
  }
  if (typeof options?.isVerified === "boolean") {
    query = query.eq("is_verified", options.isVerified);
  }
  if (search) {
    query = query.or(
      `title.ilike.%${search}%,locality.ilike.%${search}%,slug.ilike.%${search}%`
    );
  }

  const { data: rows, count, error } = await query;
  const totalCount = count ?? 0;

  if (error || !rows || rows.length === 0) {
    return {
      items: [],
      totalCount,
      page,
      pageSize,
      totalPages: totalCount > 0 ? Math.ceil(totalCount / pageSize) : 0,
    };
  }

  const propIds = rows.map((p) => p.id);
  const ownerIds = Array.from(new Set(rows.map((p) => p.owner_id)));

  const [citiesRes, ownersRes, roomsRes, imagesRes] = await Promise.all([
    supabase.from("cities").select("id, name"),
    supabase
      .from("public_profiles")
      .select("id, display_name, host_display_name, is_verified_owner")
      .in("id", ownerIds),
    supabase
      .from("room_options")
      .select("property_id")
      .in("property_id", propIds)
      .is("archived_at", null),
    supabase
      .from("property_images")
      .select("property_id")
      .in("property_id", propIds),
  ]);

  const cityById = new Map((citiesRes.data ?? []).map((c) => [c.id, c.name]));
  const ownerById = new Map((ownersRes.data ?? []).map((o) => [o.id, o]));
  const roomCountByProp = new Map<string, number>();
  for (const r of roomsRes.data ?? []) {
    roomCountByProp.set(
      r.property_id,
      (roomCountByProp.get(r.property_id) ?? 0) + 1
    );
  }
  const imgCountByProp = new Map<string, number>();
  for (const i of imagesRes.data ?? []) {
    imgCountByProp.set(
      i.property_id,
      (imgCountByProp.get(i.property_id) ?? 0) + 1
    );
  }

  const items: AdminPropertyDirectoryItem[] = rows.map((prop) => {
    const owner = ownerById.get(prop.owner_id);
    return {
      id: prop.id,
      title: prop.title,
      slug: prop.slug,
      propertyType: prop.property_type,
      genderPolicy: prop.gender_policy,
      locality: prop.locality,
      cityName: cityById.get(prop.city_id) ?? "Gujarat",
      status: prop.status as PropertyLifecycleStatus,
      isVerified: Boolean(prop.is_verified),
      isAvailable: Boolean(prop.is_available),
      archivedAt: prop.archived_at,
      publishedAt: prop.published_at,
      createdAt: prop.created_at,
      updatedAt: prop.updated_at,
      owner: owner
        ? {
            id: owner.id,
            displayName: owner.display_name,
            hostDisplayName: owner.host_display_name,
            isVerifiedOwner: Boolean(owner.is_verified_owner),
          }
        : null,
      roomCount: roomCountByProp.get(prop.id) ?? 0,
      imageCount: imgCountByProp.get(prop.id) ?? 0,
    };
  });

  return {
    items,
    totalCount,
    page,
    pageSize,
    totalPages: Math.ceil(totalCount / pageSize),
  };
}

/**
 * Paginated user directory via authenticated Admin RLS client.
 * Never touches auth.users or authentication secrets/tokens.
 */
export async function getAdminUserDirectory(options?: {
  page?: number;
  pageSize?: number;
  role?: UserAccountRole | "all";
  isActive?: boolean | null;
  search?: string;
}): Promise<PaginatedAdminResult<AdminUserDirectoryItem>> {
  const { supabase } = await requireAdminContext();
  const { page, pageSize, from, to } = normalizePagination(options);
  const search = sanitizeAdminSearchTerm(options?.search);

  let query = supabase
    .from("profiles")
    .select(
      "id, full_name, email, phone, role, user_type, organization_name, is_verified_owner, is_active, deleted_at, created_at, updated_at",
      { count: "exact" }
    )
    .order("created_at", { ascending: false })
    .range(from, to);

  if (options?.role && options.role !== "all" && isUserAccountRole(options.role)) {
    query = query.eq("role", options.role);
  }
  if (typeof options?.isActive === "boolean") {
    query = query.eq("is_active", options.isActive);
  }
  if (search) {
    query = query.or(
      `full_name.ilike.%${search}%,email.ilike.%${search}%,organization_name.ilike.%${search}%`
    );
  }

  const { data: rows, count, error } = await query;
  const totalCount = count ?? 0;

  if (error || !rows || rows.length === 0) {
    return {
      items: [],
      totalCount,
      page,
      pageSize,
      totalPages: totalCount > 0 ? Math.ceil(totalCount / pageSize) : 0,
    };
  }

  const userIds = rows.map((u) => u.id);
  const { data: pubProfiles } = await supabase
    .from("public_profiles")
    .select("id, display_name, host_display_name")
    .in("id", userIds);

  const pubById = new Map((pubProfiles ?? []).map((p) => [p.id, p]));

  const items: AdminUserDirectoryItem[] = rows.map((row) => {
    const pub = pubById.get(row.id);
    return {
      id: row.id,
      fullName: row.full_name,
      email: row.email,
      phone: row.phone,
      role: row.role as UserAccountRole,
      userType: row.user_type,
      organizationName: row.organization_name,
      isVerifiedOwner: Boolean(row.is_verified_owner),
      isActive: Boolean(row.is_active),
      deletedAt: row.deleted_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      displayName: pub?.display_name ?? row.full_name,
      hostDisplayName: pub?.host_display_name ?? null,
    };
  });

  return {
    items,
    totalCount,
    page,
    pageSize,
    totalPages: Math.ceil(totalCount / pageSize),
  };
}

/**
 * Paginated moderation reports loader governed by reports_auth_select (is_admin()).
 */
export async function getAdminReports(options?: {
  page?: number;
  pageSize?: number;
  status?: ReportStatus | "all";
}): Promise<PaginatedAdminResult<AdminReportItem>> {
  const { supabase } = await requireAdminContext();
  const { page, pageSize, from, to } = normalizePagination(options);

  let query = supabase
    .from("reports")
    .select(
      "id, property_id, reporter_id, reason, details, status, reviewed_by, resolution_notes, created_at, updated_at",
      { count: "exact" }
    )
    .order("created_at", { ascending: false })
    .range(from, to);

  if (options?.status && options.status !== "all" && isReportStatus(options.status)) {
    query = query.eq("status", options.status);
  }

  const { data: rows, count, error } = await query;
  const totalCount = count ?? 0;

  if (error || !rows || rows.length === 0) {
    return {
      items: [],
      totalCount,
      page,
      pageSize,
      totalPages: totalCount > 0 ? Math.ceil(totalCount / pageSize) : 0,
    };
  }

  const propertyIds = Array.from(new Set(rows.map((r) => r.property_id)));
  const profileIds = Array.from(
    new Set(
      rows
        .flatMap((r) => [r.reporter_id, r.reviewed_by])
        .filter((id): id is string => Boolean(id))
    )
  );

  const [propsRes, profilesRes] = await Promise.all([
    supabase
      .from("properties")
      .select("id, title, locality, status")
      .in("id", propertyIds),
    profileIds.length > 0
      ? supabase
          .from("public_profiles")
          .select("id, display_name")
          .in("id", profileIds)
      : Promise.resolve({
          data: [] as { id: string; display_name: string }[],
          error: null,
        }),
  ]);

  const propById = new Map((propsRes.data ?? []).map((p) => [p.id, p]));
  const profileById = new Map((profilesRes.data ?? []).map((p) => [p.id, p]));

  const items: AdminReportItem[] = rows.map((row) => {
    const prop = propById.get(row.property_id);
    return {
      id: row.id,
      propertyId: row.property_id,
      propertyTitle: prop?.title ?? null,
      propertyLocality: prop?.locality ?? null,
      propertyStatus: prop ? (prop.status as PropertyLifecycleStatus) : null,
      reporterId: row.reporter_id,
      reporterDisplayName: row.reporter_id
        ? profileById.get(row.reporter_id)?.display_name ?? null
        : null,
      reason: row.reason as ReportReason,
      details: row.details,
      status: row.status as ReportStatus,
      reviewedBy: row.reviewed_by,
      reviewerDisplayName: row.reviewed_by
        ? profileById.get(row.reviewed_by)?.display_name ?? null
        : null,
      resolutionNotes: row.resolution_notes,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  });

  return {
    items,
    totalCount,
    page,
    pageSize,
    totalPages: Math.ceil(totalCount / pageSize),
  };
}

/**
 * Loads full cities, colleges, and amenities (active and inactive) for Admin management
 * using the authenticated SSR client without public catalog caching.
 */
export async function getAdminCatalogs(): Promise<AdminCatalogData> {
  const { supabase } = await requireAdminContext();

  const [citiesRes, collegesRes, amenitiesRes] = await Promise.all([
    supabase
      .from("cities")
      .select(
        "id, name, slug, state, tagline, is_launch_city, is_active, display_order, created_at, updated_at"
      )
      .order("display_order", { ascending: true })
      .order("name", { ascending: true }),
    supabase
      .from("colleges")
      .select(
        "id, city_id, name, short_name, slug, locality, latitude, longitude, is_active, created_at, updated_at"
      )
      .order("name", { ascending: true }),
    supabase
      .from("amenities")
      .select("id, name, slug, category, icon_name, is_active, created_at")
      .order("category", { ascending: true })
      .order("name", { ascending: true }),
  ]);

  return {
    cities: (citiesRes.data ?? []).map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      state: c.state,
      tagline: c.tagline,
      isLaunchCity: Boolean(c.is_launch_city),
      isActive: Boolean(c.is_active),
      displayOrder: c.display_order,
      createdAt: c.created_at,
      updatedAt: c.updated_at,
    })),
    colleges: (collegesRes.data ?? []).map((col) => ({
      id: col.id,
      cityId: col.city_id,
      name: col.name,
      shortName: col.short_name,
      slug: col.slug,
      locality: col.locality,
      latitude: col.latitude !== null ? Number(col.latitude) : null,
      longitude: col.longitude !== null ? Number(col.longitude) : null,
      isActive: Boolean(col.is_active),
      createdAt: col.created_at,
      updatedAt: col.updated_at,
    })),
    amenities: (amenitiesRes.data ?? []).map((a) => ({
      id: a.id,
      name: a.name,
      slug: a.slug,
      category: a.category as AdminAmenityCategory,
      iconName: a.icon_name,
      isActive: Boolean(a.is_active),
      createdAt: a.created_at,
    })),
  };
}
