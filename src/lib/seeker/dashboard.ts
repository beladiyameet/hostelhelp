import { buildDiscoverySearchUrl } from "@/lib/discovery/search-params";
import type {
  CachedCityItem,
  CachedCollegeItem,
} from "@/lib/discovery/catalogs";

export function buildPersonalizedSeekerSearchUrl({
  cityId,
  collegeId,
  cities,
  colleges,
}: {
  cityId: string | null;
  collegeId: string | null;
  cities: readonly CachedCityItem[];
  colleges: readonly CachedCollegeItem[];
}): string {
  const city = cityId
    ? cities.find((item) => item.id.toLowerCase() === cityId.toLowerCase())
    : null;
  if (!city) return "/search";

  const college =
    collegeId && city
      ? colleges.find(
          (item) =>
            item.id.toLowerCase() === collegeId.toLowerCase() &&
            item.cityId.toLowerCase() === city.id.toLowerCase()
        )
      : null;

  return buildDiscoverySearchUrl({
    city: city.slug,
    college: college?.slug ?? null,
  });
}

export function buildDashboardQuickSearchUrl(rawQuery: string): string {
  const query = rawQuery.trim().slice(0, 80);
  return buildDiscoverySearchUrl({
    locality: query || null,
  });
}

export function getContextualConversationAction(item: {
  conversationId: string | null;
  unreadCount: number;
  status: string;
}): { label: string; href: string } {
  if (!item.conversationId) {
    return { label: "Open inbox", href: "/dashboard/inquiries" };
  }
  if (item.unreadCount > 0) {
    return {
      label: "Read message",
      href: `/dashboard/inquiries/${item.conversationId}`,
    };
  }
  if (
    item.status === "open" ||
    item.status === "responded" ||
    item.status === "visit_scheduled"
  ) {
    return {
      label: "Reply",
      href: `/dashboard/inquiries/${item.conversationId}`,
    };
  }
  return {
    label: "View history",
    href: `/dashboard/inquiries/${item.conversationId}`,
  };
}

export function summarizeInquiryActivity(
  inquiries: readonly { status: string }[]
): {
  activeCount: number;
  closedCount: number;
  withdrawnCount: number;
  label: string;
} {
  let activeCount = 0;
  let closedCount = 0;
  let withdrawnCount = 0;
  for (const inquiry of inquiries) {
    if (
      inquiry.status === "open" ||
      inquiry.status === "responded" ||
      inquiry.status === "visit_scheduled"
    ) {
      activeCount += 1;
    } else if (inquiry.status === "closed") {
      closedCount += 1;
    } else if (inquiry.status === "withdrawn") {
      withdrawnCount += 1;
    }
  }
  const parts = [
    activeCount > 0
      ? `${activeCount} active`
      : null,
    closedCount > 0
      ? `${closedCount} closed`
      : null,
    withdrawnCount > 0
      ? `${withdrawnCount} withdrawn`
      : null,
  ].filter(Boolean);
  return {
    activeCount,
    closedCount,
    withdrawnCount,
    label: parts.length > 0 ? parts.join(" · ") : "No loaded inquiry activity",
  };
}
