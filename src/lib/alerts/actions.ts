"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/session";
import { UUID_PATTERN } from "@/lib/discovery/constants";
import { isMissingRoomAlertsSchemaError } from "@/lib/alerts/data";
import { createClient } from "@/lib/supabase/server";

export interface RoomAlertActionResult {
  ok: boolean;
  unavailable?: boolean;
  message: string;
  state?: {
    active: boolean;
    watchPriceDrop: boolean;
    watchAvailability: boolean;
  };
}

export async function updateRoomAlertAction(input: {
  roomOptionId: string;
  watchPriceDrop: boolean;
  watchAvailability: boolean;
}): Promise<RoomAlertActionResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, message: "Please sign in as a stay seeker to set room alerts." };
  }
  if (user.role !== "seeker") {
    return { ok: false, message: "Room alerts are available for stay seeker accounts." };
  }
  if (!user.isActive) {
    return { ok: false, message: "Your account must be active to manage room alerts." };
  }
  if (!UUID_PATTERN.test(input.roomOptionId)) {
    return { ok: false, message: "Invalid room option selected." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("upsert_room_alert", {
    p_room_option_id: input.roomOptionId,
    p_watch_price_drop: Boolean(input.watchPriceDrop),
    p_watch_availability: Boolean(input.watchAvailability),
  });

  if (error) {
    if (isMissingRoomAlertsSchemaError(error)) {
      return {
        ok: false,
        unavailable: true,
        message: "Room alerts will be available after the database update is applied.",
      };
    }
    return {
      ok: false,
      message: error.message.includes("up to 20")
        ? "You can watch up to 20 room options at a time."
        : "Could not update room alert right now. Please try again.",
    };
  }

  revalidatePath("/dashboard/notifications");
  const payload = (data ?? {}) as {
    active?: boolean;
    watchPriceDrop?: boolean;
    watchAvailability?: boolean;
  };
  return {
    ok: true,
    message: payload.active ? "Room alert saved." : "Room alert removed.",
    state: {
      active: Boolean(payload.active),
      watchPriceDrop: Boolean(payload.watchPriceDrop),
      watchAvailability: Boolean(payload.watchAvailability),
    },
  };
}

export async function removeRoomAlertAction(
  roomOptionId: string
): Promise<RoomAlertActionResult> {
  const user = await getCurrentUser();
  if (!user || user.role !== "seeker") {
    return { ok: false, message: "Please sign in as a stay seeker to manage room alerts." };
  }
  if (!UUID_PATTERN.test(roomOptionId)) {
    return { ok: false, message: "Invalid room alert identifier." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_room_alert", {
    p_room_option_id: roomOptionId,
  });

  if (error) {
    if (isMissingRoomAlertsSchemaError(error)) {
      return {
        ok: false,
        unavailable: true,
        message: "Room alerts will be available after the database update is applied.",
      };
    }
    return { ok: false, message: "Could not remove room alert right now." };
  }

  revalidatePath("/dashboard/notifications");
  return {
    ok: true,
    message: "Room alert removed.",
    state: { active: false, watchPriceDrop: false, watchAvailability: false },
  };
}
