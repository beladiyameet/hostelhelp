import "server-only";
import { cache } from "react";

import { connection } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import {
  ACTIVE_INQUIRY_STATUSES,
  DEFAULT_INQUIRY_LIST_LIMIT,
  DEFAULT_MESSAGES_PAGE_SIZE,
  MAX_INQUIRY_LIST_LIMIT,
  MAX_MESSAGES_PAGE_SIZE,
  type InquiryStatus,
} from "@/lib/inquiries/constants";
import {
  getAllowedStatusTransitionsForRole,
  isActiveInquiryStatus,
  isValidUuid,
} from "@/lib/inquiries/validation";
import { createClient } from "@/lib/supabase/server";

export interface InquiryParticipantSummary {
  id: string;
  displayName: string;
  hostDisplayName: string | null;
  userType: string | null;
  isVerifiedOwner: boolean;
}

export interface InquiryPropertySummary {
  id: string;
  title: string;
  slug: string;
  locality: string;
  propertyType: string;
  isPubliclyVisible: boolean;
  coverImageId: string | null;
  coverImageUrl: string | null;
  coverImageAlt: string | null;
}

export interface InquiryRoomSummary {
  id: string;
  label: string;
  roomType: string;
  monthlyRentInr: number;
  availableBeds: number;
  isAvailable: boolean;
}

export interface InquiryListItem {
  id: string;
  conversationId: string | null;
  status: InquiryStatus;
  occupantCount: number;
  preferredMoveInDate: string | null;
  initialMessage: string;
  createdAt: string;
  updatedAt: string;
  lastMessageAt: string;
  unreadCount: number;
  property: InquiryPropertySummary | null;
  roomOption: InquiryRoomSummary | null;
  counterparty: InquiryParticipantSummary | null;
}

export interface ActivePropertyInquirySummary {
  inquiryId: string;
  conversationId: string;
  status: InquiryStatus;
  roomOptionId: string | null;
  occupantCount: number;
  preferredMoveInDate: string | null;
  createdAt: string;
}

export interface InitialInquiryTimelineEntry {
  kind: "initial_inquiry";
  inquiryId: string;
  senderId: string;
  senderDisplayName: string;
  body: string;
  occupantCount: number;
  preferredMoveInDate: string | null;
  roomOptionLabel: string | null;
  createdAt: string;
}

export interface ConversationDetail {
  id: string;
  inquiryId: string;
  propertyId: string;
  seekerId: string;
  ownerId: string;
  viewerRole: "seeker" | "owner" | "admin";
  status: InquiryStatus;
  isActive: boolean;
  canSendMessages: boolean;
  allowedStatusTransitions: readonly InquiryStatus[];
  unreadCountForViewer: number;
  seekerUnreadCount: number;
  ownerUnreadCount: number;
  lastMessageAt: string;
  createdAt: string;
  inquiry: {
    id: string;
    status: InquiryStatus;
    occupantCount: number;
    preferredMoveInDate: string | null;
    initialMessage: string;
    createdAt: string;
    updatedAt: string;
  };
  initialTimelineEntry: InitialInquiryTimelineEntry;
  property: InquiryPropertySummary | null;
  roomOption: InquiryRoomSummary | null;
  seekerProfile: InquiryParticipantSummary | null;
  ownerProfile: InquiryParticipantSummary | null;
  counterparty: InquiryParticipantSummary | null;
}

export interface ConversationMessageItem {
  id: string;
  conversationId: string;
  senderId: string;
  body: string;
  replyToMessageId?: string | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface ConversationMessageCursor {
  createdAt: string;
  messageId: string;
}

export interface ConversationMessagesPage {
  messages: ConversationMessageItem[];
  hasMore: boolean;
  nextCursor: ConversationMessageCursor | null;
}

export interface UnreadInboxCounts {
  byInquiry?: ReadonlyMap<string, number>;
  totalUnread: number;
  conversationsWithUnread: number;
  pendingResponseCount: number;
  hasError?: boolean;
}

interface RawInquiryRow {
  id: string;
  property_id: string;
  room_option_id: string | null;
  seeker_id: string;
  owner_id: string;
  preferred_move_in_date: string | null;
  occupant_count: number;
  initial_message: string;
  status: string;
  created_at: string;
  updated_at: string;
}

interface RawConversationRow {
  id: string;
  inquiry_id: string;
  property_id: string;
  seeker_id: string;
  owner_id: string;
  last_message_at: string;
  seeker_unread_count: number;
  owner_unread_count: number;
  created_at: string;
}

interface RawPropertyRow {
  id: string;
  title: string;
  slug: string;
  locality: string;
  property_type: string;
  status: string;
  is_available: boolean;
  archived_at: string | null;
}

interface RawPropertyImageRow {
  id: string;
  property_id: string;
  storage_path: string;
  is_cover: boolean;
  sort_order: number;
  alt_text: string | null;
}

interface RawRoomOptionRow {
  id: string;
  label: string;
  room_type: string;
  monthly_rent_inr: number;
  available_beds: number;
  is_available: boolean;
}

interface RawPublicProfileRow {
  id: string;
  display_name: string;
  host_display_name: string | null;
  user_type: string | null;
  is_verified_owner: boolean;
}

function clampListLimit(value?: number): number {
  if (!value || !Number.isFinite(value)) return DEFAULT_INQUIRY_LIST_LIMIT;
  return Math.min(Math.max(Math.trunc(value), 1), MAX_INQUIRY_LIST_LIMIT);
}

function clampMessagesLimit(value?: number): number {
  if (!value || !Number.isFinite(value)) return DEFAULT_MESSAGES_PAGE_SIZE;
  return Math.min(Math.max(Math.trunc(value), 1), MAX_MESSAGES_PAGE_SIZE);
}

function isPropertyPubliclyVisible(prop: RawPropertyRow): boolean {
  return (
    prop.status === "approved" &&
    prop.is_available === true &&
    prop.archived_at === null
  );
}

function mapParticipantSummary(
  row: RawPublicProfileRow | undefined
): InquiryParticipantSummary | null {
  if (!row) return null;
  return {
    id: row.id,
    displayName: row.display_name,
    hostDisplayName: row.host_display_name,
    userType: row.user_type,
    isVerifiedOwner: Boolean(row.is_verified_owner),
  };
}

function pickCoverImageByProperty(
  rows: RawPropertyImageRow[]
): Map<string, RawPropertyImageRow> {
  const map = new Map<string, RawPropertyImageRow>();
  for (const row of rows) {
    if (!map.has(row.property_id)) {
      map.set(row.property_id, row);
    }
  }
  return map;
}

function buildPropertySummary(
  prop: RawPropertyRow | undefined,
  coverImg: RawPropertyImageRow | undefined,
  signedFallbackUrl: string | null = null
): InquiryPropertySummary | null {
  if (!prop) return null;
  const publiclyVisible = isPropertyPubliclyVisible(prop);
  const coverImageUrl = coverImg
    ? publiclyVisible
      ? `/api/property-images/${coverImg.id}`
      : signedFallbackUrl
    : null;

  return {
    id: prop.id,
    title: prop.title,
    slug: prop.slug,
    locality: prop.locality,
    propertyType: prop.property_type,
    isPubliclyVisible: publiclyVisible,
    coverImageId: coverImg?.id ?? null,
    coverImageUrl,
    coverImageAlt: coverImg?.alt_text ?? null,
  };
}

function mapRoomSummary(
  row: RawRoomOptionRow | undefined
): InquiryRoomSummary | null {
  if (!row) return null;
  return {
    id: row.id,
    label: row.label,
    roomType: row.room_type,
    monthlyRentInr: row.monthly_rent_inr,
    availableBeds: row.available_beds,
    isAvailable: row.is_available,
  };
}

async function hydrateInquiryList(
  rawInquiries: RawInquiryRow[],
  viewerRole: "seeker" | "owner"
): Promise<InquiryListItem[]> {
  if (rawInquiries.length === 0) return [];

  const supabase = await createClient();
  const inquiryIds = rawInquiries.map((inq) => inq.id);
  const propertyIds = Array.from(
    new Set(rawInquiries.map((inq) => inq.property_id))
  );
  const roomOptionIds = Array.from(
    new Set(
      rawInquiries
        .map((inq) => inq.room_option_id)
        .filter((id): id is string => Boolean(id))
    )
  );
  const counterpartyIds = Array.from(
    new Set(
      rawInquiries.map((inq) =>
        viewerRole === "seeker" ? inq.owner_id : inq.seeker_id
      )
    )
  );

  const [convRes, propRes, imgRes, roomRes, profileRes] = await Promise.all([
    supabase
      .from("conversations")
      .select(
        "id, inquiry_id, property_id, seeker_id, owner_id, last_message_at, seeker_unread_count, owner_unread_count, created_at"
      )
      .in("inquiry_id", inquiryIds),
    supabase
      .from("properties")
      .select(
        "id, title, slug, locality, property_type, status, is_available, archived_at"
      )
      .in("id", propertyIds),
    supabase
      .from("property_images")
      .select("id, property_id, storage_path, is_cover, sort_order, alt_text")
      .in("property_id", propertyIds)
      .order("is_cover", { ascending: false })
      .order("sort_order", { ascending: true }),
    roomOptionIds.length > 0
      ? supabase
          .from("room_options")
          .select(
            "id, label, room_type, monthly_rent_inr, available_beds, is_available"
          )
          .in("id", roomOptionIds)
      : Promise.resolve({ data: [] as RawRoomOptionRow[], error: null }),
    counterpartyIds.length > 0
      ? supabase
          .from("public_profiles")
          .select(
            "id, display_name, host_display_name, user_type, is_verified_owner"
          )
          .in("id", counterpartyIds)
      : Promise.resolve({ data: [] as RawPublicProfileRow[], error: null }),
  ]);

  const convByInquiry = new Map(
    ((convRes.data ?? []) as RawConversationRow[]).map((c) => [c.inquiry_id, c])
  );
  const propById = new Map(
    ((propRes.data ?? []) as RawPropertyRow[]).map((p) => [p.id, p])
  );
  const coverByProp = pickCoverImageByProperty(
    (imgRes.data ?? []) as RawPropertyImageRow[]
  );
  const roomById = new Map(
    ((roomRes.data ?? []) as RawRoomOptionRow[]).map((r) => [r.id, r])
  );
  const profileById = new Map(
    ((profileRes.data ?? []) as RawPublicProfileRow[]).map((p) => [p.id, p])
  );

  const items: InquiryListItem[] = rawInquiries.map((inq) => {
    const conv = convByInquiry.get(inq.id);
    const prop = propById.get(inq.property_id);
    const coverImg = coverByProp.get(inq.property_id);
    const room = inq.room_option_id
      ? roomById.get(inq.room_option_id)
      : undefined;
    const counterpartyId =
      viewerRole === "seeker" ? inq.owner_id : inq.seeker_id;
    const counterparty = mapParticipantSummary(profileById.get(counterpartyId));

    const unreadCount = conv
      ? viewerRole === "seeker"
        ? conv.seeker_unread_count
        : conv.owner_unread_count
      : 0;

    return {
      id: inq.id,
      conversationId: conv?.id ?? null,
      status: inq.status as InquiryStatus,
      occupantCount: inq.occupant_count,
      preferredMoveInDate: inq.preferred_move_in_date,
      initialMessage: inq.initial_message,
      createdAt: inq.created_at,
      updatedAt: inq.updated_at,
      lastMessageAt: conv?.last_message_at ?? inq.created_at,
      unreadCount,
      property: buildPropertySummary(prop, coverImg),
      roomOption: mapRoomSummary(room),
      counterparty,
    };
  });

  items.sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));
  return items;
}

/**
 * Retrieves inquiries submitted by the authenticated Seeker, ordered by latest activity.
 * Never returns data for other seekers or exposes private profile fields.
 */
export async function getSeekerInquiries(options?: {
  status?: InquiryStatus;
  limit?: number;
}): Promise<InquiryListItem[]> {
  return (await getSeekerInquiryListResult(options)).items;
}

export async function getSeekerInquiryListResult(options?: {
  status?: InquiryStatus;
  limit?: number;
}): Promise<{ items: InquiryListItem[]; hasError: boolean }> {
  await connection();
  const user = await getCurrentUser();
  if (!user || user.role !== "seeker") {
    return { items: [], hasError: false };
  }

  const supabase = await createClient();
  let query = supabase
    .from("inquiries")
    .select(
      "id, property_id, room_option_id, seeker_id, owner_id, preferred_move_in_date, occupant_count, initial_message, status, created_at, updated_at"
    )
    .eq("seeker_id", user.id)
    .order("created_at", { ascending: false })
    .limit(clampListLimit(options?.limit));

  if (options?.status) {
    query = query.eq("status", options.status);
  }

  const { data, error } = await query;
  if (error || !data) {
    return { items: [], hasError: true };
  }

  return { items: await hydrateInquiryList(data as RawInquiryRow[], "seeker"), hasError: false };
}

/**
 * Retrieves inquiries assigned to the authenticated Owner, ordered by latest activity.
 * Never exposes private seeker email or phone details.
 */
export async function getOwnerInquiries(options?: {
  status?: InquiryStatus;
  propertyId?: string;
  limit?: number;
}): Promise<InquiryListItem[]> {
  return (await getOwnerInquiryListResult(options)).items;
}

export async function getOwnerInquiryListResult(options?: {
  status?: InquiryStatus;
  propertyId?: string;
  limit?: number;
}): Promise<{ items: InquiryListItem[]; hasError: boolean }> {
  await connection();
  const user = await getCurrentUser();
  if (!user || user.role !== "owner") {
    return { items: [], hasError: false };
  }

  const supabase = await createClient();
  let query = supabase
    .from("inquiries")
    .select(
      "id, property_id, room_option_id, seeker_id, owner_id, preferred_move_in_date, occupant_count, initial_message, status, created_at, updated_at"
    )
    .eq("owner_id", user.id)
    .order("created_at", { ascending: false })
    .limit(clampListLimit(options?.limit));

  if (options?.status) {
    query = query.eq("status", options.status);
  }
  if (options?.propertyId && isValidUuid(options.propertyId)) {
    query = query.eq("property_id", options.propertyId);
  }

  const { data, error } = await query;
  if (error || !data) {
    return { items: [], hasError: true };
  }

  return {
    items: await hydrateInquiryList(data as RawInquiryRow[], "owner"),
    hasError: false,
  };
}

/**
 * Finds an existing active inquiry + linked conversation for the current authenticated Seeker and property.
 */
export async function getActiveInquiryForPropertyAndSeeker(
  propertyId: string
): Promise<ActivePropertyInquirySummary | null> {
  await connection();
  if (!isValidUuid(propertyId)) {
    return null;
  }

  const user = await getCurrentUser();
  if (!user || user.role !== "seeker") {
    return null;
  }

  const supabase = await createClient();
  const { data: inquiry, error } = await supabase
    .from("inquiries")
    .select(
      "id, status, room_option_id, occupant_count, preferred_move_in_date, created_at"
    )
    .eq("property_id", propertyId)
    .eq("seeker_id", user.id)
    .in("status", ACTIVE_INQUIRY_STATUSES)
    .maybeSingle();

  if (error || !inquiry) {
    return null;
  }

  const { data: conversation } = await supabase
    .from("conversations")
    .select("id")
    .eq("inquiry_id", inquiry.id)
    .maybeSingle();

  if (!conversation) {
    return null;
  }

  return {
    inquiryId: inquiry.id,
    conversationId: conversation.id,
    status: inquiry.status as InquiryStatus,
    roomOptionId: inquiry.room_option_id,
    occupantCount: inquiry.occupant_count,
    preferredMoveInDate: inquiry.preferred_move_in_date,
    createdAt: inquiry.created_at,
  };
}

/**
 * Retrieves full conversation context for an authenticated participant (or admin per RLS),
 * including inquiry metadata, initial inquiry timeline entry, property summary, and counterparty public profile.
 */
export async function getConversationDetailForParticipant(
  conversationId: string
): Promise<ConversationDetail | null> {
  await connection();
  if (!isValidUuid(conversationId)) {
    return null;
  }

  const user = await getCurrentUser();
  if (!user) {
    return null;
  }

  const supabase = await createClient();
  const { data: conv, error: convErr } = await supabase
    .from("conversations")
    .select(
      "id, inquiry_id, property_id, seeker_id, owner_id, last_message_at, seeker_unread_count, owner_unread_count, created_at"
    )
    .eq("id", conversationId)
    .maybeSingle();

  if (convErr || !conv) {
    return null;
  }

  const typedConv = conv as RawConversationRow;
  const isSeekerParticipant = typedConv.seeker_id === user.id;
  const isOwnerParticipant = typedConv.owner_id === user.id;
  const isParticipant = isSeekerParticipant || isOwnerParticipant;

  if (!isParticipant && user.role !== "admin") {
    return null;
  }

  const viewerRole: "seeker" | "owner" | "admin" = isSeekerParticipant
    ? "seeker"
    : isOwnerParticipant
      ? "owner"
      : "admin";

  const { data: inquiry, error: inqErr } = await supabase
    .from("inquiries")
    .select(
      "id, property_id, room_option_id, seeker_id, owner_id, preferred_move_in_date, occupant_count, initial_message, status, created_at, updated_at"
    )
    .eq("id", typedConv.inquiry_id)
    .maybeSingle();

  if (inqErr || !inquiry) {
    return null;
  }

  const typedInq = inquiry as RawInquiryRow;

  const [propRes, imgRes, roomRes, profilesRes] = await Promise.all([
    supabase
      .from("properties")
      .select(
        "id, title, slug, locality, property_type, status, is_available, archived_at"
      )
      .eq("id", typedConv.property_id)
      .maybeSingle(),
    supabase
      .from("property_images")
      .select("id, property_id, storage_path, is_cover, sort_order, alt_text")
      .eq("property_id", typedConv.property_id)
      .order("is_cover", { ascending: false })
      .order("sort_order", { ascending: true })
      .limit(1),
    typedInq.room_option_id
      ? supabase
          .from("room_options")
          .select(
            "id, label, room_type, monthly_rent_inr, available_beds, is_available"
          )
          .eq("id", typedInq.room_option_id)
          .maybeSingle()
      : Promise.resolve({ data: null as RawRoomOptionRow | null, error: null }),
    supabase
      .from("public_profiles")
      .select(
        "id, display_name, host_display_name, user_type, is_verified_owner"
      )
      .in("id", [typedConv.seeker_id, typedConv.owner_id]),
  ]);

  const rawProp = propRes.data as RawPropertyRow | null;
  const rawImg = ((imgRes.data ?? []) as RawPropertyImageRow[])[0];

  let signedOwnerFallbackUrl: string | null = null;
  if (
    rawProp &&
    !isPropertyPubliclyVisible(rawProp) &&
    rawImg?.storage_path &&
    (viewerRole === "owner" || viewerRole === "admin")
  ) {
    const { data: signed } = await supabase.storage
      .from("property-images")
      .createSignedUrl(rawImg.storage_path, 3600);
    signedOwnerFallbackUrl = signed?.signedUrl ?? null;
  }

  const profilesById = new Map(
    ((profilesRes.data ?? []) as RawPublicProfileRow[]).map((p) => [p.id, p])
  );
  const seekerProfile = mapParticipantSummary(
    profilesById.get(typedConv.seeker_id)
  );
  const ownerProfile = mapParticipantSummary(
    profilesById.get(typedConv.owner_id)
  );
  const counterparty =
    viewerRole === "seeker"
      ? ownerProfile
      : viewerRole === "owner"
        ? seekerProfile
        : ownerProfile;

  const status = typedInq.status as InquiryStatus;
  const isActive = isActiveInquiryStatus(status);
  const roomOption = mapRoomSummary(
    (roomRes.data as RawRoomOptionRow | null) ?? undefined
  );

  return {
    id: typedConv.id,
    inquiryId: typedConv.inquiry_id,
    propertyId: typedConv.property_id,
    seekerId: typedConv.seeker_id,
    ownerId: typedConv.owner_id,
    viewerRole,
    status,
    isActive,
    canSendMessages: isParticipant && isActive,
    allowedStatusTransitions:
      viewerRole === "seeker" || viewerRole === "owner"
        ? getAllowedStatusTransitionsForRole(viewerRole, status)
        : [],
    unreadCountForViewer:
      viewerRole === "seeker"
        ? typedConv.seeker_unread_count
        : viewerRole === "owner"
          ? typedConv.owner_unread_count
          : 0,
    seekerUnreadCount: typedConv.seeker_unread_count,
    ownerUnreadCount: typedConv.owner_unread_count,
    lastMessageAt: typedConv.last_message_at,
    createdAt: typedConv.created_at,
    inquiry: {
      id: typedInq.id,
      status,
      occupantCount: typedInq.occupant_count,
      preferredMoveInDate: typedInq.preferred_move_in_date,
      initialMessage: typedInq.initial_message,
      createdAt: typedInq.created_at,
      updatedAt: typedInq.updated_at,
    },
    initialTimelineEntry: {
      kind: "initial_inquiry",
      inquiryId: typedInq.id,
      senderId: typedInq.seeker_id,
      senderDisplayName: seekerProfile?.displayName ?? "Seeker",
      body: typedInq.initial_message,
      occupantCount: typedInq.occupant_count,
      preferredMoveInDate: typedInq.preferred_move_in_date,
      roomOptionLabel: roomOption?.label ?? null,
      createdAt: typedInq.created_at,
    },
    property: buildPropertySummary(
      rawProp ?? undefined,
      rawImg,
      signedOwnerFallbackUrl
    ),
    roomOption,
    seekerProfile,
    ownerProfile,
    counterparty,
  };
}

const ISO_TIMESTAMP_PATTERN =
  /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}(?::?\d{2})?)$/;

function isValidMessageCursor(
  cursor: ConversationMessageCursor
): boolean {
  if (
    typeof cursor.createdAt !== "string" ||
    typeof cursor.messageId !== "string"
  ) {
    return false;
  }
  const createdAt = cursor.createdAt.trim();
  return (
    ISO_TIMESTAMP_PATTERN.test(createdAt) &&
    !Number.isNaN(Date.parse(createdAt)) &&
    isValidUuid(cursor.messageId)
  );
}

/**
 * Retrieves paginated messages for a conversation in chronological order (oldest-in-page to newest).
 * Fetches limit+1 rows in deterministic descending order (created_at DESC, id DESC) under
 * authenticated RLS using a composite (createdAt, messageId) keyset cursor, then reverses for display.
 */
export async function getConversationMessages(
  conversationId: string,
  options?: { cursor?: ConversationMessageCursor | null; limit?: number }
): Promise<ConversationMessagesPage> {
  await connection();
  if (!isValidUuid(conversationId)) {
    return { messages: [], hasMore: false, nextCursor: null };
  }

  if (options?.cursor != null && !isValidMessageCursor(options.cursor)) {
    return { messages: [], hasMore: false, nextCursor: null };
  }

  const user = await getCurrentUser();
  if (!user) {
    return { messages: [], hasMore: false, nextCursor: null };
  }

  const pageSize = clampMessagesLimit(options?.limit);
  const supabase = await createClient();

  const { data: conv } = await supabase
    .from("conversations")
    .select("id, seeker_id, owner_id")
    .eq("id", conversationId)
    .maybeSingle();

  if (!conv) {
    return { messages: [], hasMore: false, nextCursor: null };
  }

  const isParticipant = conv.seeker_id === user.id || conv.owner_id === user.id;
  if (!isParticipant && user.role !== "admin") {
    return { messages: [], hasMore: false, nextCursor: null };
  }

  let query = supabase
    .from("messages")
    .select("id, conversation_id, sender_id, body, reply_to_message_id, is_read, read_at, created_at")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(pageSize + 1);

  if (options?.cursor) {
    const cursorCreatedAt = options.cursor.createdAt.trim();
    const cursorMessageId = options.cursor.messageId.trim();
    query = query.or(
      `created_at.lt.${cursorCreatedAt},and(created_at.eq.${cursorCreatedAt},id.lt.${cursorMessageId})`
    );
  }

  const { data: rows, error } = await query;
  if (error || !rows || rows.length === 0) {
    return { messages: [], hasMore: false, nextCursor: null };
  }

  const hasMore = rows.length > pageSize;
  const pageSlice = (hasMore ? rows.slice(0, pageSize) : rows).reverse();

  const messages: ConversationMessageItem[] = pageSlice.map((row) => ({
    id: row.id,
    conversationId: row.conversation_id,
    senderId: row.sender_id,
    body: row.body,
    replyToMessageId: (row as { reply_to_message_id?: string | null }).reply_to_message_id ?? null,
    isRead: row.is_read,
    readAt: row.read_at,
    createdAt: row.created_at,
  }));

  const oldestInPage = messages[0];

  return {
    messages,
    hasMore,
    nextCursor:
      hasMore && oldestInPage
        ? {
            createdAt: oldestInPage.createdAt,
            messageId: oldestInPage.id,
          }
        : null,
  };
}

/**
 * Returns unread message totals for the authenticated Seeker or Owner, plus
 * the count of open inquiries awaiting a first response for Owners.
 */
// Request-scoped: the header and inbox must use the same read snapshot.
export const getUnreadInboxCounts = cache(async (): Promise<UnreadInboxCounts> => {
  await connection();
  const user = await getCurrentUser();
  if (!user || (user.role !== "seeker" && user.role !== "owner")) {
    return {
      totalUnread: 0,
      conversationsWithUnread: 0,
      pendingResponseCount: 0,
      hasError: false,
    };
  }

  const supabase = await createClient();
  const isSeeker = user.role === "seeker";

  const [convRes, openInquiriesRes] = await Promise.all([
    supabase
      .from("conversations")
      .select("inquiry_id, seeker_unread_count, owner_unread_count", { count: "exact" })
      .eq(isSeeker ? "seeker_id" : "owner_id", user.id)
      .gt(isSeeker ? "seeker_unread_count" : "owner_unread_count", 0),
    isSeeker
      ? Promise.resolve({ count: 0, error: null })
      : supabase
          .from("inquiries")
          .select("id", { count: "exact", head: true })
          .eq("owner_id", user.id)
          .eq("status", "open"),
  ]);

  const rows = !convRes.error && convRes.data ? convRes.data : [];
  const byInquiry = new Map<string, number>();
  let totalUnread = 0;
  for (const row of rows) {
    const count = isSeeker ? row.seeker_unread_count : row.owner_unread_count;
    byInquiry.set(row.inquiry_id, count);
    totalUnread += count;
  }

  const pendingResponseCount =
    !isSeeker && !openInquiriesRes.error && typeof openInquiriesRes.count === "number"
      ? openInquiriesRes.count
      : 0;

  const incomplete = Boolean(convRes.error || convRes.count !== rows.length);
  return {
    byInquiry: incomplete ? undefined : byInquiry,
    totalUnread: incomplete ? 0 : totalUnread,
    conversationsWithUnread: rows.length,
    pendingResponseCount,
    hasError: incomplete || Boolean(openInquiriesRes.error),
  };
});
