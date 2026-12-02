import type { FacilityShowcaseItem } from "@/types/accommodation";

/**
 * Visual overview of common student accommodation spaces and amenities featured on HostelHelp.
 */
export const FACILITY_SHOWCASE: FacilityShowcaseItem[] = [
  {
    id: "facility-building",
    title: "Dedicated Student Residences",
    subtitle: "Purpose-built hostels & residential PGs near major Gujarat campuses",
    highlights: ["Balcony ventilation", "Two-wheeler parking", "Secure entry"],
    imageSrc: "/images/hostel-building.jpg",
    imageAlt:
      "Modern multi-storey student hostel building exterior in Gujarat with trees and bicycle parking",
  },
  {
    id: "facility-study",
    title: "Quiet Common Study Areas",
    subtitle: "Dedicated reading desks, power sockets, and Wi-Fi for exam prep",
    highlights: ["High-speed Wi-Fi", "Study tables & chairs", "Reading lighting"],
    imageSrc: "/images/common-study-area.jpg",
    imageAlt:
      "Bright student hostel common study room with long wooden study tables and chairs",
  },
  {
    id: "facility-dining",
    title: "Dining & Recreation Spaces",
    subtitle: "Clean mess halls and shared lounges to unwind after classes",
    highlights: ["Daily meal options", "RO drinking water", "Common lounge"],
    imageSrc: "/images/dining-recreation.jpg",
    imageAlt:
      "Clean student hostel dining hall and recreational common area with tables and indoor plants",
  },
];

