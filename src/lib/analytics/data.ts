import "server-only";

import { getCurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type { AnalyticsDayWindow, AvailabilityState } from "@/lib/analytics/validation";

export interface DailyViewPoint {
  date: string;
  views: number;
}

export interface DailyCountPoint {
  date: string;
  count: number;
}

export interface OwnerPropertyMetric {
  propertyId: string;
  title: string;
  locality: string;
  status: string;
  isVerified: boolean;
  views: number;
  favourites: number;
  inquiries: number;
  visits: number;
  convertedInquiries: number;
  activeRooms: number;
  totalBeds: number;
  availableBeds: number;
  unavailableBeds: number;
  availabilityState: AvailabilityState;
  photoCount: number;
  amenityCount: number;
  hasVerifiedPin: boolean;
  hasDescription: boolean;
}

export interface OwnerAnalyticsPayload {
  days: AnalyticsDayWindow;
  startDate: string;
  endDate: string;
  trackingStartedDate: string | null;
  totals: {
    views: number;
    favourites: number;
    inquiries: number;
    visits: number;
    convertedInquiries: number;
    inquiryCohort: number;
  };
  dailyViews: DailyViewPoint[];
  /** Present once Migration 31 is applied; undefined on Migration 30 DBs. */
  dailyInquiries?: DailyCountPoint[];
  /** Present once Migration 31 is applied; undefined on Migration 30 DBs. */
  dailyVisits?: DailyCountPoint[];
  properties: OwnerPropertyMetric[];
}

export type OwnerAnalyticsStatus = "ready" | "unavailable" | "error";

export async function getOwnerAnalytics(
  days: AnalyticsDayWindow = 30,
  propertyId: string | null = null
): Promise<{ status: OwnerAnalyticsStatus; data?: OwnerAnalyticsPayload }> {
  const user = await getCurrentUser();
  if (!user || user.role !== "owner" || !user.isActive) {
    return { status: "error" };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_owner_analytics", {
    p_days: days,
    p_property_id: propertyId,
  });

  if (error) {
    if (error.code === "PGRST202" || error.code === "42883" || error.code === "42P01") {
      return { status: "unavailable" };
    }
    return { status: "error" };
  }

  return { status: "ready", data: data as OwnerAnalyticsPayload };
}
