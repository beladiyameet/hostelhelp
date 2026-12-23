import "server-only";
import { unread } from "@/lib/read-state";

import { cache } from "react";
import { getCurrentUser } from "@/lib/auth/session";
import {
  DEFAULT_NOTIFICATIONS_PAGE_SIZE,
  getNotificationTypeLabel,
  type NotificationEntityType,
  type NotificationType,
} from "@/lib/notifications/constants";
import {
  isSupportedEntityType,
  isSupportedNotificationType,
  normalizeNotificationPagination,
  resolveNotificationHref,
} from "@/lib/notifications/validation";
import { createClient } from "@/lib/supabase/server";

export interface NotificationFeedItem {
  id: string;
  type: NotificationType;
  typeLabel: string;
  title: string;
  body: string;
  entityType: NotificationEntityType | null;
  entityId: string | null;
  href: string | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface UserNotificationsPageResult {
  items: NotificationFeedItem[];
  unreadCount: number | null;
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasError: boolean;
}

/**
 * Per-request cached unread notification count for the authenticated Seeker or Owner.
 * Returns 0 cleanly for guests and Admin users without hitting the table unnecessarily.
 */
export const getUnreadNotificationCountResult = cache(async (): Promise<{ count: number; hasError: boolean }> => {
  const user = await getCurrentUser();
  if (!user || (user.role !== "seeker" && user.role !== "owner")) {
    return { count: 0, hasError: false };
  }

  const supabase = await createClient();
  const { count, error } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .eq("is_read", false);

  if (error) {
    console.error("Error loading unread notification count:", error.message);
    return { count: 0, hasError: true };
  }

  return { count: count ?? 0, hasError: false };
});

export async function getUnreadNotificationCount(): Promise<number | null> {
  return unread(await getUnreadNotificationCountResult());
}

/**
 * Loads bounded, newest-first notifications for the authenticated Seeker or Owner,
 * verifying referenced entity accessibility before attaching role-safe links.
 */
export async function getUserNotifications(options?: {
  page?: number;
  limit?: number;
}): Promise<UserNotificationsPageResult> {
  const pagination = normalizeNotificationPagination({
    page: options?.page,
    limit: options?.limit ?? DEFAULT_NOTIFICATIONS_PAGE_SIZE,
  });

  const user = await getCurrentUser();
  if (!user || (user.role !== "seeker" && user.role !== "owner")) {
    return {
      items: [],
      unreadCount: 0,
      totalCount: 0,
      page: pagination.page,
      pageSize: pagination.limit,
      totalPages: 0,
      hasError: false,
    };
  }

  const supabase = await createClient();

  const [feedRes, unreadCount] = await Promise.all([
    supabase
      .from("notifications")
      .select(
        "id, type, title, body, entity_type, entity_id, is_read, read_at, created_at",
        { count: "exact" }
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .range(pagination.from, pagination.to),
    getUnreadNotificationCount(),
  ]);

  if (feedRes.error) {
    console.error("Error loading user notifications:", feedRes.error.message);
    return {
      items: [],
      unreadCount,
      totalCount: 0,
      page: pagination.page,
      pageSize: pagination.limit,
      totalPages: 0,
      hasError: true,
    };
  }

  const rawRows = (feedRes.data ?? []) as Array<{
    id: string;
    type: string;
    title: string;
    body: string;
    entity_type: string | null;
    entity_id: string | null;
    is_read: boolean;
    read_at: string | null;
    created_at: string;
  }>;

  // Verify accessible entity IDs in bulk so unavailable properties/conversations omit links cleanly
  const conversationIds = new Set<string>();
  const ownerPropertyIds = new Set<string>();
  const publicPropertyIds = new Set<string>();
  const inquiryIds = new Set<string>();
  const supportTicketIds = new Set<string>();

  for (const row of rawRows) {
    if (!row.entity_id) continue;
    if (row.entity_type === "conversation") {
      conversationIds.add(row.entity_id);
    } else if (row.entity_type === "property") {
      if (user.role === "owner") {
        ownerPropertyIds.add(row.entity_id);
      } else {
        publicPropertyIds.add(row.entity_id);
      }
    } else if (row.entity_type === "inquiry") {
      inquiryIds.add(row.entity_id);
    } else if (row.entity_type === "support_ticket") {
      supportTicketIds.add(row.entity_id);
    }
  }

  const accessibleConversations = new Set<string>();
  const accessibleOwnerProperties = new Set<string>();
  const accessiblePublicProperties = new Set<string>();
  const accessibleInquiries = new Set<string>();
  const accessibleSupportTickets = new Set<string>();

  await Promise.all([
    conversationIds.size > 0
      ? supabase
          .from("conversations")
          .select("id")
          .in("id", Array.from(conversationIds))
          .then(({ data }) => {
            for (const c of data ?? []) {
              accessibleConversations.add(String(c.id).toLowerCase());
            }
          })
      : Promise.resolve(),
    ownerPropertyIds.size > 0
      ? supabase
          .from("properties")
          .select("id")
          .eq("owner_id", user.id)
          .in("id", Array.from(ownerPropertyIds))
          .then(({ data }) => {
            for (const p of data ?? []) {
              accessibleOwnerProperties.add(String(p.id).toLowerCase());
            }
          })
      : Promise.resolve(),
    publicPropertyIds.size > 0
      ? supabase
          .from("public_property_listings")
          .select("id")
          .in("id", Array.from(publicPropertyIds))
          .then(({ data }) => {
            for (const p of data ?? []) {
              accessiblePublicProperties.add(String(p.id).toLowerCase());
            }
          })
      : Promise.resolve(),
    inquiryIds.size > 0
      ? supabase
          .from("inquiries")
          .select("id")
          .in("id", Array.from(inquiryIds))
          .then(({ data }) => {
            for (const inq of data ?? []) {
              accessibleInquiries.add(String(inq.id).toLowerCase());
            }
          })
      : Promise.resolve(),
    supportTicketIds.size > 0
      ? supabase
          .from("support_tickets")
          .select("id")
          .eq("sender_id", user.id)
          .in("id", Array.from(supportTicketIds))
          .then(({ data }) => {
            for (const ticket of data ?? []) {
              accessibleSupportTickets.add(String(ticket.id).toLowerCase());
            }
          })
      : Promise.resolve(),
  ]);

  const items: NotificationFeedItem[] = rawRows.map((row) => {
    const safeType: NotificationType = isSupportedNotificationType(row.type)
      ? row.type
      : "system";
    const safeEntityType: NotificationEntityType | null =
      isSupportedEntityType(row.entity_type) ? row.entity_type : null;
    const normalizedId = row.entity_id ? row.entity_id.toLowerCase() : null;

    let isEntityAccessible = true;
    if (safeEntityType === "conversation") {
      isEntityAccessible = Boolean(
        normalizedId && accessibleConversations.has(normalizedId)
      );
    } else if (safeEntityType === "property") {
      isEntityAccessible = Boolean(
        normalizedId &&
          (user.role === "owner"
            ? accessibleOwnerProperties.has(normalizedId)
            : accessiblePublicProperties.has(normalizedId))
      );
    } else if (safeEntityType === "inquiry") {
      isEntityAccessible = Boolean(
        normalizedId && accessibleInquiries.has(normalizedId)
      );
    } else if (safeEntityType === "support_ticket") {
      isEntityAccessible = Boolean(
        normalizedId && accessibleSupportTickets.has(normalizedId)
      );
    }

    const href = resolveNotificationHref({
      viewerRole: user.role,
      type: safeType,
      entityType: safeEntityType,
      entityId: row.entity_id,
      isEntityAccessible,
    });

    return {
      id: row.id,
      typeLabel: getNotificationTypeLabel(safeType),
      type: safeType,
      title: row.title,
      body: row.body,
      entityType: safeEntityType,
      entityId: row.entity_id,
      href,
      isRead: Boolean(row.is_read),
      readAt: row.read_at ?? null,
      createdAt: row.created_at,
    };
  });

  const totalCount = feedRes.count ?? items.length;
  const totalPages =
    totalCount > 0 ? Math.ceil(totalCount / pagination.limit) : 0;

  return {
    items,
    unreadCount,
    totalCount,
    page: pagination.page,
    pageSize: pagination.limit,
    totalPages,
    hasError: false,
  };
}
