import { validateRequiredPhoneNumber } from "@/lib/seeker/profile";
import { validateNewPasswordLength } from "@/lib/auth/password-policy";

const PUBLIC_ROLES = new Set(["seeker", "owner"]);
const SEEKER_TYPES = new Set(["student", "working_professional"]);

export interface RawRegistrationInput {
  fullName: unknown;
  email: unknown;
  phone: unknown;
  password: unknown;
  confirmPassword: unknown;
  role: unknown;
  userType?: unknown;
  hostDisplayName?: unknown;
}

export interface NormalizedRegistrationInput {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  role: "seeker" | "owner";
  userType: "student" | "working_professional" | null;
  hostDisplayName: string | null;
}

/**
 * Validates and normalizes public registration inputs for both Stay Seekers
 * and Property Owners, requiring a valid phone number for both roles.
 */
export function validateRegistrationInput(
  raw: RawRegistrationInput
):
  | { valid: true; data: NormalizedRegistrationInput }
  | { valid: false; message: string } {
  const fullName = typeof raw.fullName === "string" ? raw.fullName.trim() : "";
  const email =
    typeof raw.email === "string" ? raw.email.trim().toLowerCase() : "";
  const password = typeof raw.password === "string" ? raw.password : "";
  const confirmPassword =
    typeof raw.confirmPassword === "string" ? raw.confirmPassword : "";
  const rawRole =
    typeof raw.role === "string" ? raw.role.trim().toLowerCase() : "seeker";
  const rawUserType =
    typeof raw.userType === "string"
      ? raw.userType.trim().toLowerCase()
      : "student";
  const hostDisplayName =
    typeof raw.hostDisplayName === "string" ? raw.hostDisplayName.trim() : "";

  if (!PUBLIC_ROLES.has(rawRole)) {
    return {
      valid: false,
      message: "Only Seeker and Property Owner accounts can be registered.",
    };
  }

  const role = rawRole as "seeker" | "owner";
  if (role === "seeker" && !SEEKER_TYPES.has(rawUserType)) {
    return {
      valid: false,
      message: "Please choose Student or Working Professional.",
    };
  }

  if (fullName.length < 2) {
    return {
      valid: false,
      message: "Full name must be at least 2 characters.",
    };
  }

  if (!email || !email.includes("@")) {
    return {
      valid: false,
      message: "Please enter a valid email address.",
    };
  }

  const phoneCheck = validateRequiredPhoneNumber(raw.phone);
  if (!phoneCheck.valid) {
    return {
      valid: false,
      message: phoneCheck.message,
    };
  }

  const passwordError = validateNewPasswordLength(password);
  if (passwordError) {
    return { valid: false, message: passwordError };
  }

  if (password !== confirmPassword) {
    return {
      valid: false,
      message: "Passwords do not match.",
    };
  }

  if (
    role === "owner" &&
    hostDisplayName.length > 0 &&
    hostDisplayName.length < 2
  ) {
    return {
      valid: false,
      message: "Host display name must be at least 2 characters when provided.",
    };
  }

  return {
    valid: true,
    data: {
      fullName,
      email,
      phone: phoneCheck.phone,
      password,
      role,
      userType:
        role === "seeker"
          ? (rawUserType as "student" | "working_professional")
          : null,
      hostDisplayName:
        role === "owner" && hostDisplayName.length >= 2
          ? hostDisplayName
          : null,
    },
  };
}
