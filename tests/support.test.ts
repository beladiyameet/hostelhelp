import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  emitSupportTicketUpdateNotification,
  type NotificationEmitGateway,
  type NotificationInsertPayload,
} from "@/lib/notifications/events";
import { resolveNotificationHref } from "@/lib/notifications/validation";
import {
  MAX_SUPPORT_MESSAGE_LENGTH,
  MAX_SUPPORT_SUBJECT_LENGTH,
  MIN_SUPPORT_MESSAGE_LENGTH,
  MIN_SUPPORT_SUBJECT_LENGTH,
  SUPPORT_CATEGORIES,
  SUPPORT_REPLY_RATE_LIMIT_MAX,
  SUPPORT_REPLY_RATE_LIMIT_WINDOW_MINUTES,
  SUPPORT_TICKET_RATE_LIMIT_MAX,
  SUPPORT_TICKET_RATE_LIMIT_WINDOW_MINUTES,
  SUPPORT_TICKET_STATUSES,
  type SupportTicketStatus,
} from "@/lib/support/constants";
import {
  executeCreateSupportTicket,
  executeReplySupportTicket,
  executeUpdateSupportTicketStatus,
  type SupportServiceGateway,
  type SupportTicketRow,
} from "@/lib/support/service";
import {
  isValidSupportUuid,
  mapSupportDbError,
  validateCreateSupportTicketInput,
  validateSupportReplyInput,
  validateUpdateSupportStatusInput,
} from "@/lib/support/validation";

const SEEKER_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_SEEKER_ID = "44444444-4444-4444-8444-444444444444";
const OWNER_ID = "22222222-2222-4222-8222-222222222222";
const ADMIN_ID = "33333333-3333-4333-8333-333333333333";
const TICKET_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const MESSAGE_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

function createSupportGatewayStub(initial?: {
  ticket?: SupportTicketRow | null;
}) {
  let ticket: SupportTicketRow | null =
    initial?.ticket === undefined
      ? {
          id: TICKET_ID,
          sender_id: SEEKER_ID,
          sender_role: "seeker",
          category: "general",
          subject: "Need help with account profile",
          status: "open",
        }
      : initial.ticket;

  const insertedMessages: Array<{
    ticketId: string;
    senderId: string;
    body: string;
    senderRole: "seeker" | "owner" | "admin";
  }> = [];
  const statusUpdates: SupportTicketStatus[] = [];

  const gateway: SupportServiceGateway = {
    createTicketRpc: async () => ({
      ticketId: TICKET_ID,
      error: null,
    }),
    findTicketById: async (id) => {
      if (!ticket || ticket.id !== id) {
        return { row: null, error: null };
      }
      return { row: { ...ticket }, error: null };
    },
    insertMessage: async ({ ticketId, senderId, body }) => {
      if (!ticket || ticket.id !== ticketId) {
        return {
          row: null,
          error: { code: "P0002", message: "Support ticket not found." },
        };
      }

      const derivedRole =
        senderId === ADMIN_ID
          ? "admin"
          : senderId === OWNER_ID
            ? "owner"
            : "seeker";

      if (derivedRole !== "admin" && ticket.sender_id !== senderId) {
        return {
          row: null,
          error: {
            code: "42501",
            message: "Users can only reply to their own support tickets.",
          },
        };
      }

      if (
        (derivedRole === "seeker" || derivedRole === "owner") &&
        ticket.status === "resolved"
      ) {
        ticket = { ...ticket, status: "open" };
      }

      insertedMessages.push({
        ticketId,
        senderId,
        body,
        senderRole: derivedRole,
      });

      return {
        row: {
          id: MESSAGE_ID,
          ticket_id: ticketId,
          sender_id: senderId,
          sender_role: derivedRole,
          body,
          created_at: "2026-12-14T12:00:00.000Z",
        },
        error: null,
      };
    },
    updateTicketStatus: async (ticketId, status) => {
      if (!ticket || ticket.id !== ticketId) {
        return {
          updatedAt: null,
          error: { code: "P0002", message: "Support ticket not found." },
        };
      }
      ticket = { ...ticket, status };
      statusUpdates.push(status);
      return { updatedAt: "2026-12-14T12:05:00.000Z", error: null };
    },
  };

  return {
    gateway,
    getTicket: () => ticket,
    insertedMessages,
    statusUpdates,
  };
}

describe("Contact Us & Support Validation + Workflow Security", () => {
  it("validates categories, subject bounds (5–160), message bounds (1–2000), whitespace, and UUIDs", () => {
    for (const category of SUPPORT_CATEGORIES) {
      const ok = validateCreateSupportTicketInput({
        category,
        subject: "Valid support subject",
        message: "Helpful inquiry message.",
      });
      assert.equal(ok.valid, true, `Expected ${category} to be valid`);
    }

    const badCategory = validateCreateSupportTicketInput({
      category: "billing_unknown",
      subject: "Valid subject line",
      message: "Hello",
    });
    assert.equal(badCategory.valid, false);
    if (!badCategory.valid) {
      assert.ok(badCategory.fieldErrors.category);
    }

    // Subject boundary tests: 5..160
    assert.equal(
      validateCreateSupportTicketInput({
        category: "general",
        subject: "Abcd",
        message: "Valid message",
      }).valid,
      false
    );
    assert.equal(
      validateCreateSupportTicketInput({
        category: "general",
        subject: "   Abcd   ",
        message: "Valid message",
      }).valid,
      false
    );
    assert.equal(
      validateCreateSupportTicketInput({
        category: "general",
        subject: "A".repeat(MIN_SUPPORT_SUBJECT_LENGTH),
        message: "Valid message",
      }).valid,
      true
    );
    assert.equal(
      validateCreateSupportTicketInput({
        category: "general",
        subject: "A".repeat(MAX_SUPPORT_SUBJECT_LENGTH),
        message: "Valid message",
      }).valid,
      true
    );
    assert.equal(
      validateCreateSupportTicketInput({
        category: "general",
        subject: "A".repeat(MAX_SUPPORT_SUBJECT_LENGTH + 1),
        message: "Valid message",
      }).valid,
      false
    );

    // Message boundary tests: 1..2000 & whitespace-only rejection
    assert.equal(
      validateCreateSupportTicketInput({
        category: "general",
        subject: "Valid subject",
        message: "     \n\t  ",
      }).valid,
      false
    );
    assert.equal(
      validateCreateSupportTicketInput({
        category: "general",
        subject: "Valid subject",
        message: "X".repeat(MIN_SUPPORT_MESSAGE_LENGTH),
      }).valid,
      true
    );
    assert.equal(
      validateCreateSupportTicketInput({
        category: "general",
        subject: "Valid subject",
        message: "X".repeat(MAX_SUPPORT_MESSAGE_LENGTH),
      }).valid,
      true
    );
    assert.equal(
      validateCreateSupportTicketInput({
        category: "general",
        subject: "Valid subject",
        message: "X".repeat(MAX_SUPPORT_MESSAGE_LENGTH + 1),
      }).valid,
      false
    );

    // Ticket UUID & reply/status validation
    assert.equal(isValidSupportUuid("not-a-uuid"), false);
    assert.equal(isValidSupportUuid(TICKET_ID), true);
    assert.equal(
      validateSupportReplyInput({ ticketId: "bad-id", body: "Hello" }).valid,
      false
    );
    assert.equal(
      validateSupportReplyInput({ ticketId: TICKET_ID, body: "   " }).valid,
      false
    );
    for (const status of SUPPORT_TICKET_STATUSES) {
      assert.equal(
        validateUpdateSupportStatusInput({ ticketId: TICKET_ID, status }).valid,
        true
      );
    }
    assert.equal(
      validateUpdateSupportStatusInput({ ticketId: TICKET_ID, status: "closed" })
        .valid,
      false
    );
  });

  it("allows only active Seekers and Owners to create tickets and blocks guests, inactive, deleted, and Admin accounts", async () => {
    const stub = createSupportGatewayStub();
    const validInput = {
      category: "listing_help",
      subject: "Need verification help",
      message: "How do I upload updated hostel documentation?",
    };

    const guestRes = await executeCreateSupportTicket({
      input: validInput,
      user: null,
      gateway: stub.gateway,
    });
    assert.equal(guestRes.ok, false);
    if (!guestRes.ok) assert.equal(guestRes.error.code, "AUTH_REQUIRED");

    const inactiveRes = await executeCreateSupportTicket({
      input: validInput,
      user: { id: SEEKER_ID, role: "seeker", isActive: false },
      gateway: stub.gateway,
    });
    assert.equal(inactiveRes.ok, false);
    if (!inactiveRes.ok) assert.equal(inactiveRes.error.code, "FORBIDDEN_ROLE");

    const deletedRes = await executeCreateSupportTicket({
      input: validInput,
      user: {
        id: OWNER_ID,
        role: "owner",
        isActive: true,
        deletedAt: "2026-12-01T00:00:00Z",
      },
      gateway: stub.gateway,
    });
    assert.equal(deletedRes.ok, false);
    if (!deletedRes.ok) assert.equal(deletedRes.error.code, "FORBIDDEN_ROLE");

    const adminRes = await executeCreateSupportTicket({
      input: validInput,
      user: { id: ADMIN_ID, role: "admin", isActive: true },
      gateway: stub.gateway,
    });
    assert.equal(adminRes.ok, false);
    if (!adminRes.ok) assert.equal(adminRes.error.code, "FORBIDDEN_ROLE");

    const seekerOk = await executeCreateSupportTicket({
      input: validInput,
      user: { id: SEEKER_ID, role: "seeker", isActive: true },
      gateway: stub.gateway,
    });
    assert.equal(seekerOk.ok, true);
    if (seekerOk.ok) {
      assert.equal(seekerOk.data.senderRole, "seeker");
      assert.equal(seekerOk.data.status, "open");
    }

    const ownerOk = await executeCreateSupportTicket({
      input: validInput,
      user: { id: OWNER_ID, role: "owner", isActive: true },
      gateway: stub.gateway,
    });
    assert.equal(ownerOk.ok, true);
    if (ownerOk.ok) {
      assert.equal(ownerOk.data.senderRole, "owner");
    }
  });

  it("denies cross-user replies, blocks inactive accounts, allows Admin replies on all tickets, and reopens resolved tickets on user reply", async () => {
    const stub = createSupportGatewayStub({
      ticket: {
        id: TICKET_ID,
        sender_id: SEEKER_ID,
        sender_role: "seeker",
        category: "account",
        subject: "Account recovery question",
        status: "resolved",
      },
    });

    // Cross-user access / reply denied
    const crossUserReply = await executeReplySupportTicket({
      input: { ticketId: TICKET_ID, body: "Trying to reply to another ticket" },
      user: { id: OTHER_SEEKER_ID, role: "seeker", isActive: true },
      gateway: stub.gateway,
    });
    assert.equal(crossUserReply.ok, false);
    if (!crossUserReply.ok) {
      assert.equal(crossUserReply.error.code, "TICKET_NOT_FOUND");
    }

    // Cross-role Owner cannot reply to a Seeker's ticket
    const otherOwnerReply = await executeReplySupportTicket({
      input: { ticketId: TICKET_ID, body: "Trying from another role" },
      user: { id: OWNER_ID, role: "owner", isActive: true },
      gateway: stub.gateway,
    });
    assert.equal(otherOwnerReply.ok, false);

    // Inactive account blocked
    const inactiveReply = await executeReplySupportTicket({
      input: { ticketId: TICKET_ID, body: "Inactive account reply" },
      user: { id: SEEKER_ID, role: "seeker", isActive: false },
      gateway: stub.gateway,
    });
    assert.equal(inactiveReply.ok, false);
    if (!inactiveReply.ok) {
      assert.equal(inactiveReply.error.code, "FORBIDDEN_ROLE");
    }

    // Original Seeker replying to a resolved ticket reopens it to open
    const seekerReopen = await executeReplySupportTicket({
      input: { ticketId: TICKET_ID, body: "I still have a follow-up question." },
      user: { id: SEEKER_ID, role: "seeker", isActive: true },
      gateway: stub.gateway,
    });
    assert.equal(seekerReopen.ok, true);
    if (seekerReopen.ok) {
      assert.equal(seekerReopen.data.reopened, true);
      assert.equal(seekerReopen.data.ticketStatus, "open");
      assert.equal(seekerReopen.data.senderRole, "seeker");
    }
    assert.equal(stub.getTicket()?.status, "open");

    // Admin can reply to any ticket and derive sender_role = 'admin'
    const adminReply = await executeReplySupportTicket({
      input: { ticketId: TICKET_ID, body: "We are checking your account now." },
      user: { id: ADMIN_ID, role: "admin", isActive: true },
      gateway: stub.gateway,
    });
    assert.equal(adminReply.ok, true);
    if (adminReply.ok) {
      assert.equal(adminReply.data.senderRole, "admin");
      assert.equal(adminReply.data.reopened, false);
    }
  });

  it("restricts status transitions strictly to active Administrators", async () => {
    const stub = createSupportGatewayStub();

    const seekerAttempt = await executeUpdateSupportTicketStatus({
      input: { ticketId: TICKET_ID, status: "resolved" },
      admin: { id: SEEKER_ID, role: "seeker", isActive: true },
      gateway: stub.gateway,
    });
    assert.equal(seekerAttempt.ok, false);
    if (!seekerAttempt.ok) assert.equal(seekerAttempt.error.code, "FORBIDDEN_ROLE");

    const ownerAttempt = await executeUpdateSupportTicketStatus({
      input: { ticketId: TICKET_ID, status: "in_progress" },
      admin: { id: OWNER_ID, role: "owner", isActive: true },
      gateway: stub.gateway,
    });
    assert.equal(ownerAttempt.ok, false);
    if (!ownerAttempt.ok) assert.equal(ownerAttempt.error.code, "FORBIDDEN_ROLE");

    const inProgress = await executeUpdateSupportTicketStatus({
      input: { ticketId: TICKET_ID, status: "in_progress" },
      admin: { id: ADMIN_ID, role: "admin", isActive: true },
      gateway: stub.gateway,
    });
    assert.equal(inProgress.ok, true);
    if (inProgress.ok) {
      assert.equal(inProgress.data.status, "in_progress");
    }

    // Duplicate no-op transition rejected cleanly
    const duplicate = await executeUpdateSupportTicketStatus({
      input: { ticketId: TICKET_ID, status: "in_progress" },
      admin: { id: ADMIN_ID, role: "admin", isActive: true },
      gateway: stub.gateway,
    });
    assert.equal(duplicate.ok, false);

    const resolved = await executeUpdateSupportTicketStatus({
      input: { ticketId: TICKET_ID, status: "resolved" },
      admin: { id: ADMIN_ID, role: "admin", isActive: true },
      gateway: stub.gateway,
    });
    assert.equal(resolved.ok, true);
    assert.equal(stub.getTicket()?.status, "resolved");
    assert.deepEqual(stub.statusUpdates, ["in_progress", "resolved"]);
  });

  it("resolves role-safe notification destinations and derives recipients from trusted ticket records", async () => {
    assert.equal(
      resolveNotificationHref({
        viewerRole: "seeker",
        type: "system",
        entityType: "support_ticket",
        entityId: TICKET_ID,
      }),
      `/dashboard/support/${TICKET_ID}`
    );

    assert.equal(
      resolveNotificationHref({
        viewerRole: "owner",
        type: "system",
        entityType: "support_ticket",
        entityId: TICKET_ID,
      }),
      `/owner/support/${TICKET_ID}`
    );

    assert.equal(
      resolveNotificationHref({
        viewerRole: "admin",
        type: "system",
        entityType: "support_ticket",
        entityId: TICKET_ID,
      }),
      null
    );

    assert.equal(
      resolveNotificationHref({
        viewerRole: "seeker",
        type: "system",
        entityType: "support_ticket",
        entityId: TICKET_ID,
        isEntityAccessible: false,
      }),
      null
    );

    const inserted: NotificationInsertPayload[] = [];
    const gateway: NotificationEmitGateway = {
      findPropertyOwner: async () => null,
      findConversationParticipants: async () => null,
      hasUnreadConversationNotification: async () => false,
      findReportReporter: async () => null,
      findSupportTicketOwner: async () => ({
        senderId: OWNER_ID,
        senderRole: "owner",
        subject: "Listing verification delay",
      }),
      insertNotification: async (payload) => {
        inserted.push(payload);
        return { errorMessage: null };
      },
    };

    const notifyRes = await emitSupportTicketUpdateNotification(
      { ticketId: TICKET_ID, kind: "admin_reply" },
      gateway
    );
    assert.equal(notifyRes.emitted, true);
    assert.equal(inserted.length, 1);
    assert.equal(inserted[0]?.user_id, OWNER_ID);
    assert.equal(inserted[0]?.entity_type, "support_ticket");
    assert.equal(inserted[0]?.entity_id, TICKET_ID);
    assert.equal(inserted[0]?.type, "system");

    // Admin recipient cannot be injected via support notification emitter
    const adminRecipientAttempt = await emitSupportTicketUpdateNotification(
      { ticketId: TICKET_ID, kind: "admin_reply" },
      {
        ...gateway,
        findSupportTicketOwner: async () => ({
          senderId: ADMIN_ID,
          senderRole: "admin",
          subject: "Attempted admin spoof",
        }),
      }
    );
    assert.equal(adminRecipientAttempt.emitted, false);
    assert.equal(adminRecipientAttempt.reason, "invalid_recipient");
  });

  it("maps per-account support ticket rate-limit errors cleanly with safe retry messaging", async () => {
    assert.equal(SUPPORT_TICKET_RATE_LIMIT_MAX, 5);
    assert.equal(SUPPORT_TICKET_RATE_LIMIT_WINDOW_MINUTES, 10);

    const singular = mapSupportDbError({
      code: "P0429",
      message:
        "You have reached the limit of 5 new support requests in 10 minutes. Please try again in about 1 minute.",
    });
    assert.equal(singular.code, "RATE_LIMITED");
    assert.equal(
      singular.message,
      "You have reached the limit of 5 new support requests in 10 minutes. Please try again in about 1 minute."
    );

    const sanitizedFallback = mapSupportDbError({
      code: "P0429",
      message: "internal pg detail should not leak",
    });
    assert.equal(sanitizedFallback.code, "RATE_LIMITED");
    assert.equal(
      sanitizedFallback.message,
      "You have made too many support requests in a short period. Please wait a few minutes and try again."
    );

    assert.equal(SUPPORT_REPLY_RATE_LIMIT_MAX, 15);
    assert.equal(SUPPORT_REPLY_RATE_LIMIT_WINDOW_MINUTES, 10);

    const replyLimited = mapSupportDbError({
      code: "P0429",
      message:
        "You have reached the limit of 15 support replies in 10 minutes. Please try again in about 4 minutes.",
    });
    assert.equal(replyLimited.code, "RATE_LIMITED");
    assert.equal(
      replyLimited.message,
      "You have reached the limit of 15 support replies in 10 minutes. Please try again in about 4 minutes."
    );

    const stub = createSupportGatewayStub();
    const replyRateLimitedRes = await executeReplySupportTicket({
      input: {
        ticketId: TICKET_ID,
        body: "Trying one more reply after hitting quota.",
      },
      user: { id: SEEKER_ID, role: "seeker", isActive: true },
      gateway: {
        ...stub.gateway,
        insertMessage: async () => ({
          row: null,
          error: {
            code: "P0429",
            message:
              "You have reached the limit of 15 support replies in 10 minutes. Please try again in about 1 minute.",
          },
        }),
      },
    });
    assert.equal(replyRateLimitedRes.ok, false);
    if (!replyRateLimitedRes.ok) {
      assert.equal(replyRateLimitedRes.error.code, "RATE_LIMITED");
      assert.match(
        replyRateLimitedRes.error.message,
        /limit of 15 support replies in 10 minutes/i
      );
      assert.match(replyRateLimitedRes.error.message, /about 1 minute/i);
    }
    const rateLimitedGateway: SupportServiceGateway = {
      ...stub.gateway,
      createTicketRpc: async () => ({
        ticketId: null,
        error: {
          code: "P0429",
          message:
            "You have reached the limit of 5 new support requests in 10 minutes. Please try again in about 6 minutes.",
        },
      }),
    };

    const res = await executeCreateSupportTicket({
      input: {
        category: "technical_issue",
        subject: "Rate limit check",
        message: "Testing support ticket rate-limit response.",
      },
      user: { id: SEEKER_ID, role: "seeker", isActive: true },
      gateway: rateLimitedGateway,
    });

    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.error.code, "RATE_LIMITED");
      assert.match(res.error.message, /limit of 5 new support requests in 10 minutes/i);
      assert.match(res.error.message, /about 6 minutes/i);
    }
  });
});
