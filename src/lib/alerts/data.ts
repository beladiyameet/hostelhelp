import "server-only";

import { getCurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export interface RoomAlertItem {
  id: string;
  propertyId: string;
  roomOptionId: string;
  propertyTitle: string;
  roomLabel: string;
  watchPriceDrop: boolean;
  watchAvailability: boolean;
  baselineRentInr: number;
  currentRentInr: number | null;
  currentAvailableBeds: number | null;
  isPubliclyAvailable: boolean;
  lastNotifiedAt: string | null;
  createdAt: string;
}

export type RoomAlertAvailabilityStatus = "ready" | "unavailable" | "error";

export function isMissingRoomAlertsSchemaError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = String((error as { code?: unknown }).code ?? "");
  const message = String((error as { message?: unknown }).message ?? "");
  return (
    code === "42P01" ||
    code === "42883" ||
    code === "PGRST202" ||
    code === "PGRST205" ||
    message.includes("list_my_room_alerts") ||
    message.includes("upsert_room_alert") ||
    message.includes("remove_room_alert") ||
    message.includes("room_alerts")
  );
}

export async function getMyRoomAlerts(): Promise<{
  status: RoomAlertAvailabilityStatus;
  items: RoomAlertItem[];
}> {
  const user = await getCurrentUser();
  if (!user || user.role !== "seeker") {
    return { status: "ready", items: [] };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_my_room_alerts");

  if (error) {
    if (isMissingRoomAlertsSchemaError(error)) {
      return { status: "unavailable", items: [] };
    }
    return { status: "error", items: [] };
  }

  const rows = (Array.isArray(data) ? data : []) as Array<{
    id: string;
    property_id: string;
    room_option_id: string;
    property_title: string;
    room_label: string;
    watch_price_drop: boolean;
    watch_availability: boolean;
    baseline_rent_inr: number;
    current_rent_inr: number | null;
    current_available_beds: number | null;
    is_publicly_available: boolean;
    last_notified_at: string | null;
    created_at: string;
  }>;

  return {
    status: "ready",
    items: rows.map((row) => ({
      id: row.id,
      propertyId: row.property_id,
      roomOptionId: row.room_option_id,
      propertyTitle: row.property_title,
      roomLabel: row.room_label,
      watchPriceDrop: Boolean(row.watch_price_drop),
      watchAvailability: Boolean(row.watch_availability),
      baselineRentInr: row.baseline_rent_inr,
      currentRentInr: row.current_rent_inr,
      currentAvailableBeds: row.current_available_beds,
      isPubliclyAvailable: Boolean(row.is_publicly_available),
      lastNotifiedAt: row.last_notified_at,
      createdAt: row.created_at,
    })),
  };
}
