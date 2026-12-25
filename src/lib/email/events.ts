import "server-only";

import type { AdminVerificationDecision } from "@/lib/admin/constants";
import type { AdminPropertyModerationOperation } from "@/lib/admin/property-moderation-service";
import { getDashboardPathForRole } from "@/lib/auth/session";
import {
  getConfiguredAdminEmail,
  resolveEmailAppBaseUrl,
} from "@/lib/email/config";
import { sendIdempotentEmail } from "@/lib/email/mailer";
import {
  buildInquiryConfirmationSeekerEmail,
  buildNewInquiryOwnerEmail,
  buildNewMessageEmail,
  buildPropertyApprovedEmail,
  buildPropertyModerationStatusEmail,
  buildPropertyRejectedEmail,
  buildPropertySubmittedAdminEmail,
  buildPropertySubmittedOwnerEmail,
  buildSupportReplyUserEmail,
  buildSupportTicketAdminEmail,
  buildWelcomeEmail,
} from "@/lib/email/templates";
import { SUPPORT_CATEGORY_META, type SupportCategory } from "@/lib/support/constants";
import { createAdminClient } from "@/lib/supabase/admin";
import type { UserRole } from "@/types/accommodation";

async function safeExecuteEmailTask(
  taskName: string,
  fn: () => Promise<void>
): Promise<void> {
  try {
    await fn();
  } catch {
    console.error("[email] Unable to prepare email task", { taskName });
  }
}

/**
 * Sends a single idempotent welcome email after email confirmation completes.
 */
export async function sendVerifiedWelcomeEmail(params: {
  userId: string;
  email: string;
  fullName: string;
  role: UserRole;
  origin?: string;
}): Promise<void> {
  if (params.role !== "seeker" && params.role !== "owner") {
    return;
  }

  const baseUrl = (params.origin || resolveEmailAppBaseUrl()).replace(/\/+$/, "");
  const dashboardUrl = `${baseUrl}${getDashboardPathForRole(params.role)}`;

  await safeExecuteEmailTask("welcome_email", async () => {
    await sendIdempotentEmail({
      idempotencyKey: `welcome:${params.userId}`,
      eventType: "welcome",
      to: params.email,
      template: buildWelcomeEmail({
        fullName: params.fullName,
        role: params.role as "seeker" | "owner",
        dashboardUrl,
      }),
    });
  });
}

/**
 * Sends both the Owner alert and Seeker confirmation for a newly created inquiry.
 */
export async function sendInquiryCreatedEmails(params: {
  inquiryId: string;
  conversationId: string;
  propertyId: string;
  roomOptionId: string | null;
  seekerId: string;
  seekerEmail: string;
  seekerFullName: string;
  seekerDisplayName: string;
  occupantCount: number;
  preferredMoveInDate: string | null;
}): Promise<void> {
  await safeExecuteEmailTask("inquiry_created_emails", async () => {
    const adminClient = createAdminClient();
    const { data: prop } = await adminClient
      .from("properties")
      .select("title, locality, owner_id")
      .eq("id", params.propertyId)
      .maybeSingle();

    if (!prop) return;

    const ownerId = prop.owner_id as string;
    const propertyTitle = (prop.title as string) || "HostelHelp Listing";
    const locality = (prop.locality as string) || "Gujarat";

    const [ownerRes, roomRes] = await Promise.all([
      adminClient
        .from("profiles")
        .select("email, full_name")
        .eq("id", ownerId)
        .maybeSingle(),
      params.roomOptionId
        ? adminClient
            .from("room_options")
            .select("label")
            .eq("id", params.roomOptionId)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

    const roomLabel = (roomRes.data?.label as string | undefined) ?? null;
    const baseUrl = resolveEmailAppBaseUrl();

    await Promise.all([
      ownerRes.data?.email && ownerId !== params.seekerId
        ? sendIdempotentEmail({
            idempotencyKey: `inquiry_owner:${params.inquiryId}`,
            eventType: "inquiry_received_owner",
            cover: { propertyId: params.propertyId, audience: "owner" },
            to: ownerRes.data.email as string,
            template: buildNewInquiryOwnerEmail({
              ownerName: (ownerRes.data.full_name as string) || "Host",
              propertyTitle,
              locality,
              roomLabel,
              occupantCount: params.occupantCount,
              preferredMoveInDate: params.preferredMoveInDate,
              seekerDisplayName: params.seekerDisplayName,
              conversationUrl: `${baseUrl}/owner/inquiries/${params.conversationId}`,
            }),
          })
        : Promise.resolve(),
      sendIdempotentEmail({
        idempotencyKey: `inquiry_seeker:${params.inquiryId}`,
        eventType: "inquiry_confirmation_seeker",
        cover: { propertyId: params.propertyId, audience: "public" },
        to: params.seekerEmail,
        template: buildInquiryConfirmationSeekerEmail({
          seekerName: params.seekerFullName,
          propertyTitle,
          locality,
          roomLabel,
          occupantCount: params.occupantCount,
          preferredMoveInDate: params.preferredMoveInDate,
          conversationUrl: `${baseUrl}/dashboard/inquiries/${params.conversationId}`,
        }),
      }),
    ]);
  });
}

/**
 * Emails the opposite conversation participant when a new message arrives, skipping
 * the sender and honoring coalescing when an unread notification already exists.
 */
export async function sendConversationMessageEmail(params: {
  messageId: string;
  conversationId: string;
  senderId: string;
  coalescedUnread: boolean;
}): Promise<void> {
  if (params.coalescedUnread) {
    return;
  }

  await safeExecuteEmailTask("conversation_message_email", async () => {
    const adminClient = createAdminClient();
    const { data: conv } = await adminClient
      .from("conversations")
      .select("seeker_id, owner_id, property_id")
      .eq("id", params.conversationId)
      .maybeSingle();

    if (!conv) return;

    const normalizedSender = params.senderId.toLowerCase();
    const seekerId = String(conv.seeker_id);
    const ownerId = String(conv.owner_id);

    let recipientId: string | null = null;
    let recipientPortalBase = "/dashboard/inquiries";
    let senderRoleLabel: "Stay Seeker" | "Property Host" = "Stay Seeker";

    if (normalizedSender === seekerId.toLowerCase()) {
      recipientId = ownerId;
      recipientPortalBase = "/owner/inquiries";
      senderRoleLabel = "Stay Seeker";
    } else if (normalizedSender === ownerId.toLowerCase()) {
      recipientId = seekerId;
      recipientPortalBase = "/dashboard/inquiries";
      senderRoleLabel = "Property Host";
    }

    if (!recipientId || recipientId.toLowerCase() === normalizedSender) {
      return;
    }

    const [recipientRes, propRes] = await Promise.all([
      adminClient
        .from("profiles")
        .select("email, full_name, is_active, deleted_at")
        .eq("id", recipientId)
        .maybeSingle(),
      conv.property_id
        ? adminClient
            .from("properties")
            .select("title")
            .eq("id", conv.property_id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

    const recipient = recipientRes.data;
    if (
      !recipient ||
      !recipient.email ||
      !recipient.is_active ||
      recipient.deleted_at !== null
    ) {
      return;
    }

    const propertyTitle =
      (propRes.data?.title as string | undefined) ?? "your stay inquiry";
    const baseUrl = resolveEmailAppBaseUrl();

    await sendIdempotentEmail({
      idempotencyKey: `message_email:${params.messageId}`,
      eventType: "message_received",
      to: recipient.email as string,
      template: buildNewMessageEmail({
        recipientName: (recipient.full_name as string) || "there",
        senderRoleLabel,
        propertyTitle,
        conversationUrl: `${baseUrl}${recipientPortalBase}/${params.conversationId}`,
      }),
    });
  });
}

/**
 * Notifies both the Owner (submission confirmation) and configured ADMIN_EMAIL
 * when a property is submitted for Admin verification.
 */
export async function sendPropertySubmittedEmails(params: {
  propertyId: string;
  verificationRecordId: string;
  ownerEmail: string;
  ownerFullName: string;
  hostDisplayName: string;
}): Promise<void> {
  await safeExecuteEmailTask("property_submitted_emails", async () => {
    const adminClient = createAdminClient();
    const { data: prop } = await adminClient
      .from("properties")
      .select("title, locality")
      .eq("id", params.propertyId)
      .maybeSingle();

    const propertyTitle = (prop?.title as string | undefined) ?? "Property Listing";
    const locality = (prop?.locality as string | undefined) ?? "Gujarat";
    const baseUrl = resolveEmailAppBaseUrl();
    const adminEmail = getConfiguredAdminEmail();

    await Promise.all([
      sendIdempotentEmail({
        idempotencyKey: `property_submitted_owner:${params.verificationRecordId}`,
        eventType: "property_submitted_owner",
        cover: { propertyId: params.propertyId, audience: "owner" },
        to: params.ownerEmail,
        template: buildPropertySubmittedOwnerEmail({
          ownerName: params.ownerFullName,
          propertyTitle,
          locality,
          ownerPropertyUrl: `${baseUrl}/owner/properties/${params.propertyId}`,
        }),
      }),
      adminEmail
        ? sendIdempotentEmail({
            idempotencyKey: `property_submitted_admin:${params.verificationRecordId}`,
            eventType: "property_submitted_admin",
            cover: { propertyId: params.propertyId, audience: "admin" },
            to: adminEmail,
            template: buildPropertySubmittedAdminEmail({
              propertyTitle,
              locality,
              hostDisplayName: params.hostDisplayName,
              adminReviewUrl: `${baseUrl}/admin/verifications/${params.propertyId}`,
            }),
          })
        : Promise.resolve(),
    ]);
  });
}

/**
 * Notifies the property Owner when Admin approves, rejects, requests changes,
 * or suspends via the verification review workflow.
 */
export async function sendPropertyVerificationOutcomeEmail(params: {
  verificationId: string;
  propertyId: string;
  decision: AdminVerificationDecision;
  reviewNotes: string | null;
}): Promise<void> {
  await safeExecuteEmailTask("property_verification_outcome_email", async () => {
    const adminClient = createAdminClient();
    const { data: prop } = await adminClient
      .from("properties")
      .select("owner_id, title, locality")
      .eq("id", params.propertyId)
      .maybeSingle();

    if (!prop?.owner_id) return;

    const { data: owner } = await adminClient
      .from("profiles")
      .select("email, full_name, is_active, deleted_at")
      .eq("id", prop.owner_id)
      .maybeSingle();

    if (!owner?.email || !owner.is_active || owner.deleted_at !== null) {
      return;
    }

    const ownerName = (owner.full_name as string) || "Host";
    const propertyTitle = (prop.title as string) || "Your Property";
    const locality = (prop.locality as string) || "Gujarat";
    const baseUrl = resolveEmailAppBaseUrl();
    const ownerPropertyUrl = `${baseUrl}/owner/properties/${params.propertyId}`;
    const idempotencyKey = `property_review:${params.verificationId}:${params.decision}`;

    if (params.decision === "approved") {
      await sendIdempotentEmail({
        idempotencyKey,
        eventType: "property_approved",
        cover: { propertyId: params.propertyId, audience: "owner" },
        to: owner.email as string,
        template: buildPropertyApprovedEmail({
          ownerName,
          propertyTitle,
          locality,
          ownerPropertyUrl,
        }),
      });
      return;
    }

    if (
      params.decision === "rejected" ||
      params.decision === "changes_requested"
    ) {
      await sendIdempotentEmail({
        idempotencyKey,
        eventType: "property_rejected",
        cover: { propertyId: params.propertyId, audience: "owner" },
        to: owner.email as string,
        template: buildPropertyRejectedEmail({
          ownerName,
          propertyTitle,
          locality,
          reason: params.reviewNotes,
          isChangesRequested: params.decision === "changes_requested",
          ownerPropertyUrl,
        }),
      });
      return;
    }

    await sendIdempotentEmail({
      idempotencyKey,
      eventType: "property_suspended",
      cover: { propertyId: params.propertyId, audience: "owner" },
      to: owner.email as string,
      template: buildPropertyModerationStatusEmail({
        ownerName,
        propertyTitle,
        locality,
        badge: "Listing Suspended",
        heading: "Your property listing was suspended",
        statusLabel: "Suspended",
        explanation:
          "An administrator suspended this listing and removed it from public discovery.",
        reason: params.reviewNotes,
        ownerPropertyUrl,
      }),
    });
  });
}

/**
 * Notifies the property Owner when an Admin suspends or updates lifecycle status
 * from Property Management moderation controls.
 */
export async function sendPropertyLifecycleStatusEmail(params: {
  propertyId: string;
  operation: AdminPropertyModerationOperation;
  reason?: string | null;
  updatedAt: string;
}): Promise<void> {
  await safeExecuteEmailTask("property_lifecycle_status_email", async () => {
    const adminClient = createAdminClient();
    const { data: prop } = await adminClient
      .from("properties")
      .select("owner_id, title, locality")
      .eq("id", params.propertyId)
      .maybeSingle();

    if (!prop?.owner_id) return;

    const { data: owner } = await adminClient
      .from("profiles")
      .select("email, full_name, is_active, deleted_at")
      .eq("id", prop.owner_id)
      .maybeSingle();

    if (!owner?.email || !owner.is_active || owner.deleted_at !== null) {
      return;
    }

    const ownerName = (owner.full_name as string) || "Host";
    const propertyTitle = (prop.title as string) || "Your Property";
    const locality = (prop.locality as string) || "Gujarat";
    const baseUrl = resolveEmailAppBaseUrl();
    const ownerPropertyUrl = `${baseUrl}/owner/properties/${params.propertyId}`;

    let badge = "Listing Status Updated";
    let heading = "Listing status updated by moderation";
    let statusLabel = "Updated";
    let explanation =
      "An administrator updated the moderation state of your HostelHelp listing.";

    switch (params.operation) {
      case "suspend":
        badge = "Listing Suspended";
        heading = "Your property listing has been suspended";
        statusLabel = "Suspended";
        explanation =
          "An administrator suspended this listing and turned off public availability. It is currently hidden from stay seekers.";
        break;
      case "pause_availability":
        badge = "Listing Paused";
        heading = "Listing availability paused by moderation";
        statusLabel = "Temporarily Unavailable";
        explanation =
          "An administrator paused public availability for this listing so it no longer appears in search.";
        break;
      case "resume_availability":
        badge = "Listing Resumed";
        heading = "Listing availability resumed";
        statusLabel = "Accepting Inquiries";
        explanation =
          "An administrator resumed availability for your approved listing. It can now appear in search when available beds > 0.";
        break;
      case "archive":
        badge = "Listing Archived";
        heading = "Your property listing was archived";
        statusLabel = "Archived";
        explanation =
          "An administrator archived this listing and removed it from active public listings.";
        break;
      case "restore":
        badge = "Listing Restored";
        heading = "Your archived listing was restored";
        statusLabel = "Restored";
        explanation =
          "An administrator restored your listing from archive. Check its status and room availability in your Owner Portal.";
        break;
    }

    await sendIdempotentEmail({
      idempotencyKey: `property_lifecycle:${params.propertyId}:${params.operation}:${params.updatedAt}`,
      eventType: `property_${params.operation}`,
      cover: { propertyId: params.propertyId, audience: "owner" },
      to: owner.email as string,
      template: buildPropertyModerationStatusEmail({
        ownerName,
        propertyTitle,
        locality,
        badge,
        heading,
        statusLabel,
        explanation,
        reason: params.reason ?? null,
        ownerPropertyUrl,
      }),
    });
  });
}

function truncateEmailPreview(raw: string): string {
  const cleaned = raw.replace(/\s+/g, " ").trim();
  return cleaned.length > 240 ? `${cleaned.slice(0, 237)}...` : cleaned;
}

/**
 * Alerts the configured ADMIN_EMAIL when a Seeker or Owner submits a Contact Us support ticket.
 */
export async function sendSupportTicketSubmittedAdminEmail(params: {
  ticketId: string;
  senderName: string;
  senderRole: "seeker" | "owner";
  category: SupportCategory;
  subject: string;
  message: string;
}): Promise<void> {
  await safeExecuteEmailTask("support_ticket_admin_email", async () => {
    const adminEmail = getConfiguredAdminEmail();
    if (!adminEmail) return;

    const baseUrl = resolveEmailAppBaseUrl();
    const categoryLabel = SUPPORT_CATEGORY_META[params.category]?.label ?? "Support";
    const senderRoleLabel =
      params.senderRole === "owner" ? "Property Owner" : "Stay Seeker";

    await sendIdempotentEmail({
      idempotencyKey: `support_ticket_admin:${params.ticketId}`,
      eventType: "support_ticket_submitted_admin",
      to: adminEmail,
      template: buildSupportTicketAdminEmail({
        senderName: params.senderName,
        senderRoleLabel,
        categoryLabel,
        subject: params.subject,
        messagePreview: truncateEmailPreview(params.message),
        adminTicketUrl: `${baseUrl}/admin/support/${params.ticketId}`,
      }),
    });
  });
}

/**
 * Emails the ticket sender (Seeker or Owner) when an Admin replies in their support conversation.
 */
export async function sendSupportAdminReplyEmail(params: {
  ticketId: string;
  messageId: string;
  replyBody: string;
}): Promise<void> {
  await safeExecuteEmailTask("support_admin_reply_email", async () => {
    const adminClient = createAdminClient();
    const { data: ticket } = await adminClient
      .from("support_tickets")
      .select("sender_id, sender_role, category, subject")
      .eq("id", params.ticketId)
      .maybeSingle();

    if (!ticket?.sender_id) return;

    const { data: recipient } = await adminClient
      .from("profiles")
      .select("email, full_name, is_active, deleted_at")
      .eq("id", ticket.sender_id)
      .maybeSingle();

    if (
      !recipient?.email ||
      !recipient.is_active ||
      recipient.deleted_at !== null
    ) {
      return;
    }

    const baseUrl = resolveEmailAppBaseUrl();
    const roleBase =
      ticket.sender_role === "owner" ? "/owner/support" : "/dashboard/support";
    const category = ticket.category as SupportCategory;
    const categoryLabel = SUPPORT_CATEGORY_META[category]?.label ?? "Support";

    await sendIdempotentEmail({
      idempotencyKey: `support_admin_reply:${params.messageId}`,
      eventType: "support_admin_reply",
      to: recipient.email as string,
      template: buildSupportReplyUserEmail({
        recipientName: (recipient.full_name as string) || "there",
        categoryLabel,
        subject: String(ticket.subject ?? "Support Request"),
        replyPreview: truncateEmailPreview(params.replyBody),
        ticketUrl: `${baseUrl}${roleBase}/${params.ticketId}`,
      }),
    });
  });
}
