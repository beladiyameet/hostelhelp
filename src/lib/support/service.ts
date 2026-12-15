import type {
  SupportActionResult,
  SupportCategory,
  SupportMessageRole,
  SupportSenderRole,
  SupportTicketStatus,
} from "@/lib/support/constants";
import {
  mapSupportDbError,
  validateCreateSupportTicketInput,
  validateSupportReplyInput,
  validateUpdateSupportStatusInput,
  type CreateSupportTicketInput,
  type ReplySupportTicketInput,
  type UpdateSupportStatusInput,
} from "@/lib/support/validation";
import type { UserRole } from "@/types/accommodation";

export interface SupportActor {
  id: string;
  role: UserRole;
  isActive: boolean;
  deletedAt?: string | null;
}

export interface SupportTicketRow {
  id: string;
  sender_id: string;
  sender_role: SupportSenderRole;
  category: SupportCategory;
  subject: string;
  status: SupportTicketStatus;
}

export interface SupportInsertedMessageRow {
  id: string;
  ticket_id: string;
  sender_id: string;
  sender_role: SupportMessageRole;
  body: string;
  created_at: string;
}

export interface SupportServiceGateway {
  createTicketRpc: (params: {
    category: SupportCategory;
    subject: string;
    message: string;
  }) => Promise<{
    ticketId: string | null;
    error: { code?: string; message?: string } | null;
  }>;
  findTicketById: (ticketId: string) => Promise<{
    row: SupportTicketRow | null;
    error: { code?: string; message?: string } | null;
  }>;
  insertMessage: (params: {
    ticketId: string;
    senderId: string;
    body: string;
  }) => Promise<{
    row: SupportInsertedMessageRow | null;
    error: { code?: string; message?: string } | null;
  }>;
  updateTicketStatus: (
    ticketId: string,
    status: SupportTicketStatus
  ) => Promise<{
    updatedAt: string | null;
    error: { code?: string; message?: string } | null;
  }>;
}

export interface CreatedSupportTicketResult {
  ticketId: string;
  senderRole: SupportSenderRole;
  category: SupportCategory;
  subject: string;
  status: "open";
}

export interface RepliedSupportTicketResult {
  messageId: string;
  ticketId: string;
  senderRole: SupportMessageRole;
  body: string;
  createdAt: string;
  ticketStatus: SupportTicketStatus;
  reopened: boolean;
  ticketSenderId: string;
  ticketSenderRole: SupportSenderRole;
  ticketSubject: string;
}

export interface UpdatedSupportStatusResult {
  ticketId: string;
  previousStatus: SupportTicketStatus;
  status: SupportTicketStatus;
  ticketSenderId: string;
  ticketSenderRole: SupportSenderRole;
  ticketSubject: string;
  updatedAt: string;
}

function isActorActive(actor: SupportActor | null): actor is SupportActor {
  return Boolean(
    actor &&
      actor.isActive &&
      (actor.deletedAt === undefined || actor.deletedAt === null)
  );
}

/**
 * Creates a new support ticket atomically for an active Stay Seeker or Property Owner.
 */
export async function executeCreateSupportTicket(params: {
  input: CreateSupportTicketInput | FormData | unknown;
  user: SupportActor | null;
  gateway: SupportServiceGateway;
}): Promise<SupportActionResult<CreatedSupportTicketResult>> {
  if (!params.user) {
    return {
      ok: false,
      error: {
        code: "AUTH_REQUIRED",
        message: "Please sign in to submit a support request.",
      },
    };
  }

  if (!isActorActive(params.user)) {
    return {
      ok: false,
      error: {
        code: "FORBIDDEN_ROLE",
        message: "Your account must be active to submit a support request.",
      },
    };
  }

  if (params.user.role !== "seeker" && params.user.role !== "owner") {
    return {
      ok: false,
      error: {
        code: "FORBIDDEN_ROLE",
        message:
          "Administrators manage support requests from the Admin Support dashboard.",
      },
    };
  }

  const parsed = validateCreateSupportTicketInput(params.input);
  if (!parsed.valid) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: parsed.message,
        fieldErrors: parsed.fieldErrors,
      },
    };
  }

  const { ticketId, error } = await params.gateway.createTicketRpc(parsed.data);
  if (error || !ticketId) {
    return {
      ok: false,
      error: mapSupportDbError(error ?? { message: "Ticket creation failed." }),
    };
  }

  return {
    ok: true,
    data: {
      ticketId,
      senderRole: params.user.role,
      category: parsed.data.category,
      subject: parsed.data.subject,
      status: "open",
    },
  };
}

/**
 * Appends a reply to an existing support ticket, verifying sender ownership
 * for Seekers/Owners and allowing Admin replies on any ticket.
 */
export async function executeReplySupportTicket(params: {
  input: ReplySupportTicketInput | FormData | unknown;
  user: SupportActor | null;
  gateway: SupportServiceGateway;
}): Promise<SupportActionResult<RepliedSupportTicketResult>> {
  if (!params.user) {
    return {
      ok: false,
      error: {
        code: "AUTH_REQUIRED",
        message: "Please sign in to reply to this support ticket.",
      },
    };
  }

  if (!isActorActive(params.user)) {
    return {
      ok: false,
      error: {
        code: "FORBIDDEN_ROLE",
        message: "An active account is required to send support messages.",
      },
    };
  }

  if (
    params.user.role !== "seeker" &&
    params.user.role !== "owner" &&
    params.user.role !== "admin"
  ) {
    return {
      ok: false,
      error: {
        code: "FORBIDDEN_ROLE",
        message: "Your account cannot participate in support conversations.",
      },
    };
  }

  const parsed = validateSupportReplyInput(params.input);
  if (!parsed.valid) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: parsed.message,
        fieldErrors: parsed.fieldErrors,
      },
    };
  }

  const ticketLookup = await params.gateway.findTicketById(parsed.data.ticketId);
  if (ticketLookup.error) {
    return {
      ok: false,
      error: mapSupportDbError(ticketLookup.error),
    };
  }

  const ticket = ticketLookup.row;
  if (!ticket) {
    return {
      ok: false,
      error: {
        code: "TICKET_NOT_FOUND",
        message: "Support ticket not found.",
      },
    };
  }

  const isAdmin = params.user.role === "admin";
  if (!isAdmin && ticket.sender_id !== params.user.id) {
    return {
      ok: false,
      error: {
        code: "TICKET_NOT_FOUND",
        message: "Support ticket not found.",
      },
    };
  }

  const insertRes = await params.gateway.insertMessage({
    ticketId: ticket.id,
    senderId: params.user.id,
    body: parsed.data.body,
  });

  if (insertRes.error || !insertRes.row) {
    return {
      ok: false,
      error: mapSupportDbError(
        insertRes.error ?? { message: "Reply insertion failed." }
      ),
    };
  }

  const reopened = !isAdmin && ticket.status === "resolved";
  const resultingStatus: SupportTicketStatus = reopened
    ? "open"
    : ticket.status;

  return {
    ok: true,
    data: {
      messageId: insertRes.row.id,
      ticketId: ticket.id,
      senderRole: insertRes.row.sender_role,
      body: insertRes.row.body,
      createdAt: insertRes.row.created_at,
      ticketStatus: resultingStatus,
      reopened,
      ticketSenderId: ticket.sender_id,
      ticketSenderRole: ticket.sender_role,
      ticketSubject: ticket.subject,
    },
  };
}

/**
 * Updates support ticket status (open | in_progress | resolved) strictly for Admins.
 */
export async function executeUpdateSupportTicketStatus(params: {
  input: UpdateSupportStatusInput | FormData | unknown;
  admin: SupportActor | null;
  gateway: SupportServiceGateway;
}): Promise<SupportActionResult<UpdatedSupportStatusResult>> {
  if (!params.admin) {
    return {
      ok: false,
      error: {
        code: "AUTH_REQUIRED",
        message: "Administrator authentication required.",
      },
    };
  }

  if (!isActorActive(params.admin) || params.admin.role !== "admin") {
    return {
      ok: false,
      error: {
        code: "FORBIDDEN_ROLE",
        message: "Active administrator privileges are required.",
      },
    };
  }

  const parsed = validateUpdateSupportStatusInput(params.input);
  if (!parsed.valid) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: parsed.message,
        fieldErrors: parsed.fieldErrors,
      },
    };
  }

  const ticketLookup = await params.gateway.findTicketById(parsed.data.ticketId);
  if (ticketLookup.error) {
    return {
      ok: false,
      error: mapSupportDbError(ticketLookup.error),
    };
  }

  const ticket = ticketLookup.row;
  if (!ticket) {
    return {
      ok: false,
      error: {
        code: "TICKET_NOT_FOUND",
        message: "Support ticket not found.",
      },
    };
  }

  if (ticket.status === parsed.data.status) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: "This support ticket is already in the selected status.",
      },
    };
  }

  const updateRes = await params.gateway.updateTicketStatus(
    ticket.id,
    parsed.data.status
  );
  if (updateRes.error) {
    return {
      ok: false,
      error: mapSupportDbError(updateRes.error),
    };
  }

  return {
    ok: true,
    data: {
      ticketId: ticket.id,
      previousStatus: ticket.status,
      status: parsed.data.status,
      ticketSenderId: ticket.sender_id,
      ticketSenderRole: ticket.sender_role,
      ticketSubject: ticket.subject,
      updatedAt: updateRes.updatedAt ?? new Date().toISOString(),
    },
  };
}
