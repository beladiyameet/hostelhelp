export interface NotificationPreferences {
  priceDropAlerts: boolean;
  availabilityAlerts: boolean;
  lowAvailabilityAlerts: boolean;
  visitReminders: boolean;
  reviewUpdates: boolean;
}

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  priceDropAlerts: true,
  availabilityAlerts: true,
  lowAvailabilityAlerts: true,
  visitReminders: true,
  reviewUpdates: true,
};

export interface NotificationPreferenceItem {
  key: keyof NotificationPreferences;
  label: string;
  description: string;
  roles: ReadonlyArray<"seeker" | "owner">;
}

export const OPTIONAL_NOTIFICATION_PREFERENCES: ReadonlyArray<NotificationPreferenceItem> = [
  {
    key: "priceDropAlerts",
    label: "Price-drop alerts",
    description: "Notify me when a watched room lowers its monthly rent.",
    roles: ["seeker"],
  },
  {
    key: "availabilityAlerts",
    label: "Room availability alerts",
    description: "Notify me when a watched full room becomes available again.",
    roles: ["seeker"],
  },
  {
    key: "lowAvailabilityAlerts",
    label: "Low-availability alerts",
    description: "Notify me when an approved listing drops to 1–2 beds or 0 beds.",
    roles: ["owner"],
  },
  {
    key: "visitReminders",
    label: "Visit reminders",
    description: "Optional reminders before a scheduled property visit.",
    roles: ["seeker", "owner"],
  },
  {
    key: "reviewUpdates",
    label: "Review activity updates",
    description: "Updates about published reviews, owner replies, and review moderation.",
    roles: ["seeker", "owner"],
  },
];

export const ESSENTIAL_NOTIFICATION_CATEGORIES = [
  {
    label: "Account security & authentication",
    description: "Sign-in security, password resets, MFA, and account recovery.",
  },
  {
    label: "Verification & moderation decisions",
    description: "Listing approval, rejection, suspension, and policy updates.",
  },
  {
    label: "Inquiries & messages",
    description: "New seeker inquiries, replies, and unread message indicators.",
  },
  {
    label: "Visit status updates",
    description: "Accept, decline, cancel, and reschedule actions on appointments.",
  },
] as const;

export function sanitizeNotificationPreferences(raw: unknown): NotificationPreferences {
  const input = (raw && typeof raw === "object" ? raw : {}) as Partial<Record<keyof NotificationPreferences, unknown>>;
  return {
    priceDropAlerts: typeof input.priceDropAlerts === "boolean" ? input.priceDropAlerts : true,
    availabilityAlerts: typeof input.availabilityAlerts === "boolean" ? input.availabilityAlerts : true,
    lowAvailabilityAlerts: typeof input.lowAvailabilityAlerts === "boolean" ? input.lowAvailabilityAlerts : true,
    visitReminders: typeof input.visitReminders === "boolean" ? input.visitReminders : true,
    reviewUpdates: typeof input.reviewUpdates === "boolean" ? input.reviewUpdates : true,
  };
}
