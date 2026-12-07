"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { requireRole } from "@/lib/auth/session";
import {
  AUTH_PERMANENT_BAN_DURATION,
  MAX_REVIEW_NOTES_LENGTH,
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
  validateReportUpdateInput,
  validateReviewVerificationInput,
  type AmenityMutationInput,
  type CityMutationInput,
  type CollegeMutationInput,
  type ReviewVerificationInput,
} from "@/lib/admin/validation";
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

export type AdminPropertyModerationOperation =
  | "suspend"
  | "pause_availability"
  | "resume_availability"
  | "archive"
  | "restore";

export interface ModeratePropertyLifecycleResult {
  propertyId: string;
  operation: AdminPropertyModerationOperation;
  status: PropertyLifecycleStatus;
  isVerified: boolean;
  isAvailable: boolean;
  archivedAt: string | null;
  updatedAt: string;
}

function revalidateVerificationPaths(propertyId: string) {
  revalidatePath("/admin");
  revalidatePath("/admin/verifications");
  revalidatePath(`/admin/verifications/${propertyId}`);
  revalidatePath("/admin/properties");
  revalidatePath(`/admin/properties/${propertyId}`);
  revalidatePath("/owner");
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
  input: ReviewVerificationInput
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
        message: "You cannot suspend your own administrator account.",
      },
    };
  }

  const supabase = await createClient();
  const { data, error: dbError } = await supabase.rpc(
    "admin_set_account_active",
    {
      p_target_user_id: targetUserId,
      p_is_active: false,
    }
  );

  if (dbError) {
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
      await adminAuthClient.auth.admin.updateUserById(targetUserId, {
        ban_duration: AUTH_PERMANENT_BAN_DURATION,
      });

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
 * Reactivates a suspended account in PostgreSQL first, then lifts the Auth ban.
 * Never reactivates Auth if DB reactivation failed; reports PARTIAL_FAILURE if Auth unban fails.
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
  const { data, error: dbError } = await supabase.rpc(
    "admin_set_account_active",
    {
      p_target_user_id: targetUserId,
      p_is_active: true,
    }
  );

  if (dbError) {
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
        message: "Profile reactivation could not be confirmed.",
      },
    };
  }

  try {
    const adminAuthClient = createAdminClient();
    const { error: unbanError } =
      await adminAuthClient.auth.admin.updateUserById(targetUserId, {
        ban_duration: "none",
      });

    if (unbanError) {
      revalidateUserPaths(targetUserId);
      return {
        ok: false,
        error: {
          code: "PARTIAL_FAILURE",
          message:
            "Account was reactivated in HostelHelp, but lifting the Auth ban failed.",
          partialData: {
            userId: targetUserId,
            dbReactivated: true,
            authUnbanned: false,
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
          "Account was reactivated in HostelHelp, but the Auth unban request failed unexpectedly.",
        partialData: {
          userId: targetUserId,
          dbReactivated: true,
          authUnbanned: false,
        },
      },
    };
  }

  revalidateUserPaths(targetUserId);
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

  revalidateUserPaths(targetUserId);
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

const VALID_PROPERTY_OPERATIONS: ReadonlySet<AdminPropertyModerationOperation> =
  new Set([
    "suspend",
    "pause_availability",
    "resume_availability",
    "archive",
    "restore",
  ]);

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
  await requireRole(["admin"], "/admin");

  const propertyId =
    typeof input?.propertyId === "string" ? input.propertyId.trim() : "";
  const operation = input?.operation;
  const reason =
    typeof input?.reason === "string" ? input.reason.trim() : "";

  if (!isValidUuid(propertyId) || !VALID_PROPERTY_OPERATIONS.has(operation)) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: "A valid property ID and moderation operation are required.",
      },
    };
  }

  if (operation === "suspend") {
    if (reason.length < 5) {
      return {
        ok: false,
        error: {
          code: "INVALID_INPUT",
          message: "Provide a clear suspension reason (at least 5 characters).",
          fieldErrors: {
            reason: "Suspension reason must be at least 5 characters.",
          },
        },
      };
    }
    if (reason.length > MAX_REVIEW_NOTES_LENGTH) {
      return {
        ok: false,
        error: {
          code: "INVALID_INPUT",
          message: `Suspension reason must not exceed ${MAX_REVIEW_NOTES_LENGTH} characters.`,
          fieldErrors: {
            reason: `Maximum ${MAX_REVIEW_NOTES_LENGTH} characters allowed.`,
          },
        },
      };
    }
  }

  const supabase = await createClient();

  const { data: prop, error: loadErr } = await supabase
    .from("properties")
    .select("id, status, is_verified, is_available, archived_at, updated_at")
    .eq("id", propertyId)
    .maybeSingle();

  if (loadErr) {
    return {
      ok: false,
      error: mapAdminDbError(loadErr),
    };
  }

  if (!prop) {
    return {
      ok: false,
      error: {
        code: "NOT_FOUND",
        message: "Listing was not found.",
      },
    };
  }

  if (operation === "suspend") {
    if (prop.status === "suspended") {
      return {
        ok: false,
        error: {
          code: "INVALID_TRANSITION",
          message: "This listing is already suspended.",
        },
      };
    }

    const { data: latestVr } = await supabase
      .from("verification_records")
      .select("id, decision, checklist")
      .eq("property_id", propertyId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (
      latestVr &&
      (latestVr.decision === "pending" ||
        latestVr.decision === "approved" ||
        latestVr.decision === "changes_requested")
    ) {
      const { error: rpcError } = await supabase.rpc(
        "review_property_verification",
        {
          p_verification_id: latestVr.id,
          p_decision: "suspended",
          p_review_notes: reason,
          p_checklist: latestVr.checklist ?? {},
        }
      );

      if (rpcError) {
        return {
          ok: false,
          error: mapAdminDbError(rpcError),
        };
      }
    } else {
      const { error: updErr } = await supabase
        .from("properties")
        .update({
          status: "suspended",
          is_verified: false,
          is_available: false,
        })
        .eq("id", propertyId);

      if (updErr) {
        return {
          ok: false,
          error: mapAdminDbError(updErr),
        };
      }
    }
  } else if (operation === "pause_availability") {
    if (prop.archived_at) {
      return {
        ok: false,
        error: {
          code: "INVALID_TRANSITION",
          message: "Archived listings are already offline.",
        },
      };
    }
    if (!prop.is_available) {
      return {
        ok: false,
        error: {
          code: "INVALID_TRANSITION",
          message: "Listing availability is already paused.",
        },
      };
    }

    const { error: updErr } = await supabase
      .from("properties")
      .update({ is_available: false })
      .eq("id", propertyId);

    if (updErr) {
      return {
        ok: false,
        error: mapAdminDbError(updErr),
      };
    }
  } else if (operation === "resume_availability") {
    if (prop.archived_at) {
      return {
        ok: false,
        error: {
          code: "INVALID_TRANSITION",
          message: "Restore the archived listing before making it available.",
        },
      };
    }
    if (prop.status !== "approved") {
      return {
        ok: false,
        error: {
          code: "INVALID_TRANSITION",
          message: "Only approved listings can be marked available to seekers.",
        },
      };
    }
    if (prop.is_available) {
      return {
        ok: false,
        error: {
          code: "INVALID_TRANSITION",
          message: "Listing availability is already active.",
        },
      };
    }

    const { error: updErr } = await supabase
      .from("properties")
      .update({ is_available: true })
      .eq("id", propertyId);

    if (updErr) {
      return {
        ok: false,
        error: mapAdminDbError(updErr),
      };
    }
  } else if (operation === "archive") {
    if (prop.archived_at) {
      return {
        ok: false,
        error: {
          code: "INVALID_TRANSITION",
          message: "This listing is already archived.",
        },
      };
    }

    const { error: updErr } = await supabase
      .from("properties")
      .update({
        archived_at: new Date().toISOString(),
        is_available: false,
      })
      .eq("id", propertyId);

    if (updErr) {
      return {
        ok: false,
        error: mapAdminDbError(updErr),
      };
    }
  } else if (operation === "restore") {
    if (!prop.archived_at) {
      return {
        ok: false,
        error: {
          code: "INVALID_TRANSITION",
          message: "This listing is not archived.",
        },
      };
    }

    const { error: updErr } = await supabase
      .from("properties")
      .update({ archived_at: null })
      .eq("id", propertyId);

    if (updErr) {
      return {
        ok: false,
        error: mapAdminDbError(updErr),
      };
    }
  }

  const { data: updated } = await supabase
    .from("properties")
    .select("id, status, is_verified, is_available, archived_at, updated_at")
    .eq("id", propertyId)
    .maybeSingle();

  revalidateVerificationPaths(propertyId);

  return {
    ok: true,
    data: {
      propertyId,
      operation,
      status: (updated?.status ?? prop.status) as PropertyLifecycleStatus,
      isVerified: Boolean(updated?.is_verified ?? false),
      isAvailable: Boolean(updated?.is_available ?? false),
      archivedAt: updated?.archived_at ?? null,
      updatedAt: updated?.updated_at ?? new Date().toISOString(),
    },
  };
}

/**
 * Moderates an existing property report under reports_auth_update RLS and guard_reports_before_write().
 */
export async function updateReportStatusAction(input: {
  reportId: string;
  status: string;
  resolutionNotes?: string | null;
}): Promise<AdminActionResult<UpdateReportStatusResult>> {
  await requireRole(["admin"], "/admin");

  const validation = validateReportUpdateInput(input);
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

  const { reportId, status, resolutionNotes } = validation.data;
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("reports")
    .update({
      status,
      resolution_notes: resolutionNotes,
    })
    .eq("id", reportId)
    .select("id, status, reviewed_by, updated_at")
    .single();

  if (error) {
    return {
      ok: false,
      error: mapAdminDbError(error),
    };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/reports");

  return {
    ok: true,
    data: {
      reportId: data.id,
      status: data.status as ReportModerationTargetStatus,
      reviewedBy: data.reviewed_by,
      updatedAt: data.updated_at,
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
