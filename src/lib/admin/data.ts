import { timed } from "@/lib/runtime-diagnostics";
import { adminDateBoundary } from "@/lib/admin/date-range";
import "server-only";

import { connection } from "next/server";
import { getCurrentUser, type AuthenticatedUser } from "@/lib/auth/session";
import {
  ADMIN_SIGNED_MEDIA_TTL_SECONDS,
  REPORT_REASONS,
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
  resolveSelectedVerificationId,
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
  const user = await timed("admin.role", getCurrentUser());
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
  hasError?: boolean;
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
  support?: {
    openCount: number;
    inProgressCount: number;
  };
  failedSections: (
    | "properties"
    | "pendingVerification"
    | "users"
    | "reports"
    | "support"
  )[];
  hasError: boolean;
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
  selectedVerificationId: string | null;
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
  totalBeds: number;
  availableBeds: number;
  imageCount: number;
  latestVerificationId: string | null;
  latestVerificationDecision: VerificationDecision | null;
}

export interface AdminPropertyDetail {
  property: AdminVerificationDetail["property"];
  owner: AdminVerificationDetail["owner"];
  rooms: AdminVerificationDetail["rooms"];
  images: AdminVerificationDetail["images"];
  amenities: AdminVerificationDetail["amenities"];
  latestVerification: {
    id: string;
    decision: VerificationDecision;
    reviewNotes: string | null;
    reviewedAt: string | null;
    createdAt: string;
  } | null;
  verificationCount: number;
  reportCount: number;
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

export interface AdminUserDetail {
  user: AdminUserDirectoryItem;
  cityName: string | null;
  collegeName: string | null;
  stats: {
    propertyCount: number;
    approvedPropertyCount: number;
    inquiriesSentCount: number;
    inquiriesReceivedCount: number;
    openReportsAgainstOwnedCount: number;
  };
  ownedProperties: {
    id: string;
    title: string;
    locality: string;
    cityName: string;
    propertyType: string;
    status: PropertyLifecycleStatus;
    isVerified: boolean;
    isAvailable: boolean;
    archivedAt: string | null;
    updatedAt: string;
  }[];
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

export interface AdminReportDetail extends AdminReportItem {
  reporterRole: UserAccountRole | null;
  reporterIsActive: boolean | null;
  reviewerRole: UserAccountRole | null;
  property: {
    id: string;
    title: string;
    slug: string;
    locality: string;
    cityName: string;
    propertyType: string;
    genderPolicy: string;
    status: PropertyLifecycleStatus;
    isVerified: boolean;
    isAvailable: boolean;
    archivedAt: string | null;
    ownerId: string;
    ownerDisplayName: string | null;
  } | null;
  propertyReportCount: number;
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
    propertyCount: number;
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
    propertyCount: number;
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
    propertyCount: number;
  }[];
  hasError: boolean;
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

type CountResponse = {
  count: number | null;
  error: unknown;
};

function readCountResponse(
  result: PromiseSettledResult<CountResponse>
): number | null {
  if (
    result.status === "rejected" ||
    result.value.error ||
    typeof result.value.count !== "number"
  ) {
    return null;
  }
  return result.value.count;
}

/**
 * Loads platform-wide overview counts via authenticated Admin RLS client.
 */
export async function getAdminOverviewStats(options?: {
  lite?: boolean;
}): Promise<AdminOverviewStats> {
  const { supabase } = await requireAdminContext();

  const lite = options?.lite === true;
  const countPromises: PromiseLike<CountResponse>[] = [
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
    supabase
      .from("support_tickets")
      .select("id", { count: "exact", head: true })
      .eq("status", "open"),
    supabase
      .from("support_tickets")
      .select("id", { count: "exact", head: true })
      .eq("status", "in_progress"),
  ];

  const countResults = await timed("admin.counts", Promise.allSettled(
    lite
      ? [
          countPromises[6],
          countPromises[12],
          countPromises[13],
          countPromises[14],
          countPromises[15],
        ]
      : countPromises
  ));

  const counts = countResults.map(readCountResponse);
  const failedSections: AdminOverviewStats["failedSections"] = [];

  if (lite) {
    const [pendingVr, openReports, underReviewReports, openSupport, inProgressSupport] =
      counts;
    if (pendingVr === null) failedSections.push("pendingVerification");
    if (openReports === null || underReviewReports === null)
      failedSections.push("reports");
    if (openSupport === null || inProgressSupport === null)
      failedSections.push("support");

    return {
      properties: {
        total: 0,
        draft: 0,
        pending: 0,
        approved: 0,
        rejected: 0,
        suspended: 0,
      },
      pendingVerificationCount: pendingVr ?? 0,
      users: {
        ownersTotal: 0,
        seekersTotal: 0,
        adminsTotal: 0,
        activeAccounts: 0,
        suspendedAccounts: 0,
      },
      reports: {
        openCount: openReports ?? 0,
        underReviewCount: underReviewReports ?? 0,
      },
      support: {
        openCount: openSupport ?? 0,
        inProgressCount: inProgressSupport ?? 0,
      },
      failedSections,
      hasError: failedSections.length > 0,
    };
  }

  const [
    totalProps,
    draftProps,
    pendingProps,
    approvedProps,
    rejectedProps,
    suspendedProps,
    pendingVr,
    owners,
    seekers,
    admins,
    activeAccounts,
    suspendedAccounts,
    openReports,
    underReviewReports,
    openSupport,
    inProgressSupport,
  ] = counts;

  if (
    [
      totalProps,
      draftProps,
      pendingProps,
      approvedProps,
      rejectedProps,
      suspendedProps,
    ].some((count) => count === null)
  ) {
    failedSections.push("properties");
  }
  if (pendingVr === null) failedSections.push("pendingVerification");
  if (
    [owners, seekers, admins, activeAccounts, suspendedAccounts].some(
      (count) => count === null
    )
  ) {
    failedSections.push("users");
  }
  if (openReports === null || underReviewReports === null)
    failedSections.push("reports");
  if (openSupport === null || inProgressSupport === null)
    failedSections.push("support");

  return {
    properties: {
      total: totalProps ?? 0,
      draft: draftProps ?? 0,
      pending: pendingProps ?? 0,
      approved: approvedProps ?? 0,
      rejected: rejectedProps ?? 0,
      suspended: suspendedProps ?? 0,
    },
    pendingVerificationCount: pendingVr ?? 0,
    users: {
      ownersTotal: owners ?? 0,
      seekersTotal: seekers ?? 0,
      adminsTotal: admins ?? 0,
      activeAccounts: activeAccounts ?? 0,
      suspendedAccounts: suspendedAccounts ?? 0,
    },
    reports: {
      openCount: openReports ?? 0,
      underReviewCount: underReviewReports ?? 0,
    },
    support: {
      openCount: openSupport ?? 0,
      inProgressCount: inProgressSupport ?? 0,
    },
    failedSections,
    hasError: failedSections.length > 0,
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
    .order("id", { ascending: true })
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

  if (error) {
    return {
      items: [],
      totalCount: 0,
      page,
      pageSize,
      totalPages: 0,
      hasError: true,
    };
  }

  if (!vrRows || vrRows.length === 0) {
    return {
      items: [],
      totalCount,
      page,
      pageSize,
      totalPages: totalCount > 0 ? Math.ceil(totalCount / pageSize) : 0,
      hasError: false,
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

  if ([propsRes, citiesRes, profilesRes, publicProfilesRes, imgRes, roomRes].some(result => result.error)) {
    throw new Error("Could not load verification queue context.");
  }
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
    hasError: false,
  };
}

async function loadPropertyBaseContext(
  supabase: Awaited<ReturnType<typeof createClient>>,
  propertyId: string,
  options: { includeVerificationEvidence: boolean }
): Promise<{
  detail: Omit<
    AdminVerificationDetail,
    "verificationRecords" | "selectedVerificationId"
  >;
  rawVrList: {
    id: string;
    property_id: string;
    submitted_by: string;
    reviewed_by: string | null;
    decision: string;
    checklist: unknown;
    evidence_notes: string | null;
    evidence_storage_paths: unknown;
    review_notes: string | null;
    reviewed_at: string | null;
    created_at: string;
  }[];
  signedEvidence: Map<string, string | null>;
  reportCount: number;
} | null> {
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

  if (propErr) {
    throw new Error("Failed to load property moderation context.");
  }
  if (!prop) {
    return null;
  }

  const vrColumns = options.includeVerificationEvidence
    ? "id, property_id, submitted_by, reviewed_by, decision, checklist, evidence_notes, evidence_storage_paths, review_notes, reviewed_at, created_at"
    : "id, property_id, submitted_by, reviewed_by, decision, review_notes, reviewed_at, created_at";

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
    reportCountRes,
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
    timed("admin.rooms", supabase
      .from("room_options")
      .select(
        "id, label, room_type, sharing_capacity, is_ac, has_attached_bath, monthly_rent_inr, security_deposit_inr, total_beds, available_beds, is_available, archived_at"
      )
      .eq("property_id", propertyId)
      .order("sort_order", { ascending: true })),
    timed("admin.images", supabase
      .from("property_images")
      .select("id, storage_path, caption, alt_text, is_cover, sort_order")
      .eq("property_id", propertyId)
      .order("is_cover", { ascending: false })
      .order("sort_order", { ascending: true })),
    supabase
      .from("property_amenities")
      .select("amenity_id, notes")
      .eq("property_id", propertyId),
    supabase.from("amenities").select("id, name, category"),
    timed("admin.history", supabase
      .from("verification_records")
      .select(vrColumns)
      .eq("property_id", propertyId)
      .order("created_at", { ascending: false })),
    supabase
      .from("reports")
      .select("id", { count: "exact", head: true })
      .eq("property_id", propertyId),
  ]);

  const rawImages = imagesRes.data ?? [];
  if ([cityRes, collegeRes, ownerProfileRes, ownerPubRes, roomsRes, imagesRes, propAmenitiesRes, amenitiesRes, vrRes, reportCountRes].some(result => result.error)) {
    throw new Error("Could not load the complete property review.");
  }
  const rawVrList = (vrRes.data ?? []) as unknown as {
    id: string;
    property_id: string;
    submitted_by: string;
    reviewed_by: string | null;
    decision: string;
    checklist?: unknown;
    evidence_notes?: string | null;
    evidence_storage_paths?: unknown;
    review_notes: string | null;
    reviewed_at: string | null;
    created_at: string;
  }[];

  const validImagePaths = rawImages
    .map((img) => img.storage_path)
    .filter((path) => isScopedPropertyStoragePath(path, prop.owner_id, prop.id));

  const allEvidencePaths = options.includeVerificationEvidence
    ? rawVrList
        .flatMap((vr) =>
          Array.isArray(vr.evidence_storage_paths)
            ? (vr.evidence_storage_paths as string[])
            : []
        )
        .filter((path) => isScopedPropertyStoragePath(path, prop.owner_id, prop.id))
    : [];

  const [signedImages, signedEvidence] = await timed("admin.signing", Promise.all([
    createSignedUrlBatch(supabase, "property-images", validImagePaths),
    options.includeVerificationEvidence
      ? createSignedUrlBatch(supabase, "verification-evidence", allEvidencePaths)
      : Promise.resolve(new Map<string, string | null>()),
  ]));

  const amenityById = new Map((amenitiesRes.data ?? []).map((a) => [a.id, a]));
  const ownerProf = ownerProfileRes.data;
  const ownerPub = ownerPubRes.data;

  return {
    detail: {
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
    },
    rawVrList: rawVrList.map((vr) => ({
      ...vr,
      checklist: vr.checklist ?? {},
      evidence_notes: vr.evidence_notes ?? null,
      evidence_storage_paths: vr.evidence_storage_paths ?? [],
    })),
    signedEvidence,
    reportCount: reportCountRes.count ?? 0,
  };
}

/**
 * Loads full property moderation context including short-lived signed URLs for
 * private property-images and verification-evidence via authenticated Admin RLS.
 */
export async function getAdminVerificationDetail(
  propertyId: string,
  verificationId?: string
): Promise<AdminVerificationDetail | null> {
  const { supabase } = await requireAdminContext();
  const context = await timed("admin.review", loadPropertyBaseContext(supabase, propertyId, {
    includeVerificationEvidence: true,
  }));

  if (!context) {
    return null;
  }

  const selectedVerificationId = resolveSelectedVerificationId(
    context.rawVrList.map((record) => record.id),
    verificationId
  );
  if (verificationId && selectedVerificationId === null) {
    return null;
  }

  return {
    ...context.detail,
    selectedVerificationId,
    verificationRecords: context.rawVrList.map((vr) => ({
      id: vr.id,
      propertyId: vr.property_id,
      submittedBy: vr.submitted_by,
      reviewedBy: vr.reviewed_by,
      decision: vr.decision as VerificationDecision,
      checklist: (vr.checklist ?? {}) as Record<string, string>,
      evidenceNotes: vr.evidence_notes,
      evidenceItems: (Array.isArray(vr.evidence_storage_paths)
        ? (vr.evidence_storage_paths as string[])
        : []
      ).map((path) => ({
        storagePath: path,
        signedUrl: context.signedEvidence.get(path) ?? null,
      })),
      reviewNotes: vr.review_notes,
      reviewedAt: vr.reviewed_at,
      createdAt: vr.created_at,
    })),
  };
}

/**
 * Loads full property lifecycle details for Admin Property Management without
 * signing or exposing private verification-evidence media.
 */
export async function getAdminPropertyDetail(
  propertyId: string
): Promise<AdminPropertyDetail | null> {
  const { supabase } = await requireAdminContext();
  const context = await loadPropertyBaseContext(supabase, propertyId, {
    includeVerificationEvidence: false,
  });

  if (!context) {
    return null;
  }

  const latest = context.rawVrList[0] ?? null;

  return {
    ...context.detail,
    latestVerification: latest
      ? {
          id: latest.id,
          decision: latest.decision as VerificationDecision,
          reviewNotes: latest.review_notes,
          reviewedAt: latest.reviewed_at,
          createdAt: latest.created_at,
        }
      : null,
    verificationCount: context.rawVrList.length,
    reportCount: context.reportCount,
  };
}

/**
 * Paginated property directory for Admin moderation. Excludes private verification evidence.
 */
export async function getAdminPropertyDirectory(options?: {
  page?: number;
  pageSize?: number;
  status?: PropertyLifecycleStatus | "all";
  cityId?: string | null;
  search?: string;
  isVerified?: boolean | null;
  ownerSearch?: string;
  isArchived?: boolean | null;
  visibility?: "all" | "public" | "private";
  fromDate?: string;
  toDate?: string;
  sort?: "updated" | "created" | "title";
}): Promise<PaginatedAdminResult<AdminPropertyDirectoryItem>> {
  const { supabase } = await requireAdminContext();
  const { page, pageSize, from, to } = normalizePagination(options);
  const search = sanitizeAdminSearchTerm(options?.search);
  const ownerSearch = sanitizeAdminSearchTerm(options?.ownerSearch);

  let matchedOwnerIds: string[] | null = null;
  if (ownerSearch) {
    const [publicOwnerRes, profileOwnerRes] = await Promise.all([
      supabase
        .from("public_profiles")
        .select("id")
        .or(
          `display_name.ilike.%${ownerSearch}%,host_display_name.ilike.%${ownerSearch}%`
        )
        .limit(100),
      supabase
        .from("profiles")
        .select("id")
        .or(
          `full_name.ilike.%${ownerSearch}%,email.ilike.%${ownerSearch}%`
        )
        .limit(100),
    ]);
    if (publicOwnerRes.error || profileOwnerRes.error) throw new Error("Could not search property owners.");
    matchedOwnerIds = Array.from(
      new Set([
        ...((publicOwnerRes.data ?? []) as { id: string }[]).map((row) => row.id),
        ...((profileOwnerRes.data ?? []) as { id: string }[]).map(
          (row) => row.id
        ),
      ])
    );
    if (matchedOwnerIds.length === 0) {
      return {
        items: [],
        totalCount: 0,
        page,
        pageSize,
        totalPages: 0,
        hasError: false,
      };
    }
  }

  let query = supabase
    .from("properties")
    .select(
      "id, owner_id, city_id, title, slug, property_type, gender_policy, locality, status, is_verified, is_available, archived_at, published_at, created_at, updated_at",
      { count: "exact" }
    )
    .order(
      options?.sort === "created"
        ? "created_at"
        : options?.sort === "title"
          ? "title"
          : "updated_at",
      { ascending: options?.sort === "title" }
    )
    .order("id", { ascending: true })
    .range(from, to);

  if (options?.status && options.status !== "all" && isPropertyLifecycleStatus(options.status)) {
    query = query.eq("status", options.status);
  }
  if (options?.cityId && isValidUuid(options.cityId)) {
    query = query.eq("city_id", options.cityId.trim());
  }
  if (typeof options?.isVerified === "boolean") {
    query = query.eq("is_verified", options.isVerified);
  }
  if (matchedOwnerIds) {
    query = query.in("owner_id", matchedOwnerIds);
  }
  if (typeof options?.isArchived === "boolean") {
    query = options.isArchived
      ? query.not("archived_at", "is", null)
      : query.is("archived_at", null);
  }
  if (options?.visibility === "public") {
    query = query
      .eq("status", "approved")
      .eq("is_available", true)
      .is("archived_at", null);
  } else if (options?.visibility === "private") {
    query = query.or(
      "status.neq.approved,is_available.eq.false,archived_at.not.is.null"
    );
  }
  const startDate = adminDateBoundary(options?.fromDate);
  const endDate = adminDateBoundary(options?.toDate, true);
  if (startDate) query = query.gte("updated_at", startDate);
  if (endDate) query = query.lte("updated_at", endDate);
  if (search) {
    query = query.or(
      `title.ilike.%${search}%,locality.ilike.%${search}%,address_line.ilike.%${search}%,slug.ilike.%${search}%`
    );
  }

  const { data: rows, count, error } = await query;
  const totalCount = count ?? 0;

  if (error) {
    return {
      items: [],
      totalCount: 0,
      page,
      pageSize,
      totalPages: 0,
      hasError: true,
    };
  }
  if (!rows || rows.length === 0) {
    return {
      items: [],
      totalCount,
      page,
      pageSize,
      totalPages: totalCount > 0 ? Math.ceil(totalCount / pageSize) : 0,
      hasError: false,
    };
  }

  const propIds = rows.map((p) => p.id);
  const ownerIds = Array.from(new Set(rows.map((p) => p.owner_id)));

  const [citiesRes, ownersRes, roomsRes, imagesRes, vrRes] = await Promise.all([
    supabase.from("cities").select("id, name"),
    supabase
      .from("public_profiles")
      .select("id, display_name, host_display_name, is_verified_owner")
      .in("id", ownerIds),
    supabase
      .from("room_options")
      .select("property_id, total_beds, available_beds, is_available")
      .in("property_id", propIds)
      .is("archived_at", null),
    supabase
      .from("property_images")
      .select("property_id")
      .in("property_id", propIds),
    supabase
      .from("verification_records")
      .select("id, property_id, decision, created_at")
      .in("property_id", propIds)
      .order("created_at", { ascending: false }),
  ]);

  if ([citiesRes, ownersRes, roomsRes, imagesRes, vrRes].some(result => result.error)) {
    throw new Error("Could not load listing details for this page.");
  }
  const cityById = new Map((citiesRes.data ?? []).map((c) => [c.id, c.name]));
  const ownerById = new Map((ownersRes.data ?? []).map((o) => [o.id, o]));
  const roomCountByProp = new Map<string, number>();
  const totalBedsByProp = new Map<string, number>();
  const availableBedsByProp = new Map<string, number>();
  for (const r of roomsRes.data ?? []) {
    roomCountByProp.set(
      r.property_id,
      (roomCountByProp.get(r.property_id) ?? 0) + 1
    );
    totalBedsByProp.set(
      r.property_id,
      (totalBedsByProp.get(r.property_id) ?? 0) + (r.total_beds ?? 0)
    );
    if (r.is_available) {
      availableBedsByProp.set(
        r.property_id,
        (availableBedsByProp.get(r.property_id) ?? 0) + (r.available_beds ?? 0)
      );
    }
  }
  const imgCountByProp = new Map<string, number>();
  for (const i of imagesRes.data ?? []) {
    imgCountByProp.set(
      i.property_id,
      (imgCountByProp.get(i.property_id) ?? 0) + 1
    );
  }
  const latestVrByProp = new Map<
    string,
    { id: string; decision: VerificationDecision }
  >();
  for (const vr of vrRes.data ?? []) {
    if (!latestVrByProp.has(vr.property_id)) {
      latestVrByProp.set(vr.property_id, {
        id: vr.id,
        decision: vr.decision as VerificationDecision,
      });
    }
  }

  const items: AdminPropertyDirectoryItem[] = rows.map((prop) => {
    const owner = ownerById.get(prop.owner_id);
    const latestVr = latestVrByProp.get(prop.id);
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
      totalBeds: totalBedsByProp.get(prop.id) ?? 0,
      availableBeds: availableBedsByProp.get(prop.id) ?? 0,
      imageCount: imgCountByProp.get(prop.id) ?? 0,
      latestVerificationId: latestVr?.id ?? null,
      latestVerificationDecision: latestVr?.decision ?? null,
    };
  });

  return {
    items,
    totalCount,
    page,
    pageSize,
    totalPages: Math.ceil(totalCount / pageSize),
    hasError: false,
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
  isVerifiedOwner?: boolean | null;
  deleted?: boolean | null;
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
    .order("id", { ascending: true })
    .range(from, to);

  if (options?.role && options.role !== "all" && isUserAccountRole(options.role)) {
    query = query.eq("role", options.role);
  }
  if (typeof options?.isActive === "boolean") {
    query = query.eq("is_active", options.isActive);
  }
  if (typeof options?.isVerifiedOwner === "boolean") {
    query = query.eq("role", "owner").eq("is_verified_owner", options.isVerifiedOwner);
  }
  if (typeof options?.deleted === "boolean") {
    query = options.deleted
      ? query.not("deleted_at", "is", null)
      : query.is("deleted_at", null);
  }
  if (search) {
    query = query.or(
      `full_name.ilike.%${search}%,email.ilike.%${search}%,organization_name.ilike.%${search}%`
    );
  }

  const { data: rows, count, error } = await query;
  const totalCount = count ?? 0;

  if (error) {
    return {
      items: [],
      totalCount: 0,
      page,
      pageSize,
      totalPages: 0,
      hasError: true,
    };
  }
  if (!rows || rows.length === 0) {
    return {
      items: [],
      totalCount,
      page,
      pageSize,
      totalPages: totalCount > 0 ? Math.ceil(totalCount / pageSize) : 0,
      hasError: false,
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
    hasError: false,
  };
}

/**
 * Loads full user profile and platform activity summary for Admin User Management.
 * Uses authenticated Admin RLS client only; never touches auth.users secrets.
 */
export async function getAdminUserDetail(
  userId: string
): Promise<AdminUserDetail | null> {
  const { supabase } = await requireAdminContext();
  if (!isValidUuid(userId)) {
    return null;
  }

  const { data: row, error } = await supabase
    .from("profiles")
    .select(
      "id, full_name, email, phone, role, user_type, organization_name, city_id, college_id, is_verified_owner, is_active, deleted_at, created_at, updated_at"
    )
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    throw new Error("Failed to load administrator account details.");
  }
  if (!row) {
    return null;
  }

  const [
    pubRes,
    cityRes,
    collegeRes,
    ownedPropsRes,
    inquiriesSentRes,
    inquiriesReceivedRes,
    citiesListRes,
  ] = await Promise.all([
    supabase
      .from("public_profiles")
      .select("id, display_name, host_display_name")
      .eq("id", userId)
      .maybeSingle(),
    row.city_id
      ? supabase
          .from("cities")
          .select("id, name")
          .eq("id", row.city_id)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    row.college_id
      ? supabase
          .from("colleges")
          .select("id, name")
          .eq("id", row.college_id)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    supabase
      .from("properties")
      .select(
        "id, title, locality, city_id, property_type, status, is_verified, is_available, archived_at, updated_at"
      )
      .eq("owner_id", userId)
      .order("updated_at", { ascending: false })
      .limit(20),
    supabase
      .from("inquiries")
      .select("id", { count: "exact", head: true })
      .eq("seeker_id", userId),
    supabase
      .from("inquiries")
      .select("id", { count: "exact", head: true })
      .eq("owner_id", userId),
    supabase.from("cities").select("id, name"),
  ]);

  const ownedRows = ownedPropsRes.data ?? [];
  const ownedPropIds = ownedRows.map((p) => p.id);

  let openReportsAgainstOwnedCount = 0;
  if (ownedPropIds.length > 0) {
    const { count } = await supabase
      .from("reports")
      .select("id", { count: "exact", head: true })
      .in("property_id", ownedPropIds)
      .in("status", ["open", "under_review"]);
    openReportsAgainstOwnedCount = count ?? 0;
  }

  const cityById = new Map((citiesListRes.data ?? []).map((c) => [c.id, c.name]));

  return {
    user: {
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
      displayName: pubRes.data?.display_name ?? row.full_name,
      hostDisplayName: pubRes.data?.host_display_name ?? null,
    },
    cityName: cityRes.data?.name ?? null,
    collegeName: collegeRes.data?.name ?? null,
    stats: {
      propertyCount: ownedRows.length,
      approvedPropertyCount: ownedRows.filter(
        (p) => p.status === "approved" && !p.archived_at
      ).length,
      inquiriesSentCount: inquiriesSentRes.count ?? 0,
      inquiriesReceivedCount: inquiriesReceivedRes.count ?? 0,
      openReportsAgainstOwnedCount,
    },
    ownedProperties: ownedRows.map((p) => ({
      id: p.id,
      title: p.title,
      locality: p.locality,
      cityName: cityById.get(p.city_id) ?? "Gujarat",
      propertyType: p.property_type,
      status: p.status as PropertyLifecycleStatus,
      isVerified: Boolean(p.is_verified),
      isAvailable: Boolean(p.is_available),
      archivedAt: p.archived_at,
      updatedAt: p.updated_at,
    })),
  };
}

/**
 * Paginated moderation reports loader governed by reports_auth_select (is_admin()).
 */
export async function getAdminReports(options?: {
  page?: number;
  pageSize?: number;
  status?: ReportStatus | "all";
  search?: string;
  fromDate?: string;
  toDate?: string;
  sort?: "oldest" | "updated";
}): Promise<PaginatedAdminResult<AdminReportItem>> {
  const { supabase } = await requireAdminContext();
  const { page, pageSize, from, to } = normalizePagination(options);
  const search = sanitizeAdminSearchTerm(options?.search);

  let query = supabase
    .from("reports")
    .select(
      "id, property_id, reporter_id, reason, details, status, reviewed_by, resolution_notes, created_at, updated_at",
      { count: "exact" }
    )
    .order(
      options?.sort === "updated" ? "updated_at" : "created_at",
      { ascending: options?.sort === "oldest" }
    )
    .order("id", { ascending: true })
    .range(from, to);

  if (options?.status && options.status !== "all" && isReportStatus(options.status)) {
    query = query.eq("status", options.status);
  }
  const startDate = adminDateBoundary(options?.fromDate);
  const endDate = adminDateBoundary(options?.toDate, true);
  if (startDate) query = query.gte("created_at", startDate);
  if (endDate) query = query.lte("created_at", endDate);

  if (search) {
    const normalizedSearch = search.toLowerCase();
    const underscoreSearch = normalizedSearch.replaceAll(" ", "_");
    const matchingReasons = REPORT_REASONS.filter(
      (r) =>
        r.includes(underscoreSearch) ||
        r.replaceAll("_", " ").includes(normalizedSearch)
    );

    const { data: matchingProps, error: propSearchError } = await supabase
      .from("properties")
      .select("id")
      .or(`title.ilike.%${search}%,locality.ilike.%${search}%`)
      .limit(200);

    if (propSearchError) {
      throw new Error("Failed to search property metadata for reports.");
    }

    const matchingPropIds = (matchingProps ?? []).map((p) => p.id);
    const orClauses: string[] = [`details.ilike.%${search}%`];
    for (const matchedReason of matchingReasons) {
      orClauses.push(`reason.eq.${matchedReason}`);
    }
    if (matchingPropIds.length > 0) {
      orClauses.push(`property_id.in.(${matchingPropIds.join(",")})`);
    }
    query = query.or(orClauses.join(","));
  }

  const { data: rows, count, error } = await query;
  if (error) {
    throw new Error("Failed to load moderation reports.");
  }

  const totalCount = count ?? 0;

  if (!rows || rows.length === 0) {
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
 * Loads full report details and limited non-sensitive property/reporter context
 * via authenticated Admin RLS. Excludes private verification evidence and contact secrets.
 */
export async function getAdminReportDetail(
  reportId: string
): Promise<AdminReportDetail | null> {
  const { supabase } = await requireAdminContext();
  if (!isValidUuid(reportId)) {
    return null;
  }

  const { data: row, error } = await supabase
    .from("reports")
    .select(
      "id, property_id, reporter_id, reason, details, status, reviewed_by, resolution_notes, created_at, updated_at"
    )
    .eq("id", reportId)
    .maybeSingle();

  if (error) {
    throw new Error("Failed to load report details.");
  }
  if (!row) {
    return null;
  }

  const [propRes, reportCountRes] = await Promise.all([
    supabase
      .from("properties")
      .select(
        "id, owner_id, city_id, title, slug, locality, property_type, gender_policy, status, is_verified, is_available, archived_at"
      )
      .eq("id", row.property_id)
      .maybeSingle(),
    supabase
      .from("reports")
      .select("id", { count: "exact", head: true })
      .eq("property_id", row.property_id),
  ]);

  const prop = propRes.data;
  const profileIds = Array.from(
    new Set(
      [row.reporter_id, row.reviewed_by, prop?.owner_id].filter(
        (id): id is string => Boolean(id)
      )
    )
  );
  const roleLookupIds = Array.from(
    new Set(
      [row.reporter_id, row.reviewed_by].filter((id): id is string =>
        Boolean(id)
      )
    )
  );

  const [pubProfilesRes, roleProfilesRes, cityRes] = await Promise.all([
    profileIds.length > 0
      ? supabase
          .from("public_profiles")
          .select("id, display_name, host_display_name")
          .in("id", profileIds)
      : Promise.resolve({
          data: [] as {
            id: string;
            display_name: string;
            host_display_name: string | null;
          }[],
          error: null,
        }),
    roleLookupIds.length > 0
      ? supabase
          .from("profiles")
          .select("id, role, is_active")
          .in("id", roleLookupIds)
      : Promise.resolve({
          data: [] as { id: string; role: string; is_active: boolean }[],
          error: null,
        }),
    prop?.city_id
      ? supabase
          .from("cities")
          .select("id, name")
          .eq("id", prop.city_id)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  const pubById = new Map((pubProfilesRes.data ?? []).map((p) => [p.id, p]));
  const roleById = new Map((roleProfilesRes.data ?? []).map((p) => [p.id, p]));

  const reporterPub = row.reporter_id ? pubById.get(row.reporter_id) : null;
  const reporterMeta = row.reporter_id ? roleById.get(row.reporter_id) : null;
  const reviewerPub = row.reviewed_by ? pubById.get(row.reviewed_by) : null;
  const reviewerMeta = row.reviewed_by ? roleById.get(row.reviewed_by) : null;
  const ownerPub = prop?.owner_id ? pubById.get(prop.owner_id) : null;

  return {
    id: row.id,
    propertyId: row.property_id,
    propertyTitle: prop?.title ?? null,
    propertyLocality: prop?.locality ?? null,
    propertyStatus: prop ? (prop.status as PropertyLifecycleStatus) : null,
    reporterId: row.reporter_id,
    reporterDisplayName: reporterPub?.display_name ?? null,
    reporterRole: reporterMeta ? (reporterMeta.role as UserAccountRole) : null,
    reporterIsActive: reporterMeta ? Boolean(reporterMeta.is_active) : null,
    reason: row.reason as ReportReason,
    details: row.details,
    status: row.status as ReportStatus,
    reviewedBy: row.reviewed_by,
    reviewerDisplayName: reviewerPub?.display_name ?? null,
    reviewerRole: reviewerMeta ? (reviewerMeta.role as UserAccountRole) : null,
    resolutionNotes: row.resolution_notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    property: prop
      ? {
          id: prop.id,
          title: prop.title,
          slug: prop.slug,
          locality: prop.locality,
          cityName: cityRes.data?.name ?? "Gujarat",
          propertyType: prop.property_type,
          genderPolicy: prop.gender_policy,
          status: prop.status as PropertyLifecycleStatus,
          isVerified: Boolean(prop.is_verified),
          isAvailable: Boolean(prop.is_available),
          archivedAt: prop.archived_at,
          ownerId: prop.owner_id,
          ownerDisplayName:
            ownerPub?.host_display_name ?? ownerPub?.display_name ?? null,
        }
      : null,
    propertyReportCount: reportCountRes.count ?? 0,
  };
}

/**
 * Loads full cities, colleges, and amenities (active and inactive) for Admin management
 * using the authenticated SSR client without public catalog caching.
 */
export async function getAdminCatalogs(): Promise<AdminCatalogData> {
  const { supabase } = await requireAdminContext();

  const [
    citiesRes,
    collegesRes,
    amenitiesRes,
    propertiesUsageRes,
    amenitiesUsageRes,
  ] = await Promise.all([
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
    supabase
      .from("properties")
      .select("city_id, nearby_college_id", { count: "exact" }),
    supabase
      .from("property_amenities")
      .select("amenity_id", { count: "exact" }),
  ]);

  if (citiesRes.error || collegesRes.error || amenitiesRes.error) throw new Error("Catalog data unavailable.");
  const propertyRows = (propertiesUsageRes.data ?? []) as Array<{
    city_id: string;
    nearby_college_id: string | null;
  }>;
  const propertyAmenityRows = (amenitiesUsageRes.data ?? []) as Array<{
    amenity_id: string;
  }>;
  const propertyCountByCity = new Map<string, number>();
  const propertyCountByCollege = new Map<string, number>();
  const propertyCountByAmenity = new Map<string, number>();
  for (const row of propertyRows) {
    propertyCountByCity.set(
      row.city_id,
      (propertyCountByCity.get(row.city_id) ?? 0) + 1
    );
    if (row.nearby_college_id) {
      propertyCountByCollege.set(
        row.nearby_college_id,
        (propertyCountByCollege.get(row.nearby_college_id) ?? 0) + 1
      );
    }
  }
  for (const row of propertyAmenityRows) {
    propertyCountByAmenity.set(
      row.amenity_id,
      (propertyCountByAmenity.get(row.amenity_id) ?? 0) + 1
    );
  }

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
      propertyCount: propertyCountByCity.get(c.id) ?? 0,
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
      propertyCount: propertyCountByCollege.get(col.id) ?? 0,
    })),
    amenities: (amenitiesRes.data ?? []).map((a) => ({
      id: a.id,
      name: a.name,
      slug: a.slug,
      category: a.category as AdminAmenityCategory,
      iconName: a.icon_name,
      isActive: Boolean(a.is_active),
      createdAt: a.created_at,
      propertyCount: propertyCountByAmenity.get(a.id) ?? 0,
    })),
    hasError: Boolean(
      citiesRes.error ||
      collegesRes.error ||
      amenitiesRes.error ||
      propertiesUsageRes.count !== propertyRows.length ||
      amenitiesUsageRes.count !== propertyAmenityRows.length ||
      propertiesUsageRes.error ||
      amenitiesUsageRes.error
    ),
  };
}

export async function getAdminCityOptions() {
  const { supabase } = await requireAdminContext();
  const result = await supabase.from("cities").select("id, name, is_active").order("name");
  if (result.error) throw new Error("City filters unavailable.");
  return { cities: result.data.map(city => ({ id: city.id, name: city.name, isActive: city.is_active })) };
}

export async function getAdminInsights() {
  const { supabase } = await requireAdminContext();
  const [properties, cities, reviews] = await Promise.all([
    supabase.from("properties").select("city_id, property_type", { count: "exact" })
      .is("archived_at", null).order("id").limit(1000),
    supabase.from("cities").select("id, name"),
    supabase.from("verification_records").select("id, property_id, decision, reviewed_at, properties(title)")
      .not("reviewed_at", "is", null).order("reviewed_at", { ascending: false })
      .order("id").limit(5),
  ]);
  const names = new Map((cities.data ?? []).map(city => [city.id, city.name]));
  const byCity = new Map<string, number>();
  const byType = new Map<string, number>();
  const complete = !properties.error && properties.count === properties.data?.length;
  if (complete) {
    for (const listing of properties.data ?? []) {
      const city = names.get(listing.city_id) ?? "Unknown city";
      byCity.set(city, (byCity.get(city) ?? 0) + 1);
      byType.set(listing.property_type, (byType.get(listing.property_type) ?? 0) + 1);
    }
  }
  const leaders = (counts: Map<string, number>) =>
    Array.from(counts).sort((a, b) => b[1] - a[1]).slice(0, 5);
  return {
    cities: complete && !cities.error ? leaders(byCity) : null,
    types: complete ? leaders(byType) : null,
    reviews: reviews.error ? null : reviews.data.map(({ properties, ...record }) => ({
      ...record,
      propertyTitle: (Array.isArray(properties) ? properties[0] : properties)?.title ?? null,
    })),
  };
}
