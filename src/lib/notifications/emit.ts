import "server-only";

import type {
  AdminVerificationDecision,
  ReportModerationTargetStatus,
} from "@/lib/admin/constants";
import {
  emitListingSuspendedNotification,
  emitListingVerificationNotification,
  emitNewInquiryNotification,
  emitNewMessageNotification,
  emitOwnerVerificationGrantedNotification,
  emitReportModerationNotification,
  type NotificationEmitGateway,
  type NotificationEmitOutcome,
} from "@/lib/notifications/events";
import { createAdminClient } from "@/lib/supabase/admin";

function createNotificationGateway(): NotificationEmitGateway {
  const adminClient = createAdminClient();

  return {
    findPropertyOwner: async (propertyId) => {
      const { data, error } = await adminClient
        .from("properties")
        .select("owner_id, title")
        .eq("id", propertyId)
        .maybeSingle();

      if (error || !data) return null;
      return {
        ownerId: data.owner_id as string,
        title: data.title as string,
      };
    },
    findConversationParticipants: async (conversationId) => {
      const { data: conv, error: convError } = await adminClient
        .from("conversations")
        .select("seeker_id, owner_id, property_id")
        .eq("id", conversationId)
        .maybeSingle();

      if (convError || !conv) return null;

      let propertyTitle: string | null = null;
      if (conv.property_id) {
        const { data: prop } = await adminClient
          .from("properties")
          .select("title")
          .eq("id", conv.property_id)
          .maybeSingle();
        propertyTitle = (prop?.title as string | undefined) ?? null;
      }

      return {
        seekerId: conv.seeker_id as string,
        ownerId: conv.owner_id as string,
        propertyTitle,
      };
    },
    hasUnreadConversationNotification: async (recipientId, conversationId) => {
      const { data, error } = await adminClient
        .from("notifications")
        .select("id")
        .eq("user_id", recipientId)
        .eq("type", "message_received")
        .eq("entity_type", "conversation")
        .eq("entity_id", conversationId)
        .eq("is_read", false)
        .limit(1)
        .maybeSingle();

      if (error) {
        return false;
      }
      return Boolean(data?.id);
    },
    findReportReporter: async (reportId) => {
      const { data, error } = await adminClient
        .from("reports")
        .select("reporter_id")
        .eq("id", reportId)
        .maybeSingle();

      if (error || !data) return null;
      return {
        reporterId: (data.reporter_id as string | null) ?? null,
      };
    },
    insertNotification: async (payload) => {
      const { error } = await adminClient.from("notifications").insert(payload);
      return {
        errorMessage: error ? error.message : null,
      };
    },
  };
}

/**
 * Runs secondary notification insertion safely so primary business operations
 * never fail or leak sensitive data if notification delivery encounters an error.
 */
async function safeRunNotification(
  eventName: string,
  runner: (gateway: NotificationEmitGateway) => Promise<NotificationEmitOutcome>
): Promise<NotificationEmitOutcome> {
  try {
    const gateway = createNotificationGateway();
    const outcome = await runner(gateway);
    if (outcome.reason === "emit_error") {
      console.error("[notifications] Insert failed for secondary event", {
        eventName,
      });
    }
    return outcome;
  } catch (err) {
    console.error("[notifications] Secondary emitter threw unexpectedly", {
      eventName,
      error: err instanceof Error ? err.message : "unknown_error",
    });
    return { emitted: false, reason: "emit_error" };
  }
}

export async function safeNotifyNewInquiry(params: {
  propertyId: string;
  seekerId: string;
  conversationId: string;
  created: boolean;
  reusedExisting: boolean;
}): Promise<NotificationEmitOutcome> {
  return safeRunNotification("inquiry_received", (gateway) =>
    emitNewInquiryNotification(params, gateway)
  );
}

export async function safeNotifyNewMessage(params: {
  conversationId: string;
  senderId: string;
}): Promise<NotificationEmitOutcome> {
  return safeRunNotification("message_received", (gateway) =>
    emitNewMessageNotification(params, gateway)
  );
}

export async function safeNotifyListingVerification(params: {
  propertyId: string;
  decision: AdminVerificationDecision;
}): Promise<NotificationEmitOutcome> {
  return safeRunNotification("listing_verification", (gateway) =>
    emitListingVerificationNotification(params, gateway)
  );
}

export async function safeNotifyListingSuspended(params: {
  propertyId: string;
  operation: string;
}): Promise<NotificationEmitOutcome> {
  return safeRunNotification("listing_suspended", (gateway) =>
    emitListingSuspendedNotification(params, gateway)
  );
}

export async function safeNotifyReportModeration(params: {
  reportId: string;
  status: ReportModerationTargetStatus;
}): Promise<NotificationEmitOutcome> {
  return safeRunNotification("report_update", (gateway) =>
    emitReportModerationNotification(params, gateway)
  );
}

export async function safeNotifyOwnerVerificationGranted(params: {
  ownerId: string;
  isVerifiedOwner: boolean;
}): Promise<NotificationEmitOutcome> {
  return safeRunNotification("owner_verified", (gateway) =>
    emitOwnerVerificationGrantedNotification(params, gateway)
  );
}
