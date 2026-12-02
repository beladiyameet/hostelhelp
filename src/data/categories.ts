import type { CategoryInfo } from "@/types/accommodation";

export const ACCOMMODATION_CATEGORIES: CategoryInfo[] = [
  {
    id: "cat-hostel",
    slug: "hostel",
    title: "Hostels",
    shortTitle: "Hostels",
    description:
      "Structured student residences with study areas, meal plans, and campus shuttle access.",
    typicalRentRange: "From ₹5,500 / mo",
    idealFor: "College freshers & groups",
    iconName: "building",
  },
  {
    id: "cat-pg",
    slug: "pg",
    title: "PG Accommodation",
    shortTitle: "PG Accommodation",
    description:
      "Home-style paying guest stays with housekeeping, Wi-Fi, and optional tiffin meals.",
    typicalRentRange: "From ₹6,500 / mo",
    idealFor: "Students & interns",
    iconName: "home",
  },
  {
    id: "cat-private",
    slug: "private-room",
    title: "Private Rooms",
    shortTitle: "Private Rooms",
    description:
      "Quiet single-occupancy furnished rooms designed for focused study and remote work.",
    typicalRentRange: "From ₹9,500 / mo",
    idealFor: "Working professionals & postgrads",
    iconName: "door-closed",
  },
  {
    id: "cat-shared",
    slug: "shared-room",
    title: "Shared Rooms",
    shortTitle: "Shared Rooms",
    description:
      "Twin and triple-sharing rental rooms that split rent and utility bills comfortably.",
    typicalRentRange: "From ₹4,800 / mo",
    idealFor: "Budget-conscious seekers",
    iconName: "users",
  },
];

