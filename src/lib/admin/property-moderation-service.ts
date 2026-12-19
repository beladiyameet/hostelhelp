import {
  MAX_REVIEW_NOTES_LENGTH,
  type AdminActionResult,
  type PropertyLifecycleStatus,
} from "@/lib/admin/constants";
import { isValidUuid, mapAdminDbError } from "@/lib/admin/validation";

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

export interface PropertyModerationCallerContext {
  id: string;
  role: string;
  isActive: boolean;
}

interface DbErrorShape {
  code?: string | null;
  message?: string | null;
}

export interface PropertyModerationDbClientLike {
  from(table: "properties"): {
    select: (columns: string) => {
      eq: (
        column: string,
        value: string
      ) => {
        maybeSingle: () => PromiseLike<{
          data: {
            id: string;
            status: string;
            is_verified: boolean;
            is_available: boolean;
            archived_at: string | null;
            updated_at: string;
          } | null;
          error: DbErrorShape | null;
        }>;
      };
    };
    update: (payload: Record<string, unknown>) => {
      eq: (
        column: string,
        value: string
      ) => PromiseLike<{ error: DbErrorShape | null }>;
    };
  };
  from(table: "verification_records"): {
    select: (columns: string) => {
      eq: (
        column: string,
        value: string
      ) => {
        order: (
          column: string,
          options: { ascending: boolean }
        ) => {
          order: (
            column: string,
            options: { ascending: boolean }
          ) => {
            limit: (count: number) => {
              maybeSingle: () => PromiseLike<{
                data: {
                  id: string;
                  decision: string;
                  checklist: unknown;
                } | null;
                error: DbErrorShape | null;
              }>;
            };
          };
        };
      };
    };
  };
  rpc: (
    fn: "review_property_verification",
    args: {
      p_verification_id: string;
      p_expected_decision: string;
      p_property_id: string;
      p_decision: string;
      p_review_notes: string;
      p_checklist: unknown;
    }
  ) => PromiseLike<{ error: DbErrorShape | null }>;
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
 * Executes Admin property lifecycle moderation (suspend, pause/resume availability,
 * archive/restore) using authenticated Admin RLS and atomic verification RPC where applicable.
 */
export async function executePropertyLifecycleModeration(params: {
  input: {
    propertyId: string;
    operation: AdminPropertyModerationOperation;
    reason?: string | null;
  };
  admin: PropertyModerationCallerContext | null;
  supabase: PropertyModerationDbClientLike;
}): Promise<AdminActionResult<ModeratePropertyLifecycleResult>> {
  const { input, admin, supabase } = params;

  if (!admin) {
    return {
      ok: false,
      error: {
        code: "AUTH_REQUIRED",
        message: "Please sign in as an active administrator.",
      },
    };
  }

  if (!admin.isActive || admin.role !== "admin") {
    return {
      ok: false,
      error: {
        code: "FORBIDDEN",
        message: "Active administrator privileges are required.",
      },
    };
  }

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

    const { data: latestVr, error: vrErr } = await supabase
      .from("verification_records")
      .select("id, decision, checklist")
      .eq("property_id", propertyId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (vrErr) {
      return {
        ok: false,
        error: mapAdminDbError(vrErr),
      };
    }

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
          p_expected_decision: latestVr.decision,
          p_property_id: propertyId,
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

  const { data: updated, error: reloadErr } = await supabase
    .from("properties")
    .select("id, status, is_verified, is_available, archived_at, updated_at")
    .eq("id", propertyId)
    .maybeSingle();

  if (reloadErr || !updated) {
    return {
      ok: false,
      error: mapAdminDbError(reloadErr ?? { code: "P0002", message: "not found" }),
    };
  }

  return {
    ok: true,
    data: {
      propertyId,
      operation,
      status: updated.status as PropertyLifecycleStatus,
      isVerified: Boolean(updated.is_verified),
      isAvailable: Boolean(updated.is_available),
      archivedAt: updated.archived_at ?? null,
      updatedAt: updated.updated_at,
    },
  };
}
