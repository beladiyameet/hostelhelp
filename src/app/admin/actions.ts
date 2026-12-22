"use server";
import { observeSync, record } from "@/lib/security/record";
import { operationId } from "@/lib/security/events";

import { revalidatePath, revalidateTag } from "next/cache";
import { requireRole } from "@/lib/auth/session";
import {
  AUTH_PERMANENT_BAN_DURATION,
  type AdminActionResult,
  type AdminVerificationDecision,
  type PropertyLifecycleStatus,
  type ReportModerationTargetStatus,
} from "@/lib/admin/constants";
import {
  isValidUuid,
  mapAdminDbError,
  validateAmenityMutationInput,
  validateCityMutationInput,
  validateCollegeMutationInput,
  validateReviewVerificationInput,
  type AmenityMutationInput,
  type CityMutationInput,
  type CollegeMutationInput,
  type ReviewVerificationInput,
} from "@/lib/admin/validation";
import {
  executePropertyLifecycleModeration,
  type AdminPropertyModerationOperation,
  type ModeratePropertyLifecycleResult,
  type PropertyModerationDbClientLike,
} from "@/lib/admin/property-moderation-service";
import {
  sendPropertyLifecycleStatusEmail,
  sendPropertyVerificationOutcomeEmail,
} from "@/lib/email/events";
import {
  executeAdminReportModeration,
  type AdminReportsDbClientLike,
} from "@/lib/admin/report-moderation-service";
import {
  safeNotifyListingSuspended,
  safeNotifyListingVerification,
  safeNotifyOwnerVerificationGranted,
  safeNotifyReportModeration,
} from "@/lib/notifications/emit";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export interface ReviewPropertyVerificationResult {
  verificationId: string;
  propertyId: string;
  decision: AdminVerificationDecision;
  propertyStatus: PropertyLifecycleStatus;
  isVerified: boolean;
  publishedAt: string | null;
  reviewedBy: string;
  reviewedAt: string;
}

export interface AccountStatusUpdateResult {
  userId: string;
  role: string;
  isActive: boolean;
  authBanSynced: boolean;
  updatedAt: string;
}

export interface VerifiedOwnerUpdateResult {
  userId: string;
  isVerifiedOwner: boolean;
  updatedAt: string;
}

export interface UpdateReportStatusResult {
  reportId: string;
  status: ReportModerationTargetStatus;
  reviewedBy: string;
  updatedAt: string;
}

export interface CatalogMutationResult {
  id: string;
  created: boolean;
}

export type {
  AdminPropertyModerationOperation,
  ModeratePropertyLifecycleResult,
};

function revalidateVerificationPaths(propertyId: string) {
  revalidatePath("/admin");
  revalidatePath("/admin/verifications");
  revalidatePath(`/admin/verifications/${propertyId}`);
  revalidatePath("/admin/properties");
  revalidatePath(`/admin/properties/${propertyId}`);
  revalidatePath("/owner");
  revalidatePath("/owner/notifications");
  revalidatePath(`/owner/properties/${propertyId}`);
  revalidatePath(`/properties/${propertyId}`);
  revalidatePath("/search");
}

function revalidateUserPaths(targetUserId: string) {
  revalidatePath("/admin");
  revalidatePath("/admin/users");
  revalidatePath(`/admin/users/${targetUserId}`);
}

function revalidateCatalogPaths() {
  revalidateTag("public-catalogs", "max");
  revalidatePath("/admin/catalogs");
  revalidatePath("/search");
  revalidatePath("/");
  revalidatePath("/owner/properties");
}

/**
 * Atomically reviews a property verification submission and updates the parent property
 * via the SECURITY INVOKER RPC public.review_property_verification(...).
 */
export async function reviewPropertyVerificationAction(
  input: ReviewVerificationInput & { expectedDecision: string }
): Promise<AdminActionResult<ReviewPropertyVerificationResult>> {
  await requireRole(["admin"], "/admin");

  const validation = validateReviewVerificationInput(input);
  if (!validation.valid) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: validation.message,
        fieldErrors: validation.fieldErrors,
      },
    };
  }

  const { verificationId, propertyId, decision, reviewNotes, checklist } =
    validation.data;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("review_property_verification", {
    p_verification_id: verificationId,
    p_property_id: propertyId,
    p_decision: decision,
    p_review_notes: reviewNotes,
    p_checklist: checklist,
    p_expected_decision: input.expectedDecision,
  });

  if (error) {
    return {
      ok: false,
      error: mapAdminDbError(error),
    };
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row || !row.verification_id) {
    return {
      ok: false,
      error: {
        code: "SERVER_ERROR",
        message: "Verification review could not be confirmed.",
      },
    };
  }

  await safeNotifyListingVerification({
    propertyId,
    decision,
  });

  await sendPropertyVerificationOutcomeEmail({
    verificationId: row.verification_id,
    propertyId: row.property_id,
    decision: row.decision as AdminVerificationDecision,
    reviewNotes,
  });

  revalidateVerificationPaths(propertyId);

  return {
    ok: true,
    data: {
      verificationId: row.verification_id,
      propertyId: row.property_id,
      decision: row.decision as AdminVerificationDecision,
      propertyStatus: row.property_status as PropertyLifecycleStatus,
      isVerified: Boolean(row.is_verified),
      publishedAt: row.published_at ?? null,
      reviewedBy: row.reviewed_by,
      reviewedAt: row.reviewed_at,
    },
  };
}

/**
 * Suspends a target user account in PostgreSQL first, then bans the Supabase Auth user.
 * Never reverts the DB suspension if the Auth ban fails; returns PARTIAL_FAILURE instead.
 */
export async function suspendUserAccountAction(input: {
  reason: string;
  confirmed: boolean;
  targetUserId: string;
}): Promise<AdminActionResult<AccountStatusUpdateResult>> {
  const admin = await requireRole(["admin"], "/admin");

  const targetUserId =
    typeof input?.targetUserId === "string" ? input.targetUserId.trim() : "";
  if (!isValidUuid(targetUserId)) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: "A valid target user ID is required.",
        fieldErrors: { targetUserId: "A valid user ID is required." },
      },
    };
  }

  const reason = typeof input?.reason === "string" ? input.reason.trim() : "";
  if (input.confirmed !== true || reason.length < 5 || reason.length > 500) {
    return { ok: false, error: { code: "INVALID_INPUT", message: "Confirm suspension and enter a reason (5–500 characters)." } };
  }

  if (targetUserId === admin.id) {
    return {
      ok: false,
      error: {
        code: "SELF_MODIFICATION_FORBIDDEN",
        message: "You cannot suspend your own administrator account.",
      },
    };
  }

  const supabase = await createClient();
  const recent = await supabase.rpc("account_security_recent");
  if (recent.data !== true) {
    return { ok: false, error: { code: "INVALID_INPUT", message: "Sign in again before changing account access." } };
  }
  const correlation = operationId();
  const { data, error: dbError } = await supabase.rpc(
    "admin_set_account_active",
    {
      p_target_user_id: targetUserId,
      p_is_active: false,
      p_reason: reason,
      p_confirmed: true,
    }
  );

  if (dbError) {
    if (/^(22|23|40|42|P0)[A-Z0-9]{3}$/.test(dbError.code)) {
      await record("admin.operation_failed", admin.id, { operation: "suspend" }, targetUserId, "FAILURE", correlation);
    }
    return {
      ok: false,
      error: mapAdminDbError(dbError),
    };
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row || !row.user_id) {
    return {
      ok: false,
      error: {
        code: "SERVER_ERROR",
        message: "Profile suspension could not be confirmed.",
      },
    };
  }

  try {
    const adminAuthClient = createAdminClient();
    const { error: banError } =
      await observeSync(admin.id, targetUserId, "ban", () => adminAuthClient.auth.admin.updateUserById(targetUserId, {
        ban_duration: AUTH_PERMANENT_BAN_DURATION,
      }), correlation);

    if (banError) {
      revalidateUserPaths(targetUserId);
      return {
        ok: false,
        error: {
          code: "PARTIAL_FAILURE",
          message:
            "Account was suspended in HostelHelp, but banning the Auth session failed. Please retry or revoke sessions manually.",
          partialData: {
            userId: targetUserId,
            dbSuspended: true,
            authBanned: false,
          },
        },
      };
    }
  } catch {
    revalidateUserPaths(targetUserId);
    return {
      ok: false,
      error: {
        code: "PARTIAL_FAILURE",
        message:
          "Account was suspended in HostelHelp, but the Auth ban request failed unexpectedly.",
        partialData: {
          userId: targetUserId,
          dbSuspended: true,
          authBanned: false,
        },
      },
    };
  }

  revalidateUserPaths(targetUserId);
  revalidatePath("/owner");
  revalidatePath("/owner/notifications");
  revalidatePath("/admin/properties");
  revalidatePath("/search");

  return {
    ok: true,
    data: {
      userId: row.user_id,
      role: row.role,
      isActive: Boolean(row.is_active),
      authBanSynced: true,
      updatedAt: row.updated_at,
    },
  };
}

/**
 * Restore Auth first. Database access remains gated through profile activation.
 */
export async function reactivateUserAccountAction(input: {
  targetUserId: string;
}): Promise<AdminActionResult<AccountStatusUpdateResult>> {
  const admin = await requireRole(["admin"], "/admin");

  const targetUserId =
    typeof input?.targetUserId === "string" ? input.targetUserId.trim() : "";
  if (!isValidUuid(targetUserId)) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: "A valid target user ID is required.",
        fieldErrors: { targetUserId: "A valid user ID is required." },
      },
    };
  }

  if (targetUserId === admin.id) {
    return {
      ok: false,
      error: {
        code: "SELF_MODIFICATION_FORBIDDEN",
        message: "You cannot alter your own administrator account status.",
      },
    };
  }

  const supabase = await createClient();
  const recent = await supabase.rpc("account_security_recent");
  if (recent.data !== true) {
    return { ok: false, error: { code: "INVALID_INPUT", message: "Sign in again before changing account access." } };
  }
  // Validate the target before using privileged Auth. Keep RLS closed until unban succeeds.
  const { data: target, error: lookupError } = await supabase.from("profiles")
    .select("id, is_active, deleted_at").eq("id", targetUserId).maybeSingle();
  if (lookupError || !target || target.is_active || target.deleted_at) {
    return { ok: false, error: { code: "INVALID_INPUT", message: "Refresh and select a suspended account." } };
  }
  const correlation = operationId();
  try {
    const client = createAdminClient();
    const { error } = await observeSync(admin.id, targetUserId, "unban",
      () => client.auth.admin.updateUserById(targetUserId, { ban_duration: "none" }), correlation);
    if (error) throw new Error("Auth unavailable");
  } catch {
    return { ok: false, error: { code: "PARTIAL_FAILURE",
      message: "Auth could not be restored. The account remains suspended. Retry reactivation." } };
  }

  const { data, error: dbError } = await supabase.rpc(
    "admin_set_account_active",
    {
      p_target_user_id: targetUserId,
      p_is_active: true,
    }
  );

  if (dbError) {
    if (/^(22|23|40|42|P0)[A-Z0-9]{3}$/.test(dbError.code)) {
      await record("admin.operation_failed", admin.id, { operation: "reinstate" }, targetUserId, "FAILURE", correlation);
    }
    return {
      ok: false,
      error: { code: "PARTIAL_FAILURE", message: "Auth was unblocked but profile activation could not be confirmed. Refresh and retry if still suspended." },
    };
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row || !row.user_id) {
    return {
      ok: false,
      error: {
        code: "SERVER_ERROR",
        message: "Profile reactivation could not be confirmed.",
      },
    };
  }


  revalidateUserPaths(targetUserId);
  revalidatePath("/owner");
  revalidatePath("/owner/notifications");
  revalidatePath("/admin/properties");
  revalidatePath("/search");

  return {
    ok: true,
    data: {
      userId: row.user_id,
      role: row.role,
      isActive: Boolean(row.is_active),
      authBanSynced: true,
      updatedAt: row.updated_at,
    },
  };
}

/**
 * Updates `profiles.is_verified_owner` (automatically synced to `public_profiles`) for an Owner account.
 */
export async function updateVerifiedOwnerStatusAction(input: {
  targetUserId: string;
  isVerifiedOwner: boolean;
}): Promise<AdminActionResult<VerifiedOwnerUpdateResult>> {
  await requireRole(["admin"], "/admin");

  const targetUserId =
    typeof input?.targetUserId === "string" ? input.targetUserId.trim() : "";
  if (!isValidUuid(targetUserId) || typeof input?.isVerifiedOwner !== "boolean") {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: "A valid owner ID and verified status flag are required.",
      },
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_set_verified_owner", {
    p_target_user_id: targetUserId,
    p_is_verified_owner: input.isVerifiedOwner,
  });

  if (error) {
    return {
      ok: false,
      error: mapAdminDbError(error),
    };
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row || !row.user_id) {
    return {
      ok: false,
      error: {
        code: "SERVER_ERROR",
        message: "Verified-owner update could not be confirmed.",
      },
    };
  }

  if (row.is_verified_owner) {
    await safeNotifyOwnerVerificationGranted({ ownerId: targetUserId, isVerifiedOwner: true });
  }

  revalidateUserPaths(targetUserId);
  revalidatePath("/owner");
  revalidatePath("/owner/notifications");
  revalidatePath("/admin/properties");
  revalidatePath("/search");

  return {
    ok: true,
    data: {
      userId: row.user_id,
      isVerifiedOwner: Boolean(row.is_verified_owner),
      updatedAt: row.updated_at,
    },
  };
}

/**
 * Performs lifecycle moderation operations from Admin Property Management:
 * suspend listing, pause/resume availability, or archive/restore listing.
 * Verification approvals/rejections remain strictly scoped to /admin/verifications.
 */
export async function moderatePropertyLifecycleAction(input: {
  propertyId: string;
  operation: AdminPropertyModerationOperation;
  reason?: string | null;
}): Promise<AdminActionResult<ModeratePropertyLifecycleResult>> {
  const admin = await requireRole(["admin"], "/admin");
  const supabase = await createClient();

  const result = await executePropertyLifecycleModeration({
    input,
    admin: {
      id: admin.id,
      role: admin.role,
      isActive: admin.isActive,
    },
    supabase: supabase as unknown as PropertyModerationDbClientLike,
  });

  if (!result.ok) {
    return result;
  }

  if (result.data.operation === "suspend") {
    await safeNotifyListingSuspended({
      propertyId: result.data.propertyId,
      operation: result.data.operation,
    });
  }

  await sendPropertyLifecycleStatusEmail({
    propertyId: result.data.propertyId,
    operation: result.data.operation,
    reason: input.reason ?? null,
    updatedAt: result.data.updatedAt,
  });

  revalidateVerificationPaths(result.data.propertyId);
  return result;
}

/**
 * Moderates an existing property report under reports_auth_update RLS and guard_reports_before_write().
 */
export async function updateReportStatusAction(input: {
  expectedStatus: string;
  reportId: string;
  status: string;
  resolutionNotes?: string | null;
}): Promise<AdminActionResult<UpdateReportStatusResult>> {
  const admin = await requireRole(["admin"], "/admin");
  const supabase = await createClient();

  const result = await executeAdminReportModeration({
    input,
    admin: {
      id: admin.id,
      role: admin.role,
      isActive: admin.isActive,
    },
    supabase: supabase as unknown as AdminReportsDbClientLike,
  });

  if (!result.ok) {
    return result;
  }

  await safeNotifyReportModeration({
    reportId: result.data.reportId,
    status: result.data.status,
  });

  revalidatePath("/admin");
  revalidatePath("/admin/reports");
  revalidatePath(`/admin/reports/${result.data.reportId}`);
  revalidatePath(`/admin/properties/${result.data.propertyId}`);
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/notifications");

  return {
    ok: true,
    data: {
      reportId: result.data.reportId,
      status: result.data.status,
      reviewedBy: result.data.reviewedBy,
      updatedAt: result.data.updatedAt,
    },
  };
}

/**
 * Creates or updates a city via authenticated Admin SSR RLS and invalidates public-catalogs cache.
 */
export async function upsertCityAction(
  input: CityMutationInput
): Promise<AdminActionResult<CatalogMutationResult>> {
  await requireRole(["admin"], "/admin");

  const validation = validateCityMutationInput(input);
  if (!validation.valid) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: validation.message,
        fieldErrors: validation.fieldErrors,
      },
    };
  }

  const v = validation.data;
  const supabase = await createClient();

  const payload = {
    name: v.name,
    slug: v.slug,
    state: v.state,
    tagline: v.tagline,
    is_launch_city: v.isLaunchCity,
    is_active: v.isActive,
    display_order: v.displayOrder,
  };

  if (v.id) {
    const { data, error } = await supabase
      .from("cities")
      .update(payload)
      .eq("id", v.id)
      .select("id")
      .single();

    if (error) {
      return { ok: false, error: mapAdminDbError(error) };
    }
    revalidateCatalogPaths();
    return { ok: true, data: { id: data.id, created: false } };
  }

  const { data, error } = await supabase
    .from("cities")
    .insert(payload)
    .select("id")
    .single();

  if (error) {
    return { ok: false, error: mapAdminDbError(error) };
  }

  revalidateCatalogPaths();
  return { ok: true, data: { id: data.id, created: true } };
}

/**
 * Creates or updates a college via authenticated Admin SSR RLS and invalidates public-catalogs cache.
 */
export async function upsertCollegeAction(
  input: CollegeMutationInput
): Promise<AdminActionResult<CatalogMutationResult>> {
  await requireRole(["admin"], "/admin");

  const validation = validateCollegeMutationInput(input);
  if (!validation.valid) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: validation.message,
        fieldErrors: validation.fieldErrors,
      },
    };
  }

  const v = validation.data;
  const supabase = await createClient();

  const payload = {
    city_id: v.cityId,
    name: v.name,
    short_name: v.shortName,
    slug: v.slug,
    locality: v.locality,
    latitude: v.latitude,
    longitude: v.longitude,
    is_active: v.isActive,
  };

  async function verifyCollegeLocation(id:string) {
    if(input.verifyLocation!==true||v.latitude===null||v.longitude===null)return true;
    const {data,error}=await supabase.from("colleges").update({location_verified:true})
      .eq("id",id).eq("latitude",v.latitude).eq("longitude",v.longitude).select("id").maybeSingle();
    return !error&&Boolean(data);
  }
  if (v.id) {
    const { data, error } = await supabase
      .from("colleges")
      .update(payload)
      .eq("id", v.id)
      .select("id")
      .single();

    if (error) {
      return { ok: false, error: mapAdminDbError(error) };
    }
    revalidateCatalogPaths();
    if(!await verifyCollegeLocation(data.id))return {ok:false,error:{code:"INVALID_INPUT",message:"College saved. Coordinates could not be verified. Reload and try again."}};
    return { ok: true, data: { id: data.id, created: false } };
  }

  const { data, error } = await supabase
    .from("colleges")
    .insert(payload)
    .select("id")
    .single();

  if (error) {
    return { ok: false, error: mapAdminDbError(error) };
  }

  revalidateCatalogPaths();
  if(!await verifyCollegeLocation(data.id))return {ok:false,error:{code:"INVALID_INPUT",message:"College created. Reopen it to verify its coordinates."}};
  return { ok: true, data: { id: data.id, created: true } };
}

/**
 * Creates or updates an amenity via authenticated Admin SSR RLS and invalidates public-catalogs cache.
 */
export async function upsertAmenityAction(
  input: AmenityMutationInput
): Promise<AdminActionResult<CatalogMutationResult>> {
  await requireRole(["admin"], "/admin");

  const validation = validateAmenityMutationInput(input);
  if (!validation.valid) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: validation.message,
        fieldErrors: validation.fieldErrors,
      },
    };
  }

  const v = validation.data;
  const supabase = await createClient();

  const payload = {
    name: v.name,
    slug: v.slug,
    category: v.category,
    icon_name: v.iconName,
    is_active: v.isActive,
  };

  if (v.id) {
    const { data, error } = await supabase
      .from("amenities")
      .update(payload)
      .eq("id", v.id)
      .select("id")
      .single();

    if (error) {
      return { ok: false, error: mapAdminDbError(error) };
    }
    revalidateCatalogPaths();
    return { ok: true, data: { id: data.id, created: false } };
  }

  const { data, error } = await supabase
    .from("amenities")
    .insert(payload)
    .select("id")
    .single();

  if (error) {
    return { ok: false, error: mapAdminDbError(error) };
  }

  revalidateCatalogPaths();
  return { ok: true, data: { id: data.id, created: true } };
}
