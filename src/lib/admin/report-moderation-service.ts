import type {
  AdminActionResult,
  ReportModerationTargetStatus,
} from "@/lib/admin/constants";
import {
  mapAdminDbError,
  validateReportUpdateInput,
} from "@/lib/admin/validation";

export interface AdminCallerContext {
  id: string;
  role: string;
  isActive: boolean;
}

interface DbErrorShape {
  code?: string | null;
  message?: string | null;
}

interface ReportSingleLookupResult {
  maybeSingle: () => PromiseLike<{
    data: { id: string; status: string; property_id: string } | null;
    error: DbErrorShape | null;
  }>;
}

export interface AdminReportsDbClientLike {
  from: (table: "reports") => {
    select: (columns: string) => {
      eq: (column: string, value: string) => ReportSingleLookupResult;
    };
    update: (payload: {
      status: ReportModerationTargetStatus;
      resolution_notes: string | null;
    }) => {
      eq: (column: string, value: string) => {
        eq: (column: string, value: string) => {
        select: (columns: string) => {
          single: () => PromiseLike<{
            data: {
              id: string;
              property_id: string;
              status: string;
              reviewed_by: string;
              updated_at: string;
            } | null;
            error: DbErrorShape | null;
          }>;
        };
        };
      };
    };
  };
}

export interface ModeratedReportOutcome {
  reportId: string;
  propertyId: string;
  status: ReportModerationTargetStatus;
  reviewedBy: string;
  updatedAt: string;
}

/**
 * Core Admin report moderation workflow governed by `reports_auth_update`
 * RLS and `guard_reports_before_write()` trigger rules.
 */
export async function executeAdminReportModeration(params: {
  input: {
    reportId: string;
    expectedStatus?: string;
    status: string;
    resolutionNotes?: string | null;
  };
  admin: AdminCallerContext | null;
  supabase: AdminReportsDbClientLike;
}): Promise<AdminActionResult<ModeratedReportOutcome>> {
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

  const { data: existing, error: existingErr } = await supabase
    .from("reports")
    .select("id, status, property_id")
    .eq("id", reportId)
    .maybeSingle();

  if (existingErr) {
    return {
      ok: false,
      error: mapAdminDbError(existingErr),
    };
  }

  if (!existing) {
    return {
      ok: false,
      error: {
        code: "NOT_FOUND",
        message: "The requested report was not found.",
      },
    };
  }

  if (input.expectedStatus !== undefined && existing.status !== input.expectedStatus) {
    return { ok: false, error: { code: "INVALID_TRANSITION", message: "This report changed. Refresh before deciding." } };
  }

  if (existing.status === "resolved" || existing.status === "dismissed") {
    return {
      ok: false,
      error: {
        code: "INVALID_TRANSITION",
        message: `Reports already marked ${existing.status} cannot change status.`,
      },
    };
  }

  if (existing.status === status) {
    return {
      ok: false,
      error: {
        code: "INVALID_TRANSITION",
        message: `Report is already marked as ${status.replaceAll("_", " ")}.`,
      },
    };
  }

  const { data, error } = await supabase
    .from("reports")
    .update({
      status,
      resolution_notes: resolutionNotes,
    })
    .eq("id", reportId)
    .eq("status", existing.status)
    .select("id, property_id, status, reviewed_by, updated_at")
    .single();

  if (error || !data) {
    return {
      ok: false,
      error: mapAdminDbError(error),
    };
  }

  return {
    ok: true,
    data: {
      reportId: data.id,
      propertyId: data.property_id,
      status: data.status as ReportModerationTargetStatus,
      reviewedBy: data.reviewed_by,
      updatedAt: data.updated_at,
    },
  };
}
