import "server-only";

import { getCurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type { VisitStatus } from "@/lib/visits/validation";

export interface PropertyVisitItem {
  id: string;
  propertyId: string;
  propertyTitle: string;
  propertyLocality: string;
  cityName: string;
  seekerId: string;
  ownerId: string;
  status: VisitStatus;
  scheduledStart: string;
  scheduledEnd: string;
  scheduleVersion: number;
  seekerMessage: string | null;
  responseNote: string | null;
  proposedStart: string | null;
  proposedEnd: string | null;
  proposedBy: string | null;
  proposedNote: string | null;
  createdAt: string;
  updatedAt: string;
}

export type VisitAvailabilityStatus = "ready" | "unavailable" | "error";

export function isMissingVisitsSchemaError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = String((error as { code?: unknown }).code ?? "");
  const message = String((error as { message?: unknown }).message ?? "");
  return (
    code === "42P01" ||
    code === "42883" ||
    code === "PGRST202" ||
    code === "PGRST205" ||
    message.includes("property_visits") ||
    message.includes("list_my_property_visits") ||
    message.includes("request_property_visit") ||
    message.includes("respond_property_visit")
  );
}

export async function getMyPropertyVisits(limit = 50): Promise<{
  status: VisitAvailabilityStatus;
  items: PropertyVisitItem[];
}> {
  const user = await getCurrentUser();
  if (!user || (user.role !== "seeker" && user.role !== "owner")) {
    return { status: "ready", items: [] };
  }

  const supabase = await createClient();

  // Best-effort on-access reminder check (gracefully ignored if migration 27 is unapplied)
  await supabase.rpc("process_due_visit_reminders").then(
    () => undefined,
    () => undefined
  );

  const { data, error } = await supabase.rpc("list_my_property_visits", {
    p_limit: Math.min(Math.max(1, limit), 100),
  });

  if (error) {
    if (isMissingVisitsSchemaError(error)) {
      return { status: "unavailable", items: [] };
    }
    return { status: "error", items: [] };
  }

  const rows = (Array.isArray(data) ? data : []) as Array<{
    id: string;
    property_id: string;
    property_title: string;
    property_locality: string;
    city_name: string;
    seeker_id: string;
    owner_id: string;
    status: VisitStatus;
    scheduled_start: string;
    scheduled_end: string;
    schedule_version: number;
    seeker_message: string | null;
    response_note: string | null;
    proposed_start: string | null;
    proposed_end: string | null;
    proposed_by: string | null;
    proposed_note: string | null;
    created_at: string;
    updated_at: string;
  }>;

  return {
    status: "ready",
    items: rows.map((r) => ({
      id: r.id,
      propertyId: r.property_id,
      propertyTitle: r.property_title,
      propertyLocality: r.property_locality,
      cityName: r.city_name,
      seekerId: r.seeker_id,
      ownerId: r.owner_id,
      status: r.status,
      scheduledStart: r.scheduled_start,
      scheduledEnd: r.scheduled_end,
      scheduleVersion: r.schedule_version,
      seekerMessage: r.seeker_message,
      responseNote: r.response_note,
      proposedStart: r.proposed_start,
      proposedEnd: r.proposed_end,
      proposedBy: r.proposed_by,
      proposedNote: r.proposed_note,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    })),
  };
}
