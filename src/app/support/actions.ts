"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/session";
import {
  sendSupportAdminReplyEmail,
  sendSupportTicketSubmittedAdminEmail,
} from "@/lib/email/events";
import { safeNotifySupportTicketUpdate } from "@/lib/notifications/emit";
import type {
  SupportActionResult,
  SupportCategory,
  SupportMessageRole,
  SupportSenderRole,
  SupportTicketStatus,
} from "@/lib/support/constants";
import {
  executeCreateSupportTicket,
  executeReplySupportTicket,
  executeUpdateSupportTicketStatus,
  type SupportInsertedMessageRow,
  type SupportServiceGateway,
  type SupportTicketRow,
} from "@/lib/support/service";
import type {
  CreateSupportTicketInput,
  ReplySupportTicketInput,
  UpdateSupportStatusInput,
} from "@/lib/support/validation";
import { createClient } from "@/lib/supabase/server";

function createSupportSupabaseGateway(
  supabase: Awaited<ReturnType<typeof createClient>>
): SupportServiceGateway {
  return {
    createTicketRpc: async ({ category, subject, message }) => {
      const { data, error } = await supabase.rpc("create_support_ticket", {
        p_category: category,
        p_subject: subject,
        p_message: message,
      });
      return {
        ticketId: typeof data === "string" ? data : null,
        error: error ? { code: error.code, message: error.message } : null,
      };
    },
    findTicketById: async (ticketId) => {
      const { data, error } = await supabase
        .from("support_tickets")
        .select("id, sender_id, sender_role, category, subject, status")
        .eq("id", ticketId)
        .maybeSingle();

      return {
        row: (data as SupportTicketRow | null) ?? null,
        error: error ? { code: error.code, message: error.message } : null,
      };
    },
    insertMessage: async ({ ticketId, senderId, body }) => {
      const { data, error } = await supabase
        .from("support_messages")
        .insert({
          ticket_id: ticketId,
          sender_id: senderId,
          body,
        })
        .select("id, ticket_id, sender_id, sender_role, body, created_at")
        .single();

      return {
        row: (data as SupportInsertedMessageRow | null) ?? null,
        error: error ? { code: error.code, message: error.message } : null,
      };
    },
    updateTicketStatus: async (ticketId, status) => {
      const { data, error } = await supabase
        .from("support_tickets")
        .update({ status })
        .eq("id", ticketId)
        .select("updated_at")
        .single();

      return {
        updatedAt:
          typeof data?.updated_at === "string" ? data.updated_at : null,
        error: error ? { code: error.code, message: error.message } : null,
      };
    },
  };
}

function revalidateSupportPaths(ticketId: string) {
  revalidatePath("/contact");
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/support");
  revalidatePath(`/dashboard/support/${ticketId}`);
  revalidatePath("/dashboard/notifications");
  revalidatePath("/owner");
  revalidatePath("/owner/support");
  revalidatePath(`/owner/support/${ticketId}`);
  revalidatePath("/owner/notifications");
  revalidatePath("/admin");
  revalidatePath("/admin/support");
  revalidatePath(`/admin/support/${ticketId}`);
}

/**
 * Allows an active Stay Seeker or Property Owner to submit a new Contact Us support ticket.
 */
export async function createSupportTicketAction(
  input: CreateSupportTicketInput
): Promise<
  SupportActionResult<{
    ticketId: string;
    redirectPath: string;
    category: SupportCategory;
    subject: string;
    status: "open";
  }>
> {
  const user = await getCurrentUser();
  const supabase = await createClient();

  const result = await executeCreateSupportTicket({
    input,
    user: user
      ? { id: user.id, role: user.role, isActive: user.isActive }
      : null,
    gateway: createSupportSupabaseGateway(supabase),
  });

  if (!result.ok) {
    return result;
  }

  const redirectPath =
    result.data.senderRole === "owner"
      ? `/owner/support/${result.data.ticketId}`
      : `/dashboard/support/${result.data.ticketId}`;

  revalidateSupportPaths(result.data.ticketId);

  if (user) {
    await sendSupportTicketSubmittedAdminEmail({
      ticketId: result.data.ticketId,
      senderName: user.fullName || user.displayName,
      senderRole: result.data.senderRole,
      category: result.data.category,
      subject: result.data.subject,
      message: input.message.trim(),
    });
  }

  return {
    ok: true,
    data: {
      ticketId: result.data.ticketId,
      redirectPath,
      category: result.data.category,
      subject: result.data.subject,
      status: result.data.status,
    },
  };
}

/**
 * Appends a reply to an existing support ticket from the ticket's Seeker/Owner
 * (reopening resolved tickets automatically) or an Admin.
 */
export async function replySupportTicketAction(
  input: ReplySupportTicketInput
): Promise<
  SupportActionResult<{
    messageId: string;
    ticketId: string;
    senderRole: SupportMessageRole;
    body: string;
    createdAt: string;
    ticketStatus: SupportTicketStatus;
    reopened: boolean;
  }>
> {
  const user = await getCurrentUser();
  const supabase = await createClient();

  const result = await executeReplySupportTicket({
    input,
    user: user
      ? { id: user.id, role: user.role, isActive: user.isActive }
      : null,
    gateway: createSupportSupabaseGateway(supabase),
  });

  if (!result.ok) {
    return result;
  }

  revalidateSupportPaths(result.data.ticketId);

  if (user?.role === "admin") {
    await Promise.all([
      safeNotifySupportTicketUpdate({
        ticketId: result.data.ticketId,
        kind: "admin_reply",
      }),
      sendSupportAdminReplyEmail({
        ticketId: result.data.ticketId,
        messageId: result.data.messageId,
        replyBody: result.data.body,
      }),
    ]);
  }

  return {
    ok: true,
    data: {
      messageId: result.data.messageId,
      ticketId: result.data.ticketId,
      senderRole: result.data.senderRole,
      body: result.data.body,
      createdAt: result.data.createdAt,
      ticketStatus: result.data.ticketStatus,
      reopened: result.data.reopened,
    },
  };
}

/**
 * Allows an active Administrator to update a support ticket status.
 */
export async function updateSupportTicketStatusAction(
  input: UpdateSupportStatusInput
): Promise<
  SupportActionResult<{
    ticketId: string;
    status: SupportTicketStatus;
    senderRole: SupportSenderRole;
    updatedAt: string;
  }>
> {
  const user = await getCurrentUser();
  const supabase = await createClient();

  const result = await executeUpdateSupportTicketStatus({
    input,
    admin: user
      ? { id: user.id, role: user.role, isActive: user.isActive }
      : null,
    gateway: createSupportSupabaseGateway(supabase),
  });

  if (!result.ok) {
    return result;
  }

  revalidateSupportPaths(result.data.ticketId);

  if (result.data.status === "in_progress") {
    await safeNotifySupportTicketUpdate({
      ticketId: result.data.ticketId,
      kind: "status_in_progress",
    });
  } else if (result.data.status === "resolved") {
    await safeNotifySupportTicketUpdate({
      ticketId: result.data.ticketId,
      kind: "status_resolved",
    });
  }

  return {
    ok: true,
    data: {
      ticketId: result.data.ticketId,
      status: result.data.status,
      senderRole: result.data.ticketSenderRole,
      updatedAt: result.data.updatedAt,
    },
  };
}
