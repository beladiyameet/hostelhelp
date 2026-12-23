"use client";

import { saveNotificationPreferencesAction } from "@/app/notifications/preference-actions";
import { NotificationPreferencesCard } from "@/components/notifications/NotificationPreferencesCard";
import type { NotificationPreferences } from "@/lib/notifications/preferences";

interface NotificationPreferencesSectionProps {
  role: "seeker" | "owner";
  initialPreferences: NotificationPreferences;
  schemaAvailable: boolean;
}

export function NotificationPreferencesSection({
  role,
  initialPreferences,
  schemaAvailable,
}: NotificationPreferencesSectionProps) {
  return (
    <NotificationPreferencesCard
      role={role}
      initialPreferences={initialPreferences}
      schemaAvailable={schemaAvailable}
      onSave={saveNotificationPreferencesAction}
    />
  );
}
