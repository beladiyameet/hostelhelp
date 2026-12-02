import type { CityInfo } from "@/types/accommodation";

/**
 * Supported Gujarat cities.
 * Surat is the initial launch city; adding future cities (e.g. Anand)
 * requires only appending an entry here and corresponding listings.
 */
export const CITIES: CityInfo[] = [
  {
    id: "city-surat",
    slug: "surat",
    name: "Surat",
    state: "Gujarat",
    tagline: "Student hubs around SVNIT, Vesu, Piplod & Adajan",
    isLaunchCity: true,
    isActiveInPhase1: true,
    areaHighlights: ["Vesu", "Piplod", "Adajan", "Athwa"],
    demoScopeLabel: "Initial launch city · 3 sample listings",
  },
  {
    id: "city-ahmedabad",
    slug: "ahmedabad",
    name: "Ahmedabad",
    state: "Gujarat",
    tagline: "Campus corridors near Navrangpura, CG Road & SG Highway",
    isLaunchCity: false,
    isActiveInPhase1: true,
    areaHighlights: ["Navrangpura", "Vastrapur", "Bopal"],
    demoScopeLabel: "Expanding soon · 1 sample listing",
  },
  {
    id: "city-vadodara",
    slug: "vadodara",
    name: "Vadodara",
    state: "Gujarat",
    tagline: "Walkable stays near MSU, Fatehgunj & Alkapuri",
    isLaunchCity: false,
    isActiveInPhase1: true,
    areaHighlights: ["Fatehgunj", "Sayajigunj", "Alkapuri"],
    demoScopeLabel: "Expanding soon · 1 sample listing",
  },
  {
    id: "city-rajkot",
    slug: "rajkot",
    name: "Rajkot",
    state: "Gujarat",
    tagline: "Hostels & PGs along Kalawad Road & University Road",
    isLaunchCity: false,
    isActiveInPhase1: true,
    areaHighlights: ["Kalawad Road", "University Road", "Yagnik Road"],
    demoScopeLabel: "Expanding soon · 1 sample listing",
  },
  {
    id: "city-gandhinagar",
    slug: "gandhinagar",
    name: "Gandhinagar",
    state: "Gujarat",
    tagline: "Quiet residential sectors near Infocity & PDPU Road",
    isLaunchCity: false,
    isActiveInPhase1: true,
    areaHighlights: ["Infocity", "Kudasan", "Sector 11"],
    demoScopeLabel: "Future corridor · Coming soon",
  },
];

export const POPULAR_CITIES = CITIES.filter((city) => city.isActiveInPhase1);

