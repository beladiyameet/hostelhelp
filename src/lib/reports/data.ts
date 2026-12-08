import "server-only";

import { connection } from "next/server";
import type {
  ActivePropertyReportSummary,
  ListingReportReason,
} from "@/lib/reports/constants";
import { isValidReportUuid } from "@/lib/reports/validation";
import { createClient } from "@/lib/supabase/server";

/**
 * Fetches any active (`open` or `under_review`) report submitted by the signed-in
 * Seeker for a property so duplicate active submissions are prevented cleanly in UI.
 */
export async function getActiveReportForPropertyAndSeeker(
  propertyId: string,
  seekerId: string
): Promise<ActivePropertyReportSummary | null> {
  await connection();
  if (!isValidReportUuid(propertyId) || !isValidReportUuid(seekerId)) {
    return null;
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("reports")
    .select("id, property_id, reason, status, created_at")
    .eq("property_id", propertyId)
    .eq("reporter_id", seekerId)
    .in("status", ["open", "under_review"])
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return {
    id: data.id,
    propertyId: data.property_id,
    reason: data.reason as ListingReportReason,
    status: data.status as "open" | "under_review",
    createdAt: data.created_at,
  };
}
