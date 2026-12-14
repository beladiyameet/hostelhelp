import type { EmailOtpType } from "@supabase/supabase-js";
import {
  getDashboardPathForRole,
  resolveRoleRedirectTarget,
  sanitizeRedirectPath,
} from "@/lib/auth/redirects";
import { validateRequiredPhoneNumber } from "@/lib/seeker/profile";
import type { UserRole } from "@/types/accommodation";

export const VALID_OTP_TYPES: ReadonlySet<EmailOtpType> = new Set<EmailOtpType>([
  "signup",
  "email",
  "recovery",
  "invite",
  "email_change",
]);

export interface CallbackAuthUser {
  id: string;
  email?: string | null;
  email_confirmed_at?: string | null;
  user_metadata?: Record<string, unknown> | null;
}

export interface CallbackProfileRecord {
  role?: string | null;
  phone?: string | null;
  full_name?: string | null;
  is_active?: boolean | null;
  deleted_at?: string | null;
}

export interface CallbackAuthError {
  code?: string | null;
  message?: string | null;
}

export interface AuthCallbackExecutionDeps {
  origin: string;
  searchParams: {
    code?: string | null;
    tokenHash?: string | null;
    type?: string | null;
    next?: string | null;
    error?: string | null;
    errorCode?: string | null;
    errorDescription?: string | null;
  };
  verifyOtp: (params: {
    type: EmailOtpType;
    token_hash: string;
  }) => Promise<{ error: CallbackAuthError | null }>;
  exchangeCodeForSession: (
    code: string
  ) => Promise<{ error: CallbackAuthError | null }>;
  getUser: () => Promise<{ user: CallbackAuthUser | null }>;
  getProfile: (userId: string) => Promise<CallbackProfileRecord | null>;
  syncMetadataPhone: (userId: string, phone: string) => Promise<void>;
  signOut: () => Promise<void>;
  sendWelcomeEmail: (params: {
    userId: string;
    email: string;
    fullName: string;
    role: UserRole;
    origin: string;
  }) => Promise<void>;
}

/**
 * Maps Supabase Auth callback, OTP, and PKCE failures to safe, accurate,
 * user-friendly messages without reflecting untrusted query strings verbatim.
 */
export function resolveAuthCallbackErrorMessage(params: {
  isRecoveryFlow: boolean;
  errorCode?: string | null;
  errorMessage?: string | null;
}): string {
  const code = (params.errorCode ?? "").toLowerCase();
  const msg = (params.errorMessage ?? "").toLowerCase();

  if (
    msg.includes("pkce") ||
    msg.includes("code verifier") ||
    msg.includes("code_verifier")
  ) {
    return params.isRecoveryFlow
      ? "This password reset link could not be verified in your current browser session. Please request a fresh reset link."
      : "Email verification could not be completed in this browser session. If your account is already confirmed, sign in—otherwise request a new verification link.";
  }

  if (
    code === "otp_expired" ||
    msg.includes("expired") ||
    msg.includes("otp") ||
    msg.includes("already") ||
    msg.includes("invalid")
  ) {
    return params.isRecoveryFlow
      ? "This password reset link is invalid, expired, or has already been used. Please request a new reset link."
      : "Email verification link is invalid, expired, or has already been used. Please sign in or request a new link.";
  }

  return params.isRecoveryFlow
    ? "This password reset link is invalid or has expired. Please request a new reset link."
    : "Email verification link is invalid or has expired. Please sign in or request a new link.";
}

function buildLoginErrorUrl(origin: string, message: string): string {
  const normalizedOrigin = origin.replace(/\/+$/, "");
  return `${normalizedOrigin}/login?error=${encodeURIComponent(message)}`;
}

/**
 * Executes Supabase token_hash/OTP or PKCE callback verification, enforces safe
 * role-based redirects, and handles already-authenticated reuse cleanly.
 */
export async function executeAuthCallback(
  deps: AuthCallbackExecutionDeps
): Promise<string> {
  const normalizedOrigin = deps.origin.replace(/\/+$/, "");
  const code = deps.searchParams.code?.trim() || null;
  const tokenHash = deps.searchParams.tokenHash?.trim() || null;
  const rawType = deps.searchParams.type?.trim() || null;
  const otpType =
    rawType && VALID_OTP_TYPES.has(rawType as EmailOtpType)
      ? (rawType as EmailOtpType)
      : null;
  const nextParam = deps.searchParams.next ?? null;

  const sanitizedNextForCheck = sanitizeRedirectPath(nextParam, "");
  const isRecoveryFlow =
    rawType === "recovery" || sanitizedNextForCheck === "/reset-password";

  let authSucceeded = false;
  let failureDetails: CallbackAuthError | null = null;

  if (tokenHash && otpType) {
    const { error } = await deps.verifyOtp({
      type: otpType,
      token_hash: tokenHash,
    });
    if (!error) {
      authSucceeded = true;
    } else {
      failureDetails = error;
    }
  } else if (code) {
    const { error } = await deps.exchangeCodeForSession(code);
    if (!error) {
      authSucceeded = true;
    } else {
      failureDetails = error;
    }
  } else if (
    deps.searchParams.error ||
    deps.searchParams.errorCode ||
    deps.searchParams.errorDescription
  ) {
    failureDetails = {
      code: deps.searchParams.errorCode ?? deps.searchParams.error ?? null,
      message: deps.searchParams.errorDescription ?? deps.searchParams.error ?? null,
    };
  }

  const { user } = await deps.getUser();

  // If the link failed (e.g., reused after an earlier click already logged this browser in),
  // guide active non-recovery users cleanly instead of showing a false expired-link error.
  const canRecoverExistingSession =
    !authSucceeded && Boolean(user) && !isRecoveryFlow;

  if (!authSucceeded && !canRecoverExistingSession) {
    const friendlyMessage = resolveAuthCallbackErrorMessage({
      isRecoveryFlow,
      errorCode: failureDetails?.code,
      errorMessage: failureDetails?.message,
    });
    return buildLoginErrorUrl(normalizedOrigin, friendlyMessage);
  }

  if (!user) {
    return buildLoginErrorUrl(
      normalizedOrigin,
      resolveAuthCallbackErrorMessage({ isRecoveryFlow })
    );
  }

  const profile = await deps.getProfile(user.id);

  if (
    profile &&
    (profile.is_active === false || profile.deleted_at !== null)
  ) {
    await deps.signOut();
    return buildLoginErrorUrl(
      normalizedOrigin,
      "Your account is currently inactive or unavailable."
    );
  }

  const resolvedRole: UserRole | null =
    profile?.role === "seeker" ||
    profile?.role === "owner" ||
    profile?.role === "admin"
      ? profile.role
      : null;

  if (profile && !profile.phone && user.user_metadata?.phone) {
    const metadataPhone = validateRequiredPhoneNumber(user.user_metadata.phone);
    if (metadataPhone.valid) {
      await deps.syncMetadataPhone(user.id, metadataPhone.phone);
    }
  }

  if (!isRecoveryFlow && user.email && user.email_confirmed_at) {
    const fallbackRole: UserRole =
      resolvedRole ??
      (user.user_metadata?.role === "owner" ? "owner" : "seeker");
    const fallbackName =
      (profile?.full_name as string | undefined) ||
      (user.user_metadata?.full_name as string | undefined) ||
      "HostelHelp User";

    await deps.sendWelcomeEmail({
      userId: user.id,
      email: user.email,
      fullName: fallbackName,
      role: fallbackRole,
      origin: normalizedOrigin,
    });
  }

  const target = isRecoveryFlow
    ? "/reset-password"
    : resolvedRole
      ? resolveRoleRedirectTarget(nextParam, resolvedRole)
      : sanitizeRedirectPath(nextParam, getDashboardPathForRole("seeker"));

  return `${normalizedOrigin}${target}`;
}
