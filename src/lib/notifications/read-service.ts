import type { NotificationActionResult } from "@/lib/notifications/constants";
import { validateNotificationIdInput } from "@/lib/notifications/validation";
import type { UserRole } from "@/types/accommodation";

export interface NotificationReadActor {
  id: string;
  role: UserRole;
}

export interface NotificationDbErrorShape {
  code?: string | null;
  message?: string | null;
}

export interface MarkNotificationReadDeps {
  actor: NotificationReadActor | null;
  notificationId: unknown;
  nowIso?: string;
  findNotification: (
    userId: string,
    notificationId: string
  ) => Promise<{
    row: { id: string; is_read: boolean; read_at: string | null } | null;
    error: NotificationDbErrorShape | null;
  }>;
  markRead: (
    userId: string,
    notificationId: string,
    readAt: string
  ) => Promise<{ error: NotificationDbErrorShape | null }>;
}

/**
 * Marks a single unread notification belonging to the authenticated Seeker or
 * Owner as read with consistent read_at timestamp, handling already-read rows gracefully.
 */
export async function executeMarkNotificationRead(
  deps: MarkNotificationReadDeps
): Promise<
  NotificationActionResult<{ notificationId: string; readAt: string }>
> {
  if (!deps.actor) {
    return {
      ok: false,
      message: "Please sign in to manage your notifications.",
    };
  }

  if (deps.actor.role !== "seeker" && deps.actor.role !== "owner") {
    return {
      ok: false,
      message: "Notification updates are only available in Seeker and Owner portals.",
    };
  }

  const validation = validateNotificationIdInput(deps.notificationId);
  if (!validation.valid) {
    return {
      ok: false,
      message: validation.message,
    };
  }

  const { row, error: lookupError } = await deps.findNotification(
    deps.actor.id,
    validation.notificationId
  );

  if (lookupError) {
    return {
      ok: false,
      message: "Unable to verify notification ownership right now.",
    };
  }

  if (!row) {
    return {
      ok: false,
      message: "Notification not found.",
    };
  }

  const readAt = row.read_at ?? deps.nowIso ?? new Date().toISOString();
  if (row.is_read) {
    return {
      ok: true,
      message: "Notification already marked as read.",
      data: {
        notificationId: row.id,
        readAt,
      },
    };
  }

  const { error: updateError } = await deps.markRead(
    deps.actor.id,
    row.id,
    readAt
  );

  if (updateError) {
    return {
      ok: false,
      message: "Unable to mark notification as read right now.",
    };
  }

  return {
    ok: true,
    message: "Notification marked as read.",
    data: {
      notificationId: row.id,
      readAt,
    },
  };
}

export interface MarkAllNotificationsReadDeps {
  actor: NotificationReadActor | null;
  nowIso?: string;
  markAllUnreadRead: (
    userId: string,
    readAt: string
  ) => Promise<{ updatedCount: number; error: NotificationDbErrorShape | null }>;
}

/**
 * Marks all unread notifications belonging strictly to the authenticated
 * Seeker or Owner as read.
 */
export async function executeMarkAllNotificationsRead(
  deps: MarkAllNotificationsReadDeps
): Promise<NotificationActionResult<{ markedCount: number }>> {
  if (!deps.actor) {
    return {
      ok: false,
      message: "Please sign in to manage your notifications.",
    };
  }

  if (deps.actor.role !== "seeker" && deps.actor.role !== "owner") {
    return {
      ok: false,
      message: "Notification updates are only available in Seeker and Owner portals.",
    };
  }

  const readAt = deps.nowIso ?? new Date().toISOString();
  const { updatedCount, error } = await deps.markAllUnreadRead(
    deps.actor.id,
    readAt
  );

  if (error) {
    return {
      ok: false,
      message: "Unable to mark notifications as read right now.",
    };
  }

  return {
    ok: true,
    message:
      updatedCount > 0
        ? `Marked ${updatedCount} ${updatedCount === 1 ? "notification" : "notifications"} as read.`
        : "All notifications are already read.",
    data: { markedCount: updatedCount },
  };
}
