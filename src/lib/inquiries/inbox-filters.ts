import { INQUIRY_STATUSES, type InquiryStatus } from "@/lib/inquiries/constants";
import type { InquiryListItem } from "@/lib/inquiries/data";

export interface InquiryInboxFilters {
  status: InquiryStatus | "all";
  search: string;
  unreadOnly: boolean;
}

export function readInquiryInboxFilters(params: Pick<URLSearchParams, "getAll">): InquiryInboxFilters {
  const [status, ...extraStatuses] = params.getAll("status");
  const [search, ...extraSearch] = params.getAll("q");
  const [unread, ...extraUnread] = params.getAll("unread");
  return {
    status: !extraStatuses.length && INQUIRY_STATUSES.includes(status as InquiryStatus)
      ? (status as InquiryStatus)
      : "all",
    search: extraSearch.length ? "" : search ?? "",
    unreadOnly: !extraUnread.length && unread === "1",
  };
}

export function buildInquiryInboxHref(filters: InquiryInboxFilters): string {
  const params = new URLSearchParams();
  if (filters.status !== "all") params.set("status", filters.status);
  if (filters.search.trim()) params.set("q", filters.search);
  if (filters.unreadOnly) params.set("unread", "1");
  const query = params.toString();
  return query ? "/dashboard/inquiries?" + query : "/dashboard/inquiries";
}

export function filterInquiryInbox<T extends Pick<InquiryListItem, "status" | "unreadCount" | "property" | "initialMessage" | "roomOption">>(
  items: readonly T[],
  filters: InquiryInboxFilters,
): T[] {
  const search = filters.search.trim().toLowerCase();
  return items.filter((item) =>
    (filters.status === "all" || item.status === filters.status) &&
    (!filters.unreadOnly || (Number.isFinite(item.unreadCount) && item.unreadCount > 0)) &&
    (!search || [item.property?.title, item.initialMessage, item.roomOption?.label]
      .some((value) => value?.toLowerCase().includes(search)))
  );
}

export function getInquiryInboxEmptyState(filters: InquiryInboxFilters) {
  if (filters.status !== "all" || filters.search.trim()) {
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
