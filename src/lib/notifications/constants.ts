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
  "review_pending",
  "review_decision",
  "review_published",
  "review_reply_published",
  "review_report_resolved",
  "low_availability",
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
  review_pending: "Review Moderation",
  review_decision: "Review Update",
  review_published: "New Property Review",
  review_reply_published: "Owner Review Reply",
  review_report_resolved: "Review Report Update",
  low_availability: "Low Availability",
  system: "Account Update",
};

export function getNotificationTypeLabel(type: NotificationType): string {
  return NOTIFICATION_TYPE_LABELS[type];
}

export const DEFAULT_NOTIFICATIONS_PAGE_SIZE = 20;
export const MAX_NOTIFICATIONS_PAGE_SIZE = 50;

export interface NotificationActionResult<T = undefined> {
  ok: boolean;
  message?: string;
  data?: T;
}
