"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/session";
import {
  ACTIVE_INQUIRY_STATUSES,
  type InquiryActionResult,
  type InquiryStatus,
} from "@/lib/inquiries/constants";
import {
  getConversationMessages,
  type ConversationMessageCursor,
  type ConversationMessageItem,
  type ConversationMessagesPage,
} from "@/lib/inquiries/data";
import {
  canRoleTransitionInquiryStatus,
  mapInquiryDbError,
  validateConversationIdInput,
  validateCreateInquiryInput,
  validateSendMessageInput,
  validateUpdateInquiryStatusInput,
  type CreateInquiryInput,
  type SendMessageInput,
  type UpdateInquiryStatusInput,
} from "@/lib/inquiries/validation";
import {
  safeNotifyNewInquiry,
  safeNotifyNewMessage,
} from "@/lib/notifications/emit";
import {
  sendConversationMessageEmail,
  sendInquiryCreatedEmails,
} from "@/lib/email/events";
import { createClient } from "@/lib/supabase/server";

export interface CreateInquiryResult {
  inquiryId: string;
  conversationId: string;
  status: InquiryStatus;
  created: boolean;
  reusedExisting: boolean;
}

export interface SendMessageResult {
  message: ConversationMessageItem;
  inquiryId: string;
  inquiryStatus: InquiryStatus;
  statusTransitioned: boolean;
}

export interface UpdateInquiryStatusResult {
  inquiryId: string;
  status: InquiryStatus;
  updatedAt: string;
}

export interface MarkConversationReadResult {
  conversationId: string;
  markedReadCount: number;
  unreadCountForUser: number;
}

function revalidateInquiryPaths(options?: {
  propertyId?: string;
  conversationId?: string;
}) {
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/inquiries");
  revalidatePath("/dashboard/notifications");
  revalidatePath("/owner");
  revalidatePath("/owner/inquiries");
  revalidatePath("/owner/notifications");
  if (options?.conversationId) {
    revalidatePath(`/dashboard/inquiries/${options.conversationId}`);
    revalidatePath(`/owner/inquiries/${options.conversationId}`);
  }
  if (options?.propertyId) {
    revalidatePath(`/properties/${options.propertyId}`);
  }
}

async function findActiveInquiryAndConversation(
  seekerId: string,
  propertyId: string
): Promise<{
  inquiryId: string;
  conversationId: string;
  status: InquiryStatus;
} | null> {
  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("inquiries")
    .select("id, status")
    .eq("seeker_id", seekerId)
    .eq("property_id", propertyId)
    .in("status", ACTIVE_INQUIRY_STATUSES)
    .maybeSingle();

  if (!existing) {
    return null;
  }

  const { data: conv } = await supabase
    .from("conversations")
    .select("id")
    .eq("inquiry_id", existing.id)
    .maybeSingle();

  if (!conv) {
    return null;
  }

  return {
    inquiryId: existing.id,
    conversationId: conv.id,
    status: existing.status as InquiryStatus,
  };
}

/**
 * Creates a property inquiry as the authenticated Seeker (or returns an existing
 * active inquiry's conversation ID cleanly without creating duplicate rows).
 */
export async function createInquiryAction(
  input: CreateInquiryInput | FormData
): Promise<InquiryActionResult<CreateInquiryResult>> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      ok: false,
      error: {
        code: "AUTH_REQUIRED",
        message: "Please sign in as a seeker to send an inquiry.",
      },
    };
  }

  if (user.role !== "seeker") {
    return {
      ok: false,
      error: {
        code: "FORBIDDEN_ROLE",
        message: "Only seeker accounts can submit property inquiries.",
      },
    };
  }

  const validation = validateCreateInquiryInput(input);
  if (!validation.valid) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: validation.message,
        fieldErrors: validation.fieldErrors,
      },
    };
  }

  const payload = validation.data;

  // Step 1: Reuse existing active inquiry + conversation when present
  const existing = await findActiveInquiryAndConversation(
    user.id,
    payload.propertyId
  );
  if (existing) {
    return {
      ok: true,
      data: {
        inquiryId: existing.inquiryId,
        conversationId: existing.conversationId,
        status: existing.status,
        created: false,
        reusedExisting: true,
      },
    };
  }

  // Step 2: Insert into inquiries via authenticated RLS client.
  // owner_id and status are intentionally omitted so DB triggers remain authoritative.
  const supabase = await createClient();
  const { data: inserted, error: insertError } = await supabase
    .from("inquiries")
    .insert({
      property_id: payload.propertyId,
      room_option_id: payload.roomOptionId,
      seeker_id: user.id,
      preferred_move_in_date: payload.preferredMoveInDate,
      occupant_count: payload.occupantCount,
      initial_message: payload.initialMessage,
    })
    .select("id, status")
    .single();

  if (insertError) {
    // Handle concurrent duplicate submissions hitting uq_inquiries_active_pair gracefully
    if (insertError.code === "23505") {
      const concurrentExisting = await findActiveInquiryAndConversation(
        user.id,
        payload.propertyId
      );
      if (concurrentExisting) {
        return {
          ok: true,
          data: {
            inquiryId: concurrentExisting.inquiryId,
            conversationId: concurrentExisting.conversationId,
            status: concurrentExisting.status,
            created: false,
            reusedExisting: true,
          },
        };
      }
    }

    return {
      ok: false,
      error: mapInquiryDbError(insertError),
    };
  }

  // Step 3: Fetch the conversation automatically created by trg_20_inquiries_after_insert_conversation
  const { data: conversation, error: convError } = await supabase
    .from("conversations")
    .select("id")
    .eq("inquiry_id", inserted.id)
    .single();

  if (convError || !conversation) {
    return {
      ok: false,
      error: {
        code: "SERVER_ERROR",
        message: "Inquiry created, but conversation thread could not be loaded.",
      },
    };
  }

  await safeNotifyNewInquiry({
    propertyId: payload.propertyId,
    seekerId: user.id,
    conversationId: conversation.id,
    created: true,
    reusedExisting: false,
  });

  await sendInquiryCreatedEmails({
    inquiryId: inserted.id,
    conversationId: conversation.id,
    propertyId: payload.propertyId,
    roomOptionId: payload.roomOptionId ?? null,
    seekerId: user.id,
    seekerEmail: user.email,
    seekerFullName: user.fullName,
    seekerDisplayName: user.displayName,
    occupantCount: payload.occupantCount,
    preferredMoveInDate: payload.preferredMoveInDate ?? null,
  });

  revalidateInquiryPaths({
    propertyId: payload.propertyId,
    conversationId: conversation.id,
  });

  return {
    ok: true,
    data: {
      inquiryId: inserted.id,
      conversationId: conversation.id,
      status: inserted.status as InquiryStatus,
      created: true,
      reusedExisting: false,
    },
  };
}

/**
 * Sends a message in a conversation atomically using the SECURITY INVOKER RPC
 * public.send_conversation_message, which enforces participant RLS, rejects closed/withdrawn
 * threads, and automatically transitions open -> responded on an Owner's first reply.
 */
export async function sendMessageAction(
  input: (SendMessageInput & { replyToMessageId?: string | null }) | FormData
): Promise<InquiryActionResult<SendMessageResult>> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      ok: false,
      error: {
        code: "AUTH_REQUIRED",
        message: "Please sign in to send a message.",
      },
    };
  }

  if (user.role !== "seeker" && user.role !== "owner") {
    return {
      ok: false,
      error: {
        code: "FORBIDDEN_ROLE",
        message: "Only seeker or owner participants can send conversation messages.",
      },
    };
  }

  const validation = validateSendMessageInput(input);
  if (!validation.valid) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: validation.message,
        fieldErrors: validation.fieldErrors,
      },
    };
  }

  const { conversationId, body } = validation.data;
  const rawReplyId =
    input instanceof FormData
      ? input.get("replyToMessageId")
      : (input as { replyToMessageId?: unknown }).replyToMessageId;
  const replyToMessageId =
    typeof rawReplyId === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rawReplyId.trim())
      ? rawReplyId.trim().toLowerCase()
      : null;

  const supabase = await createClient();

  const { data, error } = replyToMessageId
    ? await supabase.rpc("send_conversation_message_v2", {
        p_conversation_id: conversationId,
        p_body: body,
        p_reply_to_message_id: replyToMessageId,
      })
    : await supabase.rpc("send_conversation_message", {
        p_conversation_id: conversationId,
        p_body: body,
      });

  if (error) {
    return {
      ok: false,
      error: mapInquiryDbError(error),
    };
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row || !row.id) {
    return {
      ok: false,
      error: {
        code: "SERVER_ERROR",
        message: "Message could not be confirmed. Please refresh and try again.",
      },
    };
  }

  const notifyOutcome = await safeNotifyNewMessage({
    conversationId,
    senderId: user.id,
  });

  await sendConversationMessageEmail({
    messageId: row.id,
    conversationId,
    senderId: user.id,
    coalescedUnread: notifyOutcome.reason === "coalesced_existing_unread",
  });

  revalidateInquiryPaths({ conversationId });

  return {
    ok: true,
    data: {
      message: {
        id: row.id,
        conversationId: row.conversation_id,
        senderId: row.sender_id,
        body: row.body,
        replyToMessageId: row.reply_to_message_id ?? replyToMessageId,
        isRead: Boolean(row.is_read),
        readAt: row.read_at ?? null,
        createdAt: row.created_at,
      },
      inquiryId: row.inquiry_id,
      inquiryStatus: row.inquiry_status as InquiryStatus,
      statusTransitioned: Boolean(row.status_transitioned),
    },
  };
}

/**
 * Updates inquiry status according to role-specific transition rules.
 * Database trigger guard_inquiry_before_update() remains the final authority.
 */
export async function updateInquiryStatusAction(
  input: UpdateInquiryStatusInput | FormData
): Promise<InquiryActionResult<UpdateInquiryStatusResult>> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      ok: false,
      error: {
        code: "AUTH_REQUIRED",
        message: "Please sign in to update inquiry status.",
      },
    };
  }

  if (
    user.role !== "seeker" &&
    user.role !== "owner" &&
    user.role !== "admin"
  ) {
    return {
      ok: false,
      error: {
        code: "FORBIDDEN_ROLE",
        message: "Your account role cannot update inquiry status.",
      },
    };
  }

  const validation = validateUpdateInquiryStatusInput(input);
  if (!validation.valid) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: validation.message,
        fieldErrors: validation.fieldErrors,
      },
    };
  }

  const { inquiryId, status: nextStatus } = validation.data;
  const supabase = await createClient();

  const { data: current, error: fetchError } = await supabase
    .from("inquiries")
    .select("id, property_id, seeker_id, owner_id, status")
    .eq("id", inquiryId)
    .maybeSingle();

  if (fetchError) {
    return {
      ok: false,
      error: mapInquiryDbError(fetchError),
    };
  }

  if (!current) {
    return {
      ok: false,
      error: {
        code: "CONVERSATION_INACCESSIBLE",
        message: "This inquiry could not be found or you do not have access.",
      },
    };
  }

  const currentStatus = current.status as InquiryStatus;

  if (user.role !== "admin") {
    const isSeekerOwnerMatch =
      (user.role === "seeker" && current.seeker_id === user.id) ||
      (user.role === "owner" && current.owner_id === user.id);

    if (!isSeekerOwnerMatch) {
      return {
        ok: false,
        error: {
          code: "CONVERSATION_INACCESSIBLE",
          message: "Only assigned inquiry participants can update its status.",
        },
      };
    }

    if (
      !canRoleTransitionInquiryStatus(user.role, currentStatus, nextStatus)
    ) {
      return {
        ok: false,
        error: {
          code: "INVALID_STATUS_TRANSITION",
          message: `Cannot change inquiry status from ${currentStatus} to ${nextStatus}.`,
        },
      };
    }
  }

  const { data: updated, error: updateError } = await supabase
    .from("inquiries")
    .update({ status: nextStatus })
    .eq("id", inquiryId)
    .select("id, status, updated_at")
    .single();

  if (updateError) {
    return {
      ok: false,
      error: mapInquiryDbError(updateError),
    };
  }

  const { data: conv } = await supabase
    .from("conversations")
    .select("id")
    .eq("inquiry_id", inquiryId)
    .maybeSingle();

  revalidateInquiryPaths({
    propertyId: current.property_id,
    conversationId: conv?.id,
  });

  return {
    ok: true,
    data: {
      inquiryId: updated.id,
      status: updated.status as InquiryStatus,
      updatedAt: updated.updated_at,
    },
  };
}

/**
 * Marks all incoming messages in a conversation as read for the authenticated participant
 * strictly via public.mark_conversation_messages_read(uuid).
 */
export async function markConversationReadAction(
  input: { conversationId: string } | FormData | string
): Promise<InquiryActionResult<MarkConversationReadResult>> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      ok: false,
      error: {
        code: "AUTH_REQUIRED",
        message: "Please sign in to mark messages as read.",
      },
    };
  }

  if (user.role !== "seeker" && user.role !== "owner") {
    return {
      ok: false,
      error: {
        code: "FORBIDDEN_ROLE",
        message: "Only seeker or owner participants can mark messages as read.",
      },
    };
  }

  const validation = validateConversationIdInput(input);
  if (!validation.valid) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: validation.message,
        fieldErrors: validation.fieldErrors,
      },
    };
  }

  const { conversationId } = validation.data;
  const supabase = await createClient();

  const { data: markedCount, error: rpcError } = await supabase.rpc(
    "mark_conversation_messages_read",
    { p_conversation_id: conversationId }
  );

  if (rpcError) {
    return {
      ok: false,
      error: mapInquiryDbError(rpcError),
    };
  }

  const { data: updatedConv } = await supabase
    .from("conversations")
    .select("seeker_id, owner_id, seeker_unread_count, owner_unread_count")
    .eq("id", conversationId)
    .maybeSingle();

  const unreadCountForUser = updatedConv
    ? updatedConv.seeker_id === user.id
      ? updatedConv.seeker_unread_count
      : updatedConv.owner_id === user.id
        ? updatedConv.owner_unread_count
        : 0
    : 0;

  revalidateInquiryPaths({ conversationId });

  return {
    ok: true,
    data: {
      conversationId,
      markedReadCount: typeof markedCount === "number" ? markedCount : 0,
      unreadCountForUser,
    },
  };
}

/**
 * Loads an older chronological page of messages using the composite { createdAt, messageId } cursor.
 */
export async function loadOlderMessagesAction(input: {
  conversationId: string;
  cursor: ConversationMessageCursor;
  limit?: number;
}): Promise<InquiryActionResult<ConversationMessagesPage>> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      ok: false,
      error: {
        code: "AUTH_REQUIRED",
        message: "Please sign in to load conversation history.",
      },
    };
  }

  const validation = validateConversationIdInput(input?.conversationId);
  if (!validation.valid) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: validation.message,
        fieldErrors: validation.fieldErrors,
      },
    };
  }

  const page = await getConversationMessages(validation.data.conversationId, {
    cursor: input.cursor,
    limit: input.limit,
  });

  return {
    ok: true,
    data: page,
  };
}
