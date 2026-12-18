import { adminDateBoundary } from "@/lib/admin/date-range";
import "server-only";

import { connection } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import {
  DEFAULT_SUPPORT_PAGE_SIZE,
  MAX_SUPPORT_PAGE_SIZE,
  type SupportCategory,
  type SupportMessageRole,
  type SupportSenderRole,
  type SupportTicketStatus,
} from "@/lib/support/constants";
import {
  isSupportCategory,
  isSupportTicketStatus,
  isValidSupportUuid,
} from "@/lib/support/validation";
import { createClient } from "@/lib/supabase/server";

export interface UserSupportTicketListItem {
  id: string;
  category: SupportCategory;
  subject: string;
  status: SupportTicketStatus;
  lastMessageAt: string;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
  latestMessagePreview: string | null;
}

export interface SupportMessageItem {
  id: string;
  ticketId: string;
  senderId: string;
  senderRole: SupportMessageRole;
  senderLabel: string;
  body: string;
  createdAt: string;
}

export interface UserSupportTicketDetail {
  id: string;
  senderId: string;
  senderRole: SupportSenderRole;
  category: SupportCategory;
  subject: string;
  status: SupportTicketStatus;
  lastMessageAt: string;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
  messages: SupportMessageItem[];
}

export interface AdminSupportTicketListItem {
  id: string;
  senderId: string;
  senderRole: SupportSenderRole;
  senderName: string;
  senderEmail: string | null;
  category: SupportCategory;
  subject: string;
  status: SupportTicketStatus;
  lastMessageAt: string;
  createdAt: string;
  resolvedAt: string | null;
}

export interface AdminSupportDirectoryResult {
  items: AdminSupportTicketListItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  counts: {
    openCount: number;
    inProgressCount: number;
    resolvedCount: number;
  };
  hasError: boolean;
}

export interface AdminSupportTicketDetail {
  id: string;
  senderId: string;
  senderRole: SupportSenderRole;
  senderName: string;
  senderDisplayName: string;
  senderEmail: string | null;
  senderPhone: string | null;
  senderIsActive: boolean;
  category: SupportCategory;
  subject: string;
  status: SupportTicketStatus;
  lastMessageAt: string;
  resolvedAt: string | null;
  resolvedByName: string | null;
  createdAt: string;
  updatedAt: string;
  messages: SupportMessageItem[];
}

function normalizeCategory(raw: string): SupportCategory {
  return isSupportCategory(raw) ? raw : "other";
}

function normalizeStatus(raw: string): SupportTicketStatus {
  return isSupportTicketStatus(raw) ? raw : "open";
}

function normalizeSenderRole(raw: string): SupportSenderRole {
  return raw === "owner" ? "owner" : "seeker";
}

function normalizeMessageRole(raw: string): SupportMessageRole {
  if (raw === "admin" || raw === "owner" || raw === "seeker") {
    return raw;
  }
  return "seeker";
}

function buildMessagePreview(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const collapsed = raw.replace(/\s+/g, " ").trim();
  if (!collapsed) return null;
  return collapsed.length > 140 ? `${collapsed.slice(0, 137)}...` : collapsed;
}

/**
 * Loads all support tickets belonging strictly to the signed-in Seeker or Owner.
 */
export async function getMySupportTickets(): Promise<{
  items: UserSupportTicketListItem[];
  hasError: boolean;
}> {
  await connection();
  const user = await getCurrentUser();
  if (!user || (user.role !== "seeker" && user.role !== "owner")) {
    return { items: [], hasError: false };
  }

  const supabase = await createClient();
  const { data: ticketRows, error } = await supabase
    .from("support_tickets")
    .select(
      "id, category, subject, status, last_message_at, created_at, updated_at"
    )
    .eq("sender_id", user.id)
    .order("last_message_at", { ascending: false })
    .limit(100);

  if (error) {
    console.error("Failed to load user support tickets:", error.message);
    return { items: [], hasError: true };
  }

  const tickets = (ticketRows ?? []) as Array<{
    id: string;
    category: string;
    subject: string;
    status: string;
    last_message_at: string;
    created_at: string;
    updated_at: string;
  }>;

  if (tickets.length === 0) {
    return { items: [], hasError: false };
  }

  const ticketIds = tickets.map((t) => t.id);
  const { data: messageRows } = await supabase
    .from("support_messages")
    .select("ticket_id, body, created_at")
    .in("ticket_id", ticketIds)
    .order("created_at", { ascending: false });

  const countMap = new Map<string, number>();
  const latestMap = new Map<string, string | null>();
  for (const msg of (messageRows ?? []) as Array<{
    ticket_id: string;
    body: string;
  }>) {
    countMap.set(msg.ticket_id, (countMap.get(msg.ticket_id) ?? 0) + 1);
    if (!latestMap.has(msg.ticket_id)) {
      latestMap.set(msg.ticket_id, buildMessagePreview(msg.body));
    }
  }

  return {
    items: tickets.map((row) => ({
      id: row.id,
      category: normalizeCategory(row.category),
      subject: row.subject,
      status: normalizeStatus(row.status),
      lastMessageAt: row.last_message_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      messageCount: countMap.get(row.id) ?? 1,
      latestMessagePreview: latestMap.get(row.id) ?? null,
    })),
    hasError: false,
  };
}

/**
 * Loads one support conversation strictly owned by the signed-in Seeker or Owner.
 */
export async function getMySupportTicketDetail(
  ticketId: string
): Promise<UserSupportTicketDetail | null> {
  await connection();
  if (!isValidSupportUuid(ticketId)) {
    return null;
  }

  const user = await getCurrentUser();
  if (!user || (user.role !== "seeker" && user.role !== "owner")) {
    return null;
  }

  const normalizedId = ticketId.trim().toLowerCase();
  const supabase = await createClient();

  const [ticketRes, messagesRes] = await Promise.all([
    supabase
      .from("support_tickets")
      .select(
        "id, sender_id, sender_role, category, subject, status, last_message_at, resolved_at, created_at, updated_at"
      )
      .eq("id", normalizedId)
      .eq("sender_id", user.id)
      .maybeSingle(),
    supabase
      .from("support_messages")
      .select("id, ticket_id, sender_id, sender_role, body, created_at")
      .eq("ticket_id", normalizedId)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true }),
  ]);

  if (ticketRes.error || !ticketRes.data) {
    return null;
  }

  const ticket = ticketRes.data as {
    id: string;
    sender_id: string;
    sender_role: string;
    category: string;
    subject: string;
    status: string;
    last_message_at: string;
    resolved_at: string | null;
    created_at: string;
    updated_at: string;
  };

  if (ticket.sender_id !== user.id) {
    return null;
  }

  const rawMessages = (messagesRes.data ?? []) as Array<{
    id: string;
    ticket_id: string;
    sender_id: string;
    sender_role: string;
    body: string;
    created_at: string;
  }>;

  return {
    id: ticket.id,
    senderId: ticket.sender_id,
    senderRole: normalizeSenderRole(ticket.sender_role),
    category: normalizeCategory(ticket.category),
    subject: ticket.subject,
    status: normalizeStatus(ticket.status),
    lastMessageAt: ticket.last_message_at,
    resolvedAt: ticket.resolved_at,
    createdAt: ticket.created_at,
    updatedAt: ticket.updated_at,
    messages: rawMessages.map((msg) => {
      const role = normalizeMessageRole(msg.sender_role);
      return {
        id: msg.id,
        ticketId: msg.ticket_id,
        senderId: msg.sender_id,
        senderRole: role,
        senderLabel: role === "admin" ? "HostelHelp Support" : "You",
        body: msg.body,
        createdAt: msg.created_at,
      };
    }),
  };
}

/**
 * Loads paginated Admin support queue with status/role filters, search, and counts.
 */
export async function getAdminSupportTickets(options?: {
  page?: number;
  pageSize?: number;
  status?: SupportTicketStatus | "all";
  senderRole?: SupportSenderRole | "all";
  search?: string;
  fromDate?: string;
  toDate?: string;
  sort?: "recent" | "oldest";
}): Promise<AdminSupportDirectoryResult> {
  await connection();
  const user = await getCurrentUser();
  if (!user || user.role !== "admin" || !user.isActive) {
    throw new Error("Active administrator privileges are required.");
  }

  const page =
    typeof options?.page === "number" && Number.isFinite(options.page) && options.page >= 1
      ? Math.floor(options.page)
      : 1;
  const pageSize =
    typeof options?.pageSize === "number" && Number.isFinite(options.pageSize)
      ? Math.min(Math.max(Math.floor(options.pageSize), 1), MAX_SUPPORT_PAGE_SIZE)
      : DEFAULT_SUPPORT_PAGE_SIZE;
  const status =
    options?.status && options.status !== "all" && isSupportTicketStatus(options.status)
      ? options.status
      : "all";
  const senderRole =
    options?.senderRole === "seeker" || options?.senderRole === "owner"
      ? options.senderRole
      : "all";
  const search = typeof options?.search === "string" ? options.search.trim() : "";

  const supabase = await createClient();

  let matchedSenderIds: string[] = [];
  let profileSearchError: unknown = null;
  if (search) {
    const safeLike = search.replace(/[%_,()]/g, " ").trim();
    if (safeLike) {
      const profileMatchesResult = await supabase
        .from("profiles")
        .select("id")
        .or(`full_name.ilike.%${safeLike}%,email.ilike.%${safeLike}%`)
        .limit(200);
      profileSearchError = profileMatchesResult.error;
      matchedSenderIds = (
        (profileMatchesResult.data ?? []) as Array<{ id: string }>
      ).map((p) => p.id);
    }
  }

  let listQuery = supabase
    .from("support_tickets")
    .select(
      "id, sender_id, sender_role, category, subject, status, last_message_at, created_at, resolved_at",
      { count: "exact" }
    )
    .order(
      "last_message_at",
      { ascending: options?.sort === "oldest" }
    )
    .order("id", { ascending: true });

  if (status !== "all") {
    listQuery = listQuery.eq("status", status);
  }
  if (senderRole !== "all") {
    listQuery = listQuery.eq("sender_role", senderRole);
  }
  const startDate = adminDateBoundary(options?.fromDate);
  const endDate = adminDateBoundary(options?.toDate, true);
  if (startDate) listQuery = listQuery.gte("created_at", startDate);
  if (endDate) listQuery = listQuery.lte("created_at", endDate);
  if (search) {
    const safeLike = search.replace(/[%_,()]/g, " ").trim();
    if (safeLike && matchedSenderIds.length > 0) {
      listQuery = listQuery.or(
        `subject.ilike.%${safeLike}%,sender_id.in.(${matchedSenderIds.join(",")})`
      );
    } else if (safeLike) {
      listQuery = listQuery.ilike("subject", `%${safeLike}%`);
    }
  }

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const [listRes, openRes, inProgressRes, resolvedRes] = await Promise.all([
    listQuery.range(from, to),
    supabase
      .from("support_tickets")
      .select("id", { count: "exact", head: true })
      .eq("status", "open"),
    supabase
      .from("support_tickets")
      .select("id", { count: "exact", head: true })
      .eq("status", "in_progress"),
    supabase
      .from("support_tickets")
      .select("id", { count: "exact", head: true })
      .eq("status", "resolved"),
  ]);

  const hasError = Boolean(
    listRes.error ||
      openRes.error ||
      inProgressRes.error ||
      resolvedRes.error ||
      profileSearchError
  );

  if (listRes.error) {
    return {
      items: [],
      totalCount: 0,
      page,
      pageSize,
      totalPages: 0,
      counts: {
        openCount: 0,
        inProgressCount: 0,
        resolvedCount: 0,
      },
      hasError: true,
    };
  }

  const rawRows = (listRes.data ?? []) as Array<{
    id: string;
    sender_id: string;
    sender_role: string;
    category: string;
    subject: string;
    status: string;
    last_message_at: string;
    created_at: string;
    resolved_at: string | null;
  }>;

  const senderIds = Array.from(new Set(rawRows.map((row) => row.sender_id)));
  const profileMap = new Map<
    string,
    { fullName: string; email: string | null }
  >();
  let profileReadError: unknown = null;

  if (senderIds.length > 0) {
    const profileResult = await supabase
      .from("profiles")
      .select("id, full_name, email")
      .in("id", senderIds);
    profileReadError = profileResult.error;

    for (const profile of (profileResult.data ?? []) as Array<{
      id: string;
      full_name: string | null;
      email: string | null;
    }>) {
      profileMap.set(profile.id, {
        fullName: profile.full_name?.trim() || "Registered User",
        email: profile.email ?? null,
      });
    }
  }

  const totalCount = listRes.count ?? rawRows.length;
  const totalPages = totalCount > 0 ? Math.ceil(totalCount / pageSize) : 0;

  return {
    items: rawRows.map((row) => {
      const sender = profileMap.get(row.sender_id);
      return {
        id: row.id,
        senderId: row.sender_id,
        senderRole: normalizeSenderRole(row.sender_role),
        senderName: sender?.fullName ?? "Registered User",
        senderEmail: sender?.email ?? null,
        category: normalizeCategory(row.category),
        subject: row.subject,
        status: normalizeStatus(row.status),
        lastMessageAt: row.last_message_at,
        createdAt: row.created_at,
        resolvedAt: row.resolved_at,
      };
    }),
    totalCount,
    page,
    pageSize,
    totalPages,
    counts: {
      openCount: openRes.count ?? 0,
      inProgressCount: inProgressRes.count ?? 0,
      resolvedCount: resolvedRes.count ?? 0,
    },
    hasError: hasError || Boolean(profileReadError),
  };
}

/**
 * Loads complete support ticket thread & sender profile details for Admin.
 */
export async function getAdminSupportTicketDetail(
  ticketId: string
): Promise<AdminSupportTicketDetail | null> {
  await connection();
  const user = await getCurrentUser();
  if (!user || user.role !== "admin" || !user.isActive) {
    throw new Error("Active administrator privileges are required.");
  }

  if (!isValidSupportUuid(ticketId)) {
    return null;
  }

  const normalizedId = ticketId.trim().toLowerCase();
  const supabase = await createClient();

  const [ticketRes, messagesRes] = await Promise.all([
    supabase
      .from("support_tickets")
      .select(
        "id, sender_id, sender_role, category, subject, status, last_message_at, resolved_at, resolved_by, created_at, updated_at"
      )
      .eq("id", normalizedId)
      .maybeSingle(),
    supabase
      .from("support_messages")
      .select("id, ticket_id, sender_id, sender_role, body, created_at")
      .eq("ticket_id", normalizedId)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true }),
  ]);

  if (ticketRes.error) {
    throw new Error("Failed to load the admin support ticket.");
  }
  if (!ticketRes.data) {
    return null;
  }
  if (messagesRes.error) {
    throw new Error("Failed to load the admin support conversation.");
  }

  const ticket = ticketRes.data as {
    id: string;
    sender_id: string;
    sender_role: string;
    category: string;
    subject: string;
    status: string;
    last_message_at: string;
    resolved_at: string | null;
    resolved_by: string | null;
    created_at: string;
    updated_at: string;
  };

  const rawMessages = (messagesRes.data ?? []) as Array<{
    id: string;
    ticket_id: string;
    sender_id: string;
    sender_role: string;
    body: string;
    created_at: string;
  }>;

  const profileIds = Array.from(
    new Set([
      ticket.sender_id,
      ...(ticket.resolved_by ? [ticket.resolved_by] : []),
      ...rawMessages.map((m) => m.sender_id),
    ])
  );

  const [profilesRes, publicProfilesRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, email, phone, is_active")
      .in("id", profileIds),
    supabase
      .from("public_profiles")
      .select("id, display_name, host_display_name")
      .in("id", [ticket.sender_id]),
  ]);

  const profileMap = new Map<
    string,
    {
      fullName: string;
      email: string | null;
      phone: string | null;
      isActive: boolean;
    }
  >();
  for (const p of (profilesRes.data ?? []) as Array<{
    id: string;
    full_name: string | null;
    email: string | null;
    phone: string | null;
    is_active: boolean;
  }>) {
    profileMap.set(p.id, {
      fullName: p.full_name?.trim() || "Registered User",
      email: p.email ?? null,
      phone: p.phone ?? null,
      isActive: Boolean(p.is_active),
    });
  }

  const pubProfile = ((publicProfilesRes.data ?? []) as Array<{
    id: string;
    display_name: string | null;
    host_display_name: string | null;
  }>)[0];

  const senderProfile = profileMap.get(ticket.sender_id);
  const senderRole = normalizeSenderRole(ticket.sender_role);
  const senderName = senderProfile?.fullName ?? "Registered User";
  const senderDisplayName =
    (senderRole === "owner" ? pubProfile?.host_display_name : null) ??
    pubProfile?.display_name ??
    senderName;

  const resolverName = ticket.resolved_by
    ? profileMap.get(ticket.resolved_by)?.fullName ?? "Administrator"
    : null;

  return {
    id: ticket.id,
    senderId: ticket.sender_id,
    senderRole,
    senderName,
    senderDisplayName,
    senderEmail: senderProfile?.email ?? null,
    senderPhone: senderProfile?.phone ?? null,
    senderIsActive: senderProfile?.isActive ?? true,
    category: normalizeCategory(ticket.category),
    subject: ticket.subject,
    status: normalizeStatus(ticket.status),
    lastMessageAt: ticket.last_message_at,
    resolvedAt: ticket.resolved_at,
    resolvedByName: resolverName,
    createdAt: ticket.created_at,
    updatedAt: ticket.updated_at,
    messages: rawMessages.map((msg) => {
      const msgRole = normalizeMessageRole(msg.sender_role);
      const msgName = profileMap.get(msg.sender_id)?.fullName;
      return {
        id: msg.id,
        ticketId: msg.ticket_id,
        senderId: msg.sender_id,
        senderRole: msgRole,
        senderLabel:
          msgRole === "admin"
            ? msgName
              ? `${msgName} (Support)`
              : "HostelHelp Support"
            : senderName,
        body: msg.body,
        createdAt: msg.created_at,
      };
    }),
  };
}
