import type { SeekerEditableProfileData } from "@/lib/seeker/data";

export interface ProfileCompletionResult {
  score: number;
  missingField: "phone" | "city" | "organization" | "college" | "displayName" | null;
  suggestion: string;
}

function hasText(value: string | null | undefined): boolean {
  return typeof value === "string" && value.trim().length > 0;
}

export function calculateProfileCompletion(
  profile: SeekerEditableProfileData
): ProfileCompletionResult {
  const fields = [
    { value: profile.fullName, points: 15, key: null },
    { value: profile.displayName, points: 10, key: "displayName" },
    { value: profile.email, points: 15, key: null },
    { value: profile.phone, points: 15, key: "phone" },
    { value: profile.userType, points: 10, key: null },
    { value: profile.cityId, points: 15, key: "city" },
    { value: profile.organizationName, points: 10, key: "organization" },
  ] as const;

  let earned = 0;
  let possible = 0;
  const missing: ProfileCompletionResult["missingField"][] = [];

  for (const field of fields) {
    possible += field.points;
    if (hasText(field.value)) {
      earned += field.points;
    } else if (field.key) {
      missing.push(field.key);
    }
  }

  if (profile.userType === "student") {
    possible += 10;
    if (hasText(profile.collegeId)) {
      earned += 10;
    } else {
      missing.push("college");
    }
  }

  const score =
    possible > 0
      ? Math.max(0, Math.min(100, Math.round((earned / possible) * 100)))
      : 0;

  const priority: ProfileCompletionResult["missingField"][] = [
    "phone",
    "city",
    "organization",
    "college",
    "displayName",
  ];
  const missingField =
    priority.find((key) => missing.includes(key)) ?? null;

  const suggestions: Record<
    Exclude<ProfileCompletionResult["missingField"], null>,
    string
  > = {
    phone: "Add your phone number to make owner follow-up easier.",
    city: "Add your preferred city to personalize discovery.",
    organization: "Add your institution or workplace for better context.",
    college: "Add your nearby college to personalize your search.",
    displayName: "Add a public display name for conversations.",
  };

  return {
    score,
    missingField,
    suggestion: missingField
      ? suggestions[missingField]
      : "Your profile is complete.",
  };
}
