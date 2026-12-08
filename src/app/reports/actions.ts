"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/session";
import type {
  ReportSubmissionResult,
  SubmitListingReportResult,
} from "@/lib/reports/constants";
import {
  executeSubmitListingReport,
  type ReportsDbClientLike,
} from "@/lib/reports/submission-service";
import type { SubmitListingReportInput } from "@/lib/reports/validation";
import { createClient } from "@/lib/supabase/server";

/**
 * Allows an authenticated active Seeker to submit a listing report against a
 * property using their authenticated Supabase SSR session governed by
 * `reports_auth_insert` RLS and `guard_reports_before_write()`.
 */
export async function submitListingReportAction(
  input: SubmitListingReportInput
): Promise<ReportSubmissionResult<SubmitListingReportResult>> {
  const user = await getCurrentUser();
  const supabase = await createClient();

  const result = await executeSubmitListingReport({
    input,
    user: user
      ? { id: user.id, role: user.role, isActive: user.isActive }
      : null,
    supabase: supabase as unknown as ReportsDbClientLike,
  });

  if (result.ok) {
    revalidatePath(`/properties/${result.data.propertyId}`);
    revalidatePath("/admin");
    revalidatePath("/admin/reports");
  }

  return result;
}
