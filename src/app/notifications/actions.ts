"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/session";
import type { NotificationActionResult } from "@/lib/notifications/constants";
import {
  executeMarkAllNotificationsRead,
  executeMarkNotificationRead,
} from "@/lib/notifications/read-service";
import { createClient } from "@/lib/supabase/server";

function revalidateNotificationPortalPaths() {
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/notifications");
  revalidatePath("/owner");
  revalidatePath("/owner/notifications");
}

/**
 * Marks a single notification owned by the authenticated Seeker or Owner as read.
 */
export async function markNotificationReadAction(input: {
  notificationId: string;
}): Promise<
  NotificationActionResult<{ notificationId: string; readAt: string }>
> {
  const user = await getCurrentUser();
  const supabase = await createClient();

  const result = await executeMarkNotificationRead({
    actor: user ? { id: user.id, role: user.role } : null,
    notificationId: input?.notificationId,
    findNotification: async (userId, notificationId) => {
      const { data, error } = await supabase
        .from("notifications")
        .select("id, is_read, read_at")
        .eq("user_id", userId)
        .eq("id", notificationId)
        .maybeSingle();

      return {
        row: data ?? null,
        error: error ? { code: error.code, message: error.message } : null,
      };
    },
    markRead: async (userId, notificationId, readAt) => {
      const { error } = await supabase
        .from("notifications")
        .update({ is_read: true, read_at: readAt })
        .eq("user_id", userId)
        .eq("id", notificationId)
        .eq("is_read", false);

      return {
        error: error ? { code: error.code, message: error.message } : null,
      };
    },
  });

  if (result.ok) {
    revalidateNotificationPortalPaths();
  }

  return result;
}

/**
 * Marks all unread notifications owned by the authenticated Seeker or Owner as read.
 */
export async function markAllNotificationsReadAction(): Promise<
  NotificationActionResult<{ markedCount: number }>
> {
  const user = await getCurrentUser();
  const supabase = await createClient();

  const result = await executeMarkAllNotificationsRead({
    actor: user ? { id: user.id, role: user.role } : null,
    markAllUnreadRead: async (userId, readAt) => {
      const { data, error } = await supabase
        .from("notifications")
        .update({ is_read: true, read_at: readAt })
        .eq("user_id", userId)
        .eq("is_read", false)
        .select("id");

      return {
        updatedCount: data?.length ?? 0,
        error: error ? { code: error.code, message: error.message } : null,
      };
    },
  });

  if (result.ok) {
    revalidateNotificationPortalPaths();
  }

  return result;
}
