"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  getDashboardPathForRole,
  resolveRoleRedirectTarget,
} from "@/lib/auth/session";
import type { UserRole } from "@/types/accommodation";

export interface AuthActionState {
  status: "idle" | "error" | "success";
  message?: string;
}

const PUBLIC_ROLES = new Set(["seeker", "owner"]);
const SEEKER_TYPES = new Set(["student", "working_professional"]);

async function resolveRequestOrigin(): Promise<string> {
  const headerStore = await headers();
  const origin = headerStore.get("origin");
  if (origin) return origin;

  const host = headerStore.get("x-forwarded-host") ?? headerStore.get("host");
  const proto = headerStore.get("x-forwarded-proto") ?? "http";
  if (host) return `${proto}://${host}`;

  return "http://127.0.0.1:3000";
}

function mapAuthError(errorMessage: string): string {
  const lower = errorMessage.toLowerCase();
  if (lower.includes("invalid login credentials")) {
    return "Incorrect email or password. Please check your credentials and try again.";
  }
  if (lower.includes("email not confirmed")) {
    return "Please confirm your email address using the link sent to your inbox before signing in.";
  }
  if (lower.includes("user already registered") || lower.includes("already been registered")) {
    return "An account with this email already exists. Try signing in instead.";
  }
  if (lower.includes("public signup permits only seeker or owner")) {
    return "Public registration only permits Seeker or Property Owner accounts.";
  }
  if (lower.includes("rate limit") || lower.includes("too many requests")) {
    return "Too many authentication attempts. Please wait a moment and try again.";
  }
  if (lower.includes("failed to fetch") || lower.includes("network")) {
    return "Unable to reach the authentication service right now. Please try again.";
  }
  if (lower.includes("password")) {
    return "Password must meet the minimum length requirement (at least 6 characters).";
  }
  return errorMessage;
}

/**
 * Signs in an existing user using email and password, validates active profile
 * membership, and redirects to their role portal or safe requested path.
 */
export async function loginAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const nextRaw = formData.get("next");
  const nextPath = typeof nextRaw === "string" ? nextRaw : null;

  if (!email || !email.includes("@")) {
    return { status: "error", message: "Please enter a valid email address." };
  }
  if (!password || password.length < 6) {
    return {
      status: "error",
      message: "Please enter your password (at least 6 characters).",
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.user) {
    return {
      status: "error",
      message: mapAuthError(error?.message ?? "Unable to sign in."),
    };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, is_active, deleted_at")
    .eq("id", data.user.id)
    .maybeSingle();

  if (
    profileError ||
    !profile ||
    !profile.is_active ||
    profile.deleted_at !== null
  ) {
    await supabase.auth.signOut();
    return {
      status: "error",
      message: "Your account is currently inactive or unavailable.",
    };
  }

  const role = profile.role as UserRole;
  redirect(resolveRoleRedirectTarget(nextPath, role));
}

/**
 * Registers a new Seeker or Property Owner account via Supabase Auth.
 * Relies on handle_new_user() trigger constraints and never accepts Admin signup.
 */
export async function registerAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const fullName = String(formData.get("fullName") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");
  const rawRole = String(formData.get("role") ?? "seeker").trim().toLowerCase();
  const rawUserType = String(formData.get("userType") ?? "student")
    .trim()
    .toLowerCase();
  const hostDisplayName = String(formData.get("hostDisplayName") ?? "").trim();

  if (fullName.length < 2) {
    return {
      status: "error",
      message: "Full name must be at least 2 characters.",
    };
  }
  if (!email || !email.includes("@")) {
    return { status: "error", message: "Please enter a valid email address." };
  }
  if (password.length < 6) {
    return {
      status: "error",
      message: "Password must be at least 6 characters.",
    };
  }
  if (password !== confirmPassword) {
    return {
      status: "error",
      message: "Passwords do not match.",
    };
  }
  if (!PUBLIC_ROLES.has(rawRole)) {
    return {
      status: "error",
      message: "Only Seeker and Property Owner accounts can be registered.",
    };
  }

  const role = rawRole as "seeker" | "owner";
  if (role === "seeker" && !SEEKER_TYPES.has(rawUserType)) {
    return {
      status: "error",
      message: "Please choose Student or Working Professional.",
    };
  }

  if (
    role === "owner" &&
    hostDisplayName.length > 0 &&
    hostDisplayName.length < 2
  ) {
    return {
      status: "error",
      message: "Host display name must be at least 2 characters when provided.",
    };
  }

  const metadata: Record<string, string> = {
    full_name: fullName,
    role,
  };
  if (role === "seeker") {
    metadata.user_type = rawUserType;
  } else if (hostDisplayName.length >= 2) {
    metadata.host_display_name = hostDisplayName;
  }

  const origin = await resolveRequestOrigin();
  const nextDefault = getDashboardPathForRole(role);
  const emailRedirectTo = `${origin}/auth/callback?next=${encodeURIComponent(nextDefault)}`;

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo,
      data: metadata,
    },
  });

  if (error) {
    return {
      status: "error",
      message: mapAuthError(error.message),
    };
  }

  // Guard against Supabase's obfuscated duplicate-email response when email confirmation is enabled
  if (
    !data.session &&
    data.user &&
    (!data.user.identities || data.user.identities.length === 0)
  ) {
    return {
      status: "error",
      message: "An account with this email already exists. Try signing in instead.",
    };
  }

  // If confirmation emails are disabled (default local dev), session is created immediately.
  if (data.session) {
    redirect(nextDefault);
  }

  return {
    status: "success",
    message:
      "Account created! Check your email for the confirmation link before signing in.",
  };
}

/**
 * Signs out the current authenticated user, clears auth cookies, and returns to login.
 */
export async function logoutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login?message=signed_out");
}
