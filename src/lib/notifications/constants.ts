export const NOTIFICATION_TYPES = [
  "inquiry_received",
  "message_received",
  "listing_approved",
  "listing_rejected",
  "listing_suspended",
  "report_update",
  "price_drop",
  "availability_alert",
  "visit_update",
  "visit_reminder",
  "system",
] as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const NOTIFICATION_ENTITY_TYPES = [
  "property",
  "room_option",
  "inquiry",
  "conversation",
  "verification_record",
  "report",
  "support_ticket",
] as const;

export type NotificationEntityType = (typeof NOTIFICATION_ENTITY_TYPES)[number];

export const NOTIFICATION_TYPE_LABELS: Record<NotificationType, string> = {
  inquiry_received: "New Inquiry",
  message_received: "New Message",
  listing_approved: "Listing Approved",
  listing_rejected: "Verification Update",
  listing_suspended: "Listing Suspended",
  report_update: "Report Update",
  price_drop: "Price Drop",
  availability_alert: "Availability Alert",
  visit_update: "Visit Update",
  visit_reminder: "Visit Reminder",
  system: "Account Update",
};

export const DEFAULT_NOTIFICATIONS_PAGE_SIZE = 20;
export const MAX_NOTIFICATIONS_PAGE_SIZE = 50;

export interface NotificationActionResult<T = undefined> {
  ok: boolean;
  message?: string;
  data?: T;
}
