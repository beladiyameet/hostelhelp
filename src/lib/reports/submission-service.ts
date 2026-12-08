import {
  REPORT_DETAILS_MAX_LENGTH,
  type ListingReportReason,
  type ReportSubmissionResult,
  type SubmitListingReportResult,
} from "./constants";
import {
  mapReportSubmissionDbError,
  validateSubmitReportInput,
  type SubmitListingReportInput,
} from "./validation";

export interface ReportCallerContext {
  id: string;
  role: string;
  isActive: boolean;
}

interface DbErrorShape {
  code?: string | null;
  message?: string | null;
}

export interface ReportsDbClientLike {
  from(table: "properties"): {
    select: (columns: string) => {
      eq: (
        column: string,
        value: string
      ) => {
        maybeSingle: () => PromiseLike<{
          data: { id: string; status: string; archived_at: string | null } | null;
          error: DbErrorShape | null;
        }>;
      };
    };
  };
  from(table: "reports"): {
    select: (columns: string) => {
      eq: (
        column: string,
        value: string
      ) => {
        eq: (
          column: string,
          value: string
        ) => {
          in: (
            column: string,
            values: readonly string[]
          ) => {
            limit: (count: number) => {
              maybeSingle: () => PromiseLike<{
                data: { id: string; status: string } | null;
                error: DbErrorShape | null;
              }>;
            };
          };
        };
      };
    };
    insert: (payload: {
      property_id: string;
      reporter_id: string;
      reason: ListingReportReason;
      details: string;
    }) => {
      select: (columns: string) => {
        single: () => PromiseLike<{
          data: {
            id: string;
            property_id: string;
            reason: string;
            status: string;
            created_at: string;
          } | null;
          error: DbErrorShape | null;
        }>;
      };
    };
  };
}

/**
 * Core authenticated Seeker listing-report submission workflow using the
 * caller's RLS-governed Supabase client. Extracted cleanly for both Server Action
 * invocation and automated testing.
 */
export async function executeSubmitListingReport(params: {
  input: SubmitListingReportInput;
  user: ReportCallerContext | null;
  supabase: ReportsDbClientLike;
}): Promise<ReportSubmissionResult<SubmitListingReportResult>> {
  const { input, user, supabase } = params;

  if (!user) {
    return {
      ok: false,
      error: {
        code: "AUTH_REQUIRED",
        message: "Please sign in with a Seeker account to report a listing.",
      },
    };
  }

  if (!user.isActive) {
    return {
      ok: false,
      error: {
        code: "FORBIDDEN",
        message: "Your account is currently suspended and cannot submit reports.",
      },
    };
  }

  if (user.role !== "seeker") {
    return {
      ok: false,
      error: {
        code: "FORBIDDEN",
        message: "Only active Seeker accounts can report property listings.",
      },
    };
  }

  const validation = validateSubmitReportInput(input);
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

  const { propertyId, reason, details } = validation.data;
  const boundedDetails = details.slice(0, REPORT_DETAILS_MAX_LENGTH);

  const { data: property, error: propError } = await supabase
    .from("properties")
    .select("id, status, archived_at")
    .eq("id", propertyId)
    .maybeSingle();

  if (propError) {
    return {
      ok: false,
      error: mapReportSubmissionDbError(propError),
    };
  }

  if (!property || property.status === "draft") {
    return {
      ok: false,
      error: {
        code: "NOT_FOUND",
        message: "This property listing could not be found.",
      },
    };
  }

  const { data: existingActive, error: existingErr } = await supabase
    .from("reports")
    .select("id, status")
    .eq("property_id", propertyId)
    .eq("reporter_id", user.id)
    .in("status", ["open", "under_review"])
    .limit(1)
    .maybeSingle();

  if (existingErr) {
    return {
      ok: false,
      error: mapReportSubmissionDbError(existingErr),
    };
  }

  if (existingActive) {
    return {
      ok: false,
      error: {
        code: "CONFLICT",
        message:
          "You already have an active report under review for this listing.",
      },
    };
  }

  const { data: created, error: insertError } = await supabase
    .from("reports")
    .insert({
      property_id: propertyId,
      reporter_id: user.id,
      reason,
      details: boundedDetails,
    })
    .select("id, property_id, reason, status, created_at")
    .single();

  if (insertError || !created) {
    return {
      ok: false,
      error: mapReportSubmissionDbError(insertError),
    };
  }

  return {
    ok: true,
    data: {
      reportId: created.id,
      propertyId: created.property_id,
      reason: created.reason as ListingReportReason,
      status: "open",
      createdAt: created.created_at,
    },
  };
}
