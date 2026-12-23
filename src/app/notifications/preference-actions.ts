"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/session";
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  sanitizeNotificationPreferences,
  type NotificationPreferences,
} from "@/lib/notifications/preferences";
import { createClient } from "@/lib/supabase/server";

function isMissingTableError(error: { code?: string } | null): boolean {
  return error?.code === "42P01" || error?.code === "PGRST205";
}

export async function getMyNotificationPreferences(): Promise<{
  schemaAvailable: boolean;
  preferences: NotificationPreferences;
}> {
  const user = await getCurrentUser();
  if (!user || !user.isActive || (user.role !== "seeker" && user.role !== "owner")) {
    return { schemaAvailable: false, preferences: DEFAULT_NOTIFICATION_PREFERENCES };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notification_preferences")
    .select(
      "price_drop_alerts, availability_alerts, low_availability_alerts, visit_reminders, review_updates"
    )
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    if (isMissingTableError(error)) {
      return { schemaAvailable: false, preferences: DEFAULT_NOTIFICATION_PREFERENCES };
    }
    return { schemaAvailable: false, preferences: DEFAULT_NOTIFICATION_PREFERENCES };
  }

  if (!data) {
    return { schemaAvailable: true, preferences: DEFAULT_NOTIFICATION_PREFERENCES };
  }

  return {
    schemaAvailable: true,
    preferences: sanitizeNotificationPreferences({
      priceDropAlerts: data.price_drop_alerts,
      availabilityAlerts: data.availability_alerts,
      lowAvailabilityAlerts: data.low_availability_alerts,
      visitReminders: data.visit_reminders,
      reviewUpdates: data.review_updates,
    }),
  };
}

export async function saveNotificationPreferencesAction(
  next: NotificationPreferences
): Promise<{ ok: boolean; message: string }> {
  const user = await getCurrentUser();
  if (!user || !user.isActive || (user.role !== "seeker" && user.role !== "owner")) {
    return { ok: false, message: "Please sign in with an active account." };
  }

  const clean = sanitizeNotificationPreferences(next);
  const supabase = await createClient();
  const { error } = await supabase.from("notification_preferences").upsert(
    {
      user_id: user.id,
      price_drop_alerts: clean.priceDropAlerts,
      availability_alerts: clean.availabilityAlerts,
      low_availability_alerts: clean.lowAvailabilityAlerts,
      visit_reminders: clean.visitReminders,
      review_updates: clean.reviewUpdates,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" }
  );

  if (error) {
    if (isMissingTableError(error)) {
      return { ok: false, message: "Notification preferences require Migration 32." };
    }
    return { ok: false, message: "Could not save notification preferences." };
  }

  revalidatePath("/dashboard/notifications");
  revalidatePath("/owner/notifications");
  return { ok: true, message: "Notification preferences saved." };
}
