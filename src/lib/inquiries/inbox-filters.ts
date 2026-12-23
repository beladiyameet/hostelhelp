import { INQUIRY_STATUSES, type InquiryStatus } from "@/lib/inquiries/constants";
import type { InquiryListItem } from "@/lib/inquiries/data";

export interface InquiryInboxFilters {
  status: InquiryStatus | "all";
  search: string;
  unreadOnly: boolean;
  propertyId: string;
}

export function readInquiryInboxFilters(params: Pick<URLSearchParams, "getAll">): InquiryInboxFilters {
  const [status, ...extraStatuses] = params.getAll("status");
  const [search, ...extraSearch] = params.getAll("q");
  const [unread, ...extraUnread] = params.getAll("unread");
  const [propertyId, ...extraPropertyIds] = params.getAll("property");
  return {
    status: !extraStatuses.length && INQUIRY_STATUSES.includes(status as InquiryStatus)
      ? (status as InquiryStatus)
      : "all",
    search: extraSearch.length ? "" : search ?? "",
    unreadOnly: !extraUnread.length && unread === "1",
    propertyId:
      !extraPropertyIds.length && propertyId ? propertyId : "all",
  };
}

export function buildInquiryInboxHref(
  filters: InquiryInboxFilters,
  basePath = "/dashboard/inquiries"
): string {
  const params = new URLSearchParams();
  if (filters.status !== "all") params.set("status", filters.status);
  if (filters.search.trim()) params.set("q", filters.search);
  if (filters.unreadOnly) params.set("unread", "1");
  if (filters.propertyId !== "all") params.set("property", filters.propertyId);
  const query = params.toString();
  return query ? `${basePath}?${query}` : basePath;
}

export function filterInquiryInbox<
  T extends Pick<InquiryListItem, "status" | "unreadCount" | "property" | "initialMessage" | "roomOption"> &
    Partial<Pick<InquiryListItem, "counterparty">>
>(
  items: readonly T[],
  filters: InquiryInboxFilters,
): T[] {
  const search = filters.search.trim().toLowerCase();
  return items.filter((item) =>
    (filters.status === "all" || item.status === filters.status) &&
    (!filters.unreadOnly || (Number.isFinite(item.unreadCount) && item.unreadCount > 0)) &&
    (!search || [
      item.property?.title,
      item.initialMessage,
      item.roomOption?.label,
      item.counterparty?.displayName,
    ].some((value) => value?.toLowerCase().includes(search))) &&
    (filters.propertyId === "all" ||
      item.property?.id === filters.propertyId)
  );
}

export function applyUnreadSnapshot<T extends { id: string; unreadCount: number }>(
  items: T[], snapshot?: ReadonlyMap<string, number>
): T[] {
  if (!snapshot) return items;
  return items.map(item => ({ ...item, unreadCount: snapshot.get(item.id) ?? 0 }));
}

export function getInquiryInboxEmptyState(filters: InquiryInboxFilters, totalUnread = 0) {
  if (
    totalUnread > 0 || filters.status !== "all" ||
    filters.search.trim() ||
    filters.propertyId !== "all"
  ) {
    return {
      title: "No matching inquiries",
      description: "No inquiries in the current results match these filters.",
      action: "Clear filters",
    };
  }

  return {
    title: "You’re all caught up!",
    description: "You have no unread conversations in the current results.",
    action: "View all inquiries",
  };
}
