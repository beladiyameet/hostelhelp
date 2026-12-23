import {
  DEFAULT_NOTIFICATIONS_PAGE_SIZE,
  MAX_NOTIFICATIONS_PAGE_SIZE,
  NOTIFICATION_ENTITY_TYPES,
  NOTIFICATION_TYPES,
  type NotificationEntityType,
  type NotificationType,
} from "@/lib/notifications/constants";
import type { UserRole } from "@/types/accommodation";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const NOTIFICATION_TYPE_SET: ReadonlySet<string> = new Set(NOTIFICATION_TYPES);
const NOTIFICATION_ENTITY_TYPE_SET: ReadonlySet<string> = new Set(
  NOTIFICATION_ENTITY_TYPES
);

export function isValidNotificationUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_REGEX.test(value.trim());
}

/**
 * Validates and normalizes a notification UUID for mark-read mutations.
 */
export function validateNotificationIdInput(
  rawId: unknown
): { valid: true; notificationId: string } | { valid: false; message: string } {
  const value = typeof rawId === "string" ? rawId.trim() : "";
  if (!UUID_REGEX.test(value)) {
    return {
      valid: false,
      message: "Invalid notification identifier.",
    };
  }

  return {
    valid: true,
    notificationId: value.toLowerCase(),
  };
}

/**
 * Clamps notification feed pagination parameters to safe bounded limits.
 */
export function normalizeNotificationPagination(input?: {
  page?: unknown;
  limit?: unknown;
}): { page: number; limit: number; from: number; to: number } {
  const rawPage = Number(input?.page ?? 1);
  const rawLimit = Number(input?.limit ?? DEFAULT_NOTIFICATIONS_PAGE_SIZE);

  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const limit =
    Number.isFinite(rawLimit) && rawLimit >= 1
      ? Math.min(Math.floor(rawLimit), MAX_NOTIFICATIONS_PAGE_SIZE)
      : DEFAULT_NOTIFICATIONS_PAGE_SIZE;

  const from = (page - 1) * limit;
  const to = from + limit - 1;

  return { page, limit, from, to };
}

export function isSupportedNotificationType(
  value: unknown
): value is NotificationType {
  return typeof value === "string" && NOTIFICATION_TYPE_SET.has(value);
}

export function isSupportedEntityType(
  value: unknown
): value is NotificationEntityType {
  return typeof value === "string" && NOTIFICATION_ENTITY_TYPE_SET.has(value);
}

export interface NotificationLinkContext {
  viewerRole: UserRole;
  type: NotificationType;
  entityType: NotificationEntityType | null;
  entityId: string | null;
  /**
   * Indicates whether the referenced entity still exists and is accessible to
   * this recipient. Defaults to true when omitted.
   */
  isEntityAccessible?: boolean;
}

/**
 * Derives a role-safe, relative in-app destination purely from validated
 * notification metadata. Never constructs /admin/* links for Seekers or Owners,
 * never reads untrusted URLs, and returns null when an entity is unavailable.
 */
export function resolveNotificationHref(
  ctx: NotificationLinkContext
): string | null {
  const { viewerRole, type, entityType, entityId } = ctx;
  const accessible = ctx.isEntityAccessible ?? true;

  if (viewerRole !== "seeker" && viewerRole !== "owner") {
    return null;
  }

  const normalizedEntityId =
    entityId && UUID_REGEX.test(entityId.trim())
      ? entityId.trim().toLowerCase()
      : null;

  if (!accessible) {
    return null;
  }

  switch (type) {
    case "inquiry_received": {
      if (viewerRole !== "owner") return null;
      if (entityType === "conversation" && normalizedEntityId) {
        return `/owner/inquiries/${normalizedEntityId}`;
      }
      if (entityType === "inquiry") {
        return "/owner/inquiries";
      }
      return "/owner/inquiries";
    }

    case "message_received": {
      if (entityType === "conversation" && normalizedEntityId) {
        return viewerRole === "owner"
          ? `/owner/inquiries/${normalizedEntityId}`
          : `/dashboard/inquiries/${normalizedEntityId}`;
      }
      return viewerRole === "owner"
        ? "/owner/inquiries"
        : "/dashboard/inquiries";
    }

    case "listing_approved":
    case "listing_rejected":
    case "listing_suspended": {
      if (viewerRole !== "owner") return null;
      if (entityType === "property" && normalizedEntityId) {
        return `/owner/properties/${normalizedEntityId}`;
      }
      return "/owner/properties";
    }

    case "report_update":
    case "price_drop":
    case "availability_alert": {
      if (viewerRole !== "seeker") return null;
      if (entityType === "property" && normalizedEntityId) {
        return `/properties/${normalizedEntityId}`;
      }
      return null;
    }

    case "visit_update":
    case "visit_reminder": {
      return viewerRole === "owner" ? "/owner/visits" : "/dashboard/visits";
    }

    case "review_pending":
      return null;
    case "review_decision":
    case "review_reply_published":
      return viewerRole === "seeker" ? "/dashboard/reviews" : null;
    case "review_published":
      return viewerRole === "owner" ? "/owner/reviews" : null;
    case "review_report_resolved":
      return null;

    case "low_availability": {
      if (viewerRole !== "owner") return null;
      if (entityType === "property" && normalizedEntityId) {
        return `/owner/properties/${normalizedEntityId}`;
      }
      return "/owner/analytics";
    }

    case "system": {
      if (viewerRole === "owner") {
        if (entityType === "support_ticket" && normalizedEntityId) {
          return `/owner/support/${normalizedEntityId}`;
        }
        if (entityType === "property" && normalizedEntityId) {
          return `/owner/properties/${normalizedEntityId}`;
        }
        return "/owner";
      }

      if (entityType === "support_ticket" && normalizedEntityId) {
        return `/dashboard/support/${normalizedEntityId}`;
      }
      if (entityType === "inquiry") {
        return "/dashboard/inquiries";
      }
      if (entityType === "conversation" && normalizedEntityId) {
        return `/dashboard/inquiries/${normalizedEntityId}`;
      }
      if (entityType === "property" && normalizedEntityId) {
        return `/properties/${normalizedEntityId}`;
      }
      return "/dashboard";
    }
  }
}
