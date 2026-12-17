/**
 * Core domain types for HostelHelp.
 * Designed for Phase 1 local demo data while remaining structured for
 * Phase 2+ Supabase PostgreSQL tables, RLS policies, and role-based workflows.
 */

export type UserRole = "seeker" | "owner" | "admin";

export type PropertyCategory =
  | "hostel"
  | "pg"
  | "private-room"
  | "shared-room";

export type RoomSharingType =
  | "Single"
  | "Twin Sharing"
  | "Triple Sharing"
  | "Private Studio";

export type GenderPreference = "Boys" | "Girls" | "Co-ed";

export type CitySlug =
  | "surat"
  | "ahmedabad"
  | "vadodara"
  | "rajkot"
  | "gandhinagar"
  | "anand";

export interface CityInfo {
  id: string;
  slug: CitySlug;
  name: string;
  state: string;
  tagline: string;
  isLaunchCity: boolean;
  isActiveInPhase1: boolean;
  areaHighlights: string[];
  /** Descriptive label for Phase 1 demo mode (never presented as live inventory). */
  demoScopeLabel: string;
}

export interface CategoryInfo {
  id: string;
  slug: PropertyCategory;
  title: string;
  shortTitle: string;
  description: string;
  typicalRentRange: string;
  idealFor: string;
  iconName: "building" | "home" | "door-closed" | "users";
  imageSrc: string;
  imageAlt: string;
}

export interface DemoProperty {
  id: string;
  slug: string;
  title: string;
  category: PropertyCategory;
  categoryLabel: string;
  citySlug: CitySlug;
  cityName: string;
  locality: string;
  monthlyRentInr: number;
  securityDepositInr: number;
  roomType: RoomSharingType;
  genderPreference: GenderPreference;
  /** Clearly communicates demo/placeholder availability rather than live inventory. */
  availabilityLabel: string;
  isDemoListing: true;
  facilities: string[];
  nearbyLandmark: string;
  imageSrc: string;
  imageAlt: string;
}

export interface BenefitItem {
  id: string;
  title: string;
  description: string;
  iconName:
    | "shield-check"
    | "indian-rupee"
    | "graduation-cap"
    | "images"
    | "messages-square";
}

export interface FacilityShowcaseItem {
  id: string;
  title: string;
  subtitle: string;
  highlights: string[];
  imageSrc: string;
  imageAlt: string;
}

export interface HowItWorksStep {
  stepNumber: string;
  title: string;
  description: string;
  iconName: "search" | "sliders" | "message-square" | "key-round";
}
