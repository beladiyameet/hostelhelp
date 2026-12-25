import type { CategoryInfo } from "@/types/accommodation";

export const ACCOMMODATION_CATEGORIES: CategoryInfo[] = [
  {
    id: "cat-hostel",
    slug: "hostel",
    title: "Hostels",
    shortTitle: "Hostels",
    description:
      "Student residences with private or shared rooms. Check what meals and facilities are included.",
    typicalRentRange: "From ₹5,500 / mo",
    idealFor: "College freshers & groups",
    iconName: "building",
    imageSrc: "/images/property-hostel.jpg",
    imageAlt:
      "Student hostel bedroom with twin wooden beds and individual study desks",
  },
  {
    id: "cat-pg",
    slug: "pg",
    title: "PG Accommodation",
    shortTitle: "PG Accommodation",
    description:
      "Paying guest accommodation. Check whether meals, Wi-Fi and housekeeping are included.",
    typicalRentRange: "From ₹6,500 / mo",
    idealFor: "Students & interns",
    iconName: "home",
    imageSrc: "/images/property-pg.jpg",
    imageAlt:
      "Paying guest bedroom with upholstered bed, wooden wardrobe, and study desk",
  },
  {
    id: "cat-private",
    slug: "private-room",
    title: "Private Rooms",
    shortTitle: "Private Rooms",
    description:
      "A room for one person. Check the listing for furnishings and shared facilities.",
    typicalRentRange: "From ₹9,500 / mo",
    idealFor: "Working professionals & postgrads",
    iconName: "door-closed",
    imageSrc: "/images/property-private.jpg",
    imageAlt:
      "Private furnished student studio room with bed, study desk, and bookshelf",
  },
  {
    id: "cat-shared",
    slug: "shared-room",
    title: "Shared Rooms",
    shortTitle: "Shared Rooms",
    description:
      "Share a room with others. Check the occupancy, rent per person and any extra charges.",
    typicalRentRange: "From ₹4,800 / mo",
    idealFor: "Budget-conscious seekers",
    iconName: "users",
    imageSrc: "/images/property-shared.jpg",
    imageAlt:
      "Twin-sharing student accommodation with two beds, divider, and study tables",
  },
];
