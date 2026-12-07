export const PROPERTY_TYPES = [
  "hostel",
  "pg",
  "private_room",
  "shared_room",
] as const;

export type DiscoveryPropertyType = (typeof PROPERTY_TYPES)[number];

export const PROPERTY_TYPE_LABELS: Record<DiscoveryPropertyType, string> = {
  hostel: "Hostel",
  pg: "PG Accommodation",
  private_room: "Private Room",
  shared_room: "Shared Room",
};

export const GENDER_POLICIES = ["boys", "girls", "co_ed"] as const;

export type DiscoveryGenderPolicy = (typeof GENDER_POLICIES)[number];

export const GENDER_POLICY_LABELS: Record<DiscoveryGenderPolicy, string> = {
  boys: "Boys Only",
  girls: "Girls Only",
  co_ed: "Co-ed",
};

export const ROOM_TYPES = [
  "single",
  "twin_sharing",
  "triple_sharing",
  "quad_sharing",
  "dormitory",
  "private_studio",
] as const;

export type DiscoveryRoomType = (typeof ROOM_TYPES)[number];

export const ROOM_TYPE_LABELS: Record<DiscoveryRoomType, string> = {
  single: "Single Room",
  twin_sharing: "Twin Sharing",
  triple_sharing: "Triple Sharing",
  quad_sharing: "Quad Sharing",
  dormitory: "Dormitory",
  private_studio: "Private Studio",
};

export const DISCOVERY_SORT_OPTIONS = [
  "newest",
  "rent_asc",
  "rent_desc",
] as const;

export type DiscoverySortOption = (typeof DISCOVERY_SORT_OPTIONS)[number];

export const DISCOVERY_SORT_LABELS: Record<DiscoverySortOption, string> = {
  newest: "Newest Listings",
  rent_asc: "Rent: Low to High",
  rent_desc: "Rent: High to Low",
};

export const AMENITY_CATEGORY_LABELS: Record<string, string> = {
  food: "Food & Dining",
  room: "Room Comfort",
  study: "Study Environment",
  safety: "Safety & Security",
  utility: "Utilities & Services",
  general: "Common Spaces",
};

export const SEARCH_PAGE_SIZE = 12;

export const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
