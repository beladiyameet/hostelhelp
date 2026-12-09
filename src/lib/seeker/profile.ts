import type { UserRole } from "@/types/accommodation";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const SEEKER_PHONE_REGEX = /^\+?[0-9]{10,15}$/;
export const PHONE_REGEX = SEEKER_PHONE_REGEX;
export const ALLOWED_SEEKER_USER_TYPES = new Set([
  "student",
  "working_professional",
]);

export type SeekerUserType = "student" | "working_professional";

export interface SeekerCatalogCityRef {
  id: string;
  name: string;
}

export interface SeekerCatalogCollegeRef {
  id: string;
  cityId: string;
  name: string;
}

export interface RawSeekerProfileInput {
  fullName: unknown;
  displayName: unknown;
  phone: unknown;
  userType: unknown;
  cityId: unknown;
  collegeId: unknown;
  organizationName: unknown;
}

export interface NormalizedSeekerProfileUpdate {
  fullName: string;
  displayName: string;
  phone: string | null;
  userType: SeekerUserType;
  cityId: string | null;
  collegeId: string | null;
  organizationName: string | null;
}

export interface SeekerProfileActionState {
  status: "idle" | "error" | "success";
  message?: string;
}

export interface SeekerProfileDbError {
  code?: string;
  message?: string;
}

function cleanOptionalText(raw: unknown): string {
  return typeof raw === "string" ? raw.trim() : "";
}

/**
 * Strips spaces/hyphens from phone input before validating against ^\+?[0-9]{10,15}$.
 */
export function normalizeSeekerPhone(raw: unknown): string | null {
  const value = cleanOptionalText(raw);
  if (!value) return null;
  return value.replace(/[\s()-]+/g, "");
}

export const normalizePhoneNumber = normalizeSeekerPhone;

/**
 * Validates and normalizes a mandatory phone number against ^\+?[0-9]{10,15}$.
 */
export function validateRequiredPhoneNumber(
  raw: unknown
): { valid: true; phone: string } | { valid: false; message: string } {
  const normalized = normalizeSeekerPhone(raw);
  if (!normalized) {
    return {
      valid: false,
      message: "Please enter a valid phone number.",
    };
  }
  if (!SEEKER_PHONE_REGEX.test(normalized)) {
    return {
      valid: false,
      message:
        "Phone number must contain 10 to 15 digits (optional leading +).",
    };
  }

  return { valid: true, phone: normalized };
}

/**
 * Validates and normalizes editable Seeker profile fields against DB constraints
 * and active city/college catalog pairs.
 */
export function validateSeekerProfileInput(
  raw: RawSeekerProfileInput,
  catalogs: {
    cities: SeekerCatalogCityRef[];
    colleges: SeekerCatalogCollegeRef[];
  }
):
  | { valid: true; data: NormalizedSeekerProfileUpdate }
  | { valid: false; message: string } {
  const fullName = cleanOptionalText(raw.fullName);
  const displayName = cleanOptionalText(raw.displayName);
  const phone = normalizeSeekerPhone(raw.phone);
  const userTypeRaw = cleanOptionalText(raw.userType);
  const rawCityId = cleanOptionalText(raw.cityId);
  const rawCollegeId = cleanOptionalText(raw.collegeId);
  const organizationRaw = cleanOptionalText(raw.organizationName);

  if (fullName.length < 2) {
    return {
      valid: false,
      message: "Full name must be at least 2 characters.",
    };
  }
  if (fullName.length > 100) {
    return {
      valid: false,
      message: "Full name must be 100 characters or fewer.",
    };
  }

  if (displayName.length < 2) {
    return {
      valid: false,
      message: "Public display name must be at least 2 characters.",
    };
  }
  if (displayName.length > 80) {
    return {
      valid: false,
      message: "Public display name must be 80 characters or fewer.",
    };
  }

  if (phone !== null && !SEEKER_PHONE_REGEX.test(phone)) {
    return {
      valid: false,
      message:
        "Phone number must contain 10 to 15 digits (optional leading +).",
    };
  }

  if (!ALLOWED_SEEKER_USER_TYPES.has(userTypeRaw)) {
    return {
      valid: false,
      message: "Please choose Student or Working Professional.",
    };
  }

  if (organizationRaw.length > 120) {
    return {
      valid: false,
      message: "Organization or institution name must be 120 characters or fewer.",
    };
  }

  let cityId: string | null = null;
  if (rawCityId) {
    if (!UUID_REGEX.test(rawCityId)) {
      return {
        valid: false,
        message: "Selected city is invalid.",
      };
    }
    const cityMatch = catalogs.cities.find(
      (city) => city.id.toLowerCase() === rawCityId.toLowerCase()
    );
    if (!cityMatch) {
      return {
        valid: false,
        message: "Please select an active city from the catalog.",
      };
    }
    cityId = cityMatch.id;
  }

  let collegeId: string | null = null;
  if (rawCollegeId) {
    if (!UUID_REGEX.test(rawCollegeId)) {
      return {
        valid: false,
        message: "Selected college is invalid.",
      };
    }
    if (!cityId) {
      return {
        valid: false,
        message: "Please select a city before choosing a college.",
      };
    }
    const collegeMatch = catalogs.colleges.find(
      (college) => college.id.toLowerCase() === rawCollegeId.toLowerCase()
    );
    if (!collegeMatch) {
      return {
        valid: false,
        message: "Please select an active college from the catalog.",
      };
    }
    if (collegeMatch.cityId.toLowerCase() !== cityId.toLowerCase()) {
      return {
        valid: false,
        message: "Selected college does not belong to the selected city.",
      };
    }
    collegeId = collegeMatch.id;
  }

  return {
    valid: true,
    data: {
      fullName,
      displayName,
      phone,
      userType: userTypeRaw as SeekerUserType,
      cityId,
      collegeId,
      organizationName: organizationRaw.length > 0 ? organizationRaw : null,
    },
  };
}

/**
 * Maps PostgreSQL / Supabase profile constraint errors into clear validation messages.
 */
export function mapSeekerProfileDbError(
  error: SeekerProfileDbError | null
): string {
  if (!error) {
    return "Unable to save your profile right now. Please try again.";
  }

  const lower = (error.message ?? "").toLowerCase();
  if (lower.includes("chk_profiles_phone")) {
    return "Phone number must contain 10 to 15 digits (optional leading +).";
  }
  if (
    lower.includes("chk_profiles_college_requires_city") ||
    lower.includes("fk_profiles_college_same_city")
  ) {
    return "Selected college must match your chosen city.";
  }
  if (lower.includes("chk_profiles_full_name")) {
    return "Full name must be at least 2 characters.";
  }
  if (error.code === "42501" || lower.includes("row-level security")) {
    return "You do not have permission to update this profile.";
  }

  return "Unable to save your profile right now. Please try again.";
}

export interface UpdateSeekerProfileDeps {
  actor: { id: string; role: UserRole } | null;
  input: RawSeekerProfileInput;
  loadCatalogs: () => Promise<{
    cities: SeekerCatalogCityRef[];
    colleges: SeekerCatalogCollegeRef[];
  }>;
  updateProfile: (
    seekerId: string,
    payload: {
      full_name: string;
      phone: string | null;
      user_type: SeekerUserType;
      city_id: string | null;
      college_id: string | null;
      organization_name: string | null;
    }
  ) => Promise<{ error: SeekerProfileDbError | null }>;
  updatePublicProfile: (
    seekerId: string,
    payload: {
      display_name: string;
    }
  ) => Promise<{ error: SeekerProfileDbError | null }>;
}

/**
 * Executes Seeker-only profile updates with strict column whitelisting,
 * active catalog verification, and clean error reporting.
 */
export async function executeUpdateSeekerProfile(
  deps: UpdateSeekerProfileDeps
): Promise<SeekerProfileActionState> {
  if (!deps.actor) {
    return {
      status: "error",
      message: "Your session has expired. Please sign in again.",
    };
  }

  if (deps.actor.role !== "seeker") {
    return {
      status: "error",
      message: "Only Stay Seeker accounts can update this profile.",
    };
  }

  const catalogs = await deps.loadCatalogs();
  const validation = validateSeekerProfileInput(deps.input, catalogs);
  if (!validation.valid) {
    return {
      status: "error",
      message: validation.message,
    };
  }

  const { data } = validation;

  const { error: profileError } = await deps.updateProfile(deps.actor.id, {
    full_name: data.fullName,
    phone: data.phone,
    user_type: data.userType,
    city_id: data.cityId,
    college_id: data.collegeId,
    organization_name: data.organizationName,
  });

  if (profileError) {
    return {
      status: "error",
      message: mapSeekerProfileDbError(profileError),
    };
  }

  const { error: publicProfileError } = await deps.updatePublicProfile(
    deps.actor.id,
    {
      display_name: data.displayName,
    }
  );

  if (publicProfileError) {
    return {
      status: "error",
      message: mapSeekerProfileDbError(publicProfileError),
    };
  }

  return {
    status: "success",
    message: "Your Seeker profile has been updated.",
  };
}
