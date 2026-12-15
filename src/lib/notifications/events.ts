import type { AdminVerificationDecision, ReportModerationTargetStatus } from "@/lib/admin/constants";
import type {
  NotificationEntityType,
  NotificationType,
} from "@/lib/notifications/constants";
import { isValidNotificationUuid } from "@/lib/notifications/validation";

export interface NotificationInsertPayload {
  user_id: string;
  type: NotificationType;
  title: string;
  body: string;
  entity_type: NotificationEntityType | null;
  entity_id: string | null;
}

export interface NotificationEmitOutcome {
  emitted: boolean;
  reason?:
    | "inserted"
    | "invalid_input"
    | "invalid_recipient"
    | "entity_not_found"
    | "missing_reporter"
    | "not_granted"
    | "coalesced_existing_unread"
    | "emit_error";
}

export interface NotificationEmitGateway {
  findPropertyOwner: (propertyId: string) => Promise<{
    ownerId: string;
    title: string;
  } | null>;
  findConversationParticipants: (conversationId: string) => Promise<{
    seekerId: string;
    ownerId: string;
    propertyTitle: string | null;
  } | null>;
  hasUnreadConversationNotification: (
    recipientId: string,
    conversationId: string
  ) => Promise<boolean>;
  findReportReporter: (reportId: string) => Promise<{
    reporterId: string | null;
  } | null>;
  findSupportTicketOwner?: (ticketId: string) => Promise<{
    senderId: string;
    senderRole: string;
    subject: string;
  } | null>;
  insertNotification: (
    payload: NotificationInsertPayload
  ) => Promise<{ errorMessage: string | null }>;
}

function sanitizeDisplayLabel(rawTitle: string | null | undefined, fallback: string): string {
  const cleaned = typeof rawTitle === "string" ? rawTitle.replace(/\s+/g, " ").trim() : "";
  if (!cleaned) return fallback;
  return cleaned.length > 90 ? `${cleaned.slice(0, 87)}...` : cleaned;
}

/**
 * Emits `inquiry_received` to the property owner strictly for newly created inquiries.
 */
export async function emitNewInquiryNotification(
  params: {
    propertyId: string;
    seekerId: string;
    conversationId: string;
    created: boolean;
    reusedExisting: boolean;
  },
  gateway: NotificationEmitGateway
): Promise<NotificationEmitOutcome> {
  if (!params.created || params.reusedExisting) {
    return { emitted: false, reason: "invalid_input" };
  }

  if (
    !isValidNotificationUuid(params.propertyId) ||
    !isValidNotificationUuid(params.seekerId) ||
    !isValidNotificationUuid(params.conversationId)
  ) {
    return { emitted: false, reason: "invalid_input" };
  }

  const property = await gateway.findPropertyOwner(params.propertyId);
  if (!property) {
    return { emitted: false, reason: "entity_not_found" };
  }

  if (
    !isValidNotificationUuid(property.ownerId) ||
    property.ownerId.toLowerCase() === params.seekerId.toLowerCase()
  ) {
    return { emitted: false, reason: "invalid_recipient" };
  }

  const safeTitle = sanitizeDisplayLabel(property.title, "your listing");
  const { errorMessage } = await gateway.insertNotification({
    user_id: property.ownerId,
    type: "inquiry_received",
    title: "New inquiry received",
    body: `A stay seeker sent a new inquiry for "${safeTitle}".`,
    entity_type: "conversation",
    entity_id: params.conversationId,
  });

  if (errorMessage) {
    return { emitted: false, reason: "emit_error" };
  }

  return { emitted: true, reason: "inserted" };
}

/**
 * Emits `message_received` to the other conversation participant (never the sender),
 * with best-effort unread coalescing per (recipient, conversation).
 *
 * Concurrency note: Without a database partial unique index on
 * `(user_id, type, entity_id) WHERE is_read = false`, this check-then-insert is
 * best-effort and concurrent parallel sends can still create two unread rows.
 */
export async function emitNewMessageNotification(
  params: {
    conversationId: string;
    senderId: string;
  },
  gateway: NotificationEmitGateway
): Promise<NotificationEmitOutcome> {
  if (
    !isValidNotificationUuid(params.conversationId) ||
    !isValidNotificationUuid(params.senderId)
  ) {
    return { emitted: false, reason: "invalid_input" };
  }

  const conversation = await gateway.findConversationParticipants(
    params.conversationId
  );
  if (!conversation) {
    return { emitted: false, reason: "entity_not_found" };
  }

  const normalizedSender = params.senderId.toLowerCase();
  const normalizedSeeker = conversation.seekerId.toLowerCase();
  const normalizedOwner = conversation.ownerId.toLowerCase();

  let recipientId: string | null = null;
  let title = "New message received";
  const safeProperty = sanitizeDisplayLabel(
    conversation.propertyTitle,
    "your stay inquiry"
  );
  let body = `You have a new unread message regarding "${safeProperty}".`;

  if (normalizedSender === normalizedSeeker) {
    recipientId = conversation.ownerId;
    title = "New seeker message";
    body = `A seeker replied in your conversation about "${safeProperty}".`;
  } else if (normalizedSender === normalizedOwner) {
    recipientId = conversation.seekerId;
    title = "New reply from host";
    body = `The host replied in your conversation about "${safeProperty}".`;
  }

  if (
    !recipientId ||
    !isValidNotificationUuid(recipientId) ||
    recipientId.toLowerCase() === normalizedSender
  ) {
    return { emitted: false, reason: "invalid_recipient" };
  }

  const hasUnread = await gateway.hasUnreadConversationNotification(
    recipientId,
    params.conversationId
  );
  if (hasUnread) {
    return { emitted: false, reason: "coalesced_existing_unread" };
  }

  const { errorMessage } = await gateway.insertNotification({
    user_id: recipientId,
    type: "message_received",
    title,
    body,
    entity_type: "conversation",
    entity_id: params.conversationId,
  });

  if (errorMessage) {
    return { emitted: false, reason: "emit_error" };
  }

  return { emitted: true, reason: "inserted" };
}

/**
 * Emits `listing_approved`, `listing_rejected`, or `listing_suspended` to the
 * property owner after an Admin verification decision, excluding internal notes.
 */
export async function emitListingVerificationNotification(
  params: {
    propertyId: string;
    decision: AdminVerificationDecision;
  },
  gateway: NotificationEmitGateway
): Promise<NotificationEmitOutcome> {
  if (!isValidNotificationUuid(params.propertyId)) {
    return { emitted: false, reason: "invalid_input" };
  }

  const property = await gateway.findPropertyOwner(params.propertyId);
  if (!property || !isValidNotificationUuid(property.ownerId)) {
    return { emitted: false, reason: "entity_not_found" };
  }

  const safeTitle = sanitizeDisplayLabel(property.title, "your listing");

  let type: NotificationType;
  let title: string;
  let body: string;

  switch (params.decision) {
    case "approved":
      type = "listing_approved";
      title = "Listing approved and verified";
      body = `Your listing "${safeTitle}" passed verification and is eligible for public discovery when rooms are available.`;
      break;
    case "rejected":
      type = "listing_rejected";
      title = "Listing verification not approved";
      body = `Your verification submission for "${safeTitle}" was not approved. Review your property details and resubmit when ready.`;
      break;
    case "changes_requested":
      type = "listing_rejected";
      title = "Listing verification requires updates";
      body = `Updates were requested for "${safeTitle}" before approval. Please update your property details and resubmit.`;
      break;
    case "suspended":
      type = "listing_suspended";
      title = "Listing suspended";
      body = `Your listing "${safeTitle}" has been suspended and removed from public search.`;
      break;
  }

  const { errorMessage } = await gateway.insertNotification({
    user_id: property.ownerId,
    type,
    title,
    body,
    entity_type: "property",
    entity_id: params.propertyId,
  });

  if (errorMessage) {
    return { emitted: false, reason: "emit_error" };
  }

  return { emitted: true, reason: "inserted" };
}

/**
 * Emits `listing_suspended` to the property owner strictly after Admin lifecycle suspension.
 */
export async function emitListingSuspendedNotification(
  params: {
    propertyId: string;
    operation: string;
  },
  gateway: NotificationEmitGateway
): Promise<NotificationEmitOutcome> {
  if (params.operation !== "suspend" || !isValidNotificationUuid(params.propertyId)) {
    return { emitted: false, reason: "invalid_input" };
  }

  const property = await gateway.findPropertyOwner(params.propertyId);
  if (!property || !isValidNotificationUuid(property.ownerId)) {
    return { emitted: false, reason: "entity_not_found" };
  }

  const safeTitle = sanitizeDisplayLabel(property.title, "your listing");
  const { errorMessage } = await gateway.insertNotification({
    user_id: property.ownerId,
    type: "listing_suspended",
    title: "Listing suspended",
    body: `Your listing "${safeTitle}" has been suspended and is no longer visible in public search.`,
    entity_type: "property",
    entity_id: params.propertyId,
  });

  if (errorMessage) {
    return { emitted: false, reason: "emit_error" };
  }

  return { emitted: true, reason: "inserted" };
}

/**
 * Emits `report_update` to the report author on moderation transitions, skipping
 * missing reporter IDs and never exposing internal Admin notes or reporter PII.
 */
export async function emitReportModerationNotification(
  params: {
    reportId: string;
    status: ReportModerationTargetStatus;
  },
  gateway: NotificationEmitGateway
): Promise<NotificationEmitOutcome> {
  if (!isValidNotificationUuid(params.reportId)) {
    return { emitted: false, reason: "invalid_input" };
  }

  if (
    params.status !== "under_review" &&
    params.status !== "resolved" &&
    params.status !== "dismissed"
  ) {
    return { emitted: false, reason: "invalid_input" };
  }

  const report = await gateway.findReportReporter(params.reportId);
  if (!report) {
    return { emitted: false, reason: "entity_not_found" };
  }

  if (!report.reporterId || !isValidNotificationUuid(report.reporterId)) {
    return { emitted: false, reason: "missing_reporter" };
  }

  let title = "Report status updated";
  let body = "Your listing report status has been updated.";

  if (params.status === "under_review") {
    title = "Report under review";
    body =
      "Your listing report is currently under review by the HostelHelp moderation team.";
  } else if (params.status === "resolved") {
    title = "Report moderation completed";
    body =
      "Moderation review for your listing report has concluded and appropriate action was taken.";
  } else if (params.status === "dismissed") {
    title = "Report reviewed and closed";
    body =
      "Your listing report has been reviewed and closed with no further action required.";
  }

  const { errorMessage } = await gateway.insertNotification({
    user_id: report.reporterId,
    type: "report_update",
    title,
    body,
    entity_type: "report",
    entity_id: params.reportId,
  });

  if (errorMessage) {
    return { emitted: false, reason: "emit_error" };
  }

  return { emitted: true, reason: "inserted" };
}

/**
 * Emits a `system` notification to an Owner only when Verified Host status is granted.
 */
export async function emitOwnerVerificationGrantedNotification(
  params: {
    ownerId: string;
    isVerifiedOwner: boolean;
  },
  gateway: NotificationEmitGateway
): Promise<NotificationEmitOutcome> {
  if (!params.isVerifiedOwner) {
    return { emitted: false, reason: "not_granted" };
  }

  if (!isValidNotificationUuid(params.ownerId)) {
    return { emitted: false, reason: "invalid_input" };
  }

  const { errorMessage } = await gateway.insertNotification({
    user_id: params.ownerId,
    type: "system",
    title: "Verified Host status granted",
    body: "Your HostelHelp Owner account now carries the Verified Host badge across your approved listings.",
    entity_type: null,
    entity_id: null,
  });

  if (errorMessage) {
    return { emitted: false, reason: "emit_error" };
  }

  return { emitted: true, reason: "inserted" };
}


/**
 * Emits a `system` notification strictly to the authoritative support ticket
 * owner when an administrator replies or updates ticket status.
 * Never trusts client-provided recipients or leaks internal admin metadata.
 */
export async function emitSupportTicketUpdateNotification(
  params: {
    ticketId: string;
    kind: "admin_reply" | "status_in_progress" | "status_resolved";
  },
  gateway: NotificationEmitGateway
): Promise<NotificationEmitOutcome> {
  if (!isValidNotificationUuid(params.ticketId)) {
    return { emitted: false, reason: "invalid_input" };
  }

  if (!gateway.findSupportTicketOwner) {
    return { emitted: false, reason: "entity_not_found" };
  }

  const ticket = await gateway.findSupportTicketOwner(params.ticketId);
  if (!ticket) {
    return { emitted: false, reason: "entity_not_found" };
  }

  if (
    !isValidNotificationUuid(ticket.senderId) ||
    (ticket.senderRole !== "seeker" && ticket.senderRole !== "owner")
  ) {
    return { emitted: false, reason: "invalid_recipient" };
  }

  const safeSubject = sanitizeDisplayLabel(ticket.subject, "your support query");

  let title = "Support update";
  let body = `Your support request "${safeSubject}" was updated.`;

  if (params.kind === "admin_reply") {
    title = "New reply from HostelHelp Support";
    body = `HostelHelp Support replied to "${safeSubject}".`;
  } else if (params.kind === "status_in_progress") {
    title = "Support request in progress";
    body = `Your support request "${safeSubject}" is now marked In Progress.`;
  } else if (params.kind === "status_resolved") {
    title = "Support request marked resolved";
    body = `Your support request "${safeSubject}" was marked Resolved. You can reply to reopen it if you still need help.`;
  }

  const { errorMessage } = await gateway.insertNotification({
    user_id: ticket.senderId,
    type: "system",
    title,
    body,
    entity_type: "support_ticket",
    entity_id: params.ticketId,
  });

  if (errorMessage) {
    return { emitted: false, reason: "emit_error" };
  }

  return { emitted: true, reason: "inserted" };
}
