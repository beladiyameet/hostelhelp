import type { UserRole } from "@/types/accommodation";
import type { AuthActionState } from "@/app/auth/actions";

export const PASSWORD_RESET_GENERIC_SUCCESS =
  "If an account exists for that email address, we have sent a password reset link. Please check your inbox and spam folder.";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface ResetEmailValidationResult {
  ok: true;
  email: string;
}

export interface ValidationErrorResult {
  ok: false;
  message: string;
}

export interface NewPasswordValidationResult {
  ok: true;
  password: string;
}

/**
 * Normalizes and validates an email address for password reset requests.
 */
export function validateResetEmailInput(
  rawEmail: unknown
): ResetEmailValidationResult | ValidationErrorResult {
  const email = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";

  if (!email || email.length > 254 || !EMAIL_PATTERN.test(email)) {
    return {
      ok: false,
      message: "Please enter a valid email address.",
    };
  }

  return { ok: true, email };
}

/**
 * Validates new password + confirmation against the platform password policy (>= 6 chars).
 */
export function validateNewPasswordInput(
  rawPassword: unknown,
  rawConfirmPassword: unknown
): NewPasswordValidationResult | ValidationErrorResult {
  const password = typeof rawPassword === "string" ? rawPassword : "";
  const confirmPassword =
    typeof rawConfirmPassword === "string" ? rawConfirmPassword : "";

  if (password.length < 6) {
    return {
      ok: false,
      message: "New password must be at least 6 characters.",
    };
  }

  if (password.length > 128) {
    return {
      ok: false,
      message: "New password must be 128 characters or fewer.",
    };
  }

  if (password !== confirmPassword) {
    return {
      ok: false,
      message: "Passwords do not match. Please enter the same password twice.",
    };
  }

  return { ok: true, password };
}

/**
 * Builds the Supabase recovery redirect URL through the shared SSR callback route.
 */
export function buildPasswordRecoveryRedirectUrl(origin: string): string {
  const normalizedOrigin = origin.replace(/\/+$/, "");
  return `${normalizedOrigin}/auth/callback?next=${encodeURIComponent("/reset-password")}`;
}

export interface PasswordResetRequestDeps {
  email: unknown;
  origin: string;
  resetPasswordForEmail: (
    email: string,
    options: { redirectTo: string }
  ) => Promise<{
    error: {
      message?: string;
      status?: number;
      code?: string;
      name?: string;
    } | null;
  }>;
  onDeliveryFailure?: (details: {
    status?: number;
    code?: string;
    name?: string;
  }) => void;
}

/**
 * Executes a password reset request while protecting email privacy for unknown
 * accounts and surfacing genuine transport, SMTP, or redirect configuration failures.
 */
export async function executeRequestPasswordReset(
  deps: PasswordResetRequestDeps
): Promise<AuthActionState> {
  const validation = validateResetEmailInput(deps.email);
  if (!validation.ok) {
    return { status: "error", message: validation.message };
  }

  const redirectTo = buildPasswordRecoveryRedirectUrl(deps.origin);
  const { error } = await deps.resetPasswordForEmail(validation.email, {
    redirectTo,
  });

  if (error) {
    const lower = (error.message ?? "").toLowerCase();
    const code = (error.code ?? "").toLowerCase();
    const name = (error.name ?? "").toLowerCase();

    if (
      error.status === 429 ||
      code === "over_email_send_rate_limit" ||
      code === "over_request_rate_limit" ||
      lower.includes("rate limit") ||
      lower.includes("too many requests") ||
      lower.includes("for security purposes, you can only request")
    ) {
      return {
        status: "error",
        message:
          "Too many reset requests right now. Please wait a minute and try again.",
      };
    }

    if (
      name.includes("fetch") ||
      lower.includes("failed to fetch") ||
      lower.includes("fetch failed") ||
      lower.includes("network") ||
      lower.includes("econnrefused") ||
      lower.includes("timeout")
    ) {
      deps.onDeliveryFailure?.({
        status: error.status,
        code: error.code,
        name: error.name,
      });
      return {
        status: "error",
        message:
          "Unable to reach the authentication service right now. Please try again.",
      };
    }

    // Never mask actual email-delivery, SMTP, or redirect configuration failures as success.
    if (
      (typeof error.status === "number" && error.status >= 500) ||
      lower.includes("error sending") ||
      lower.includes("smtp") ||
      lower.includes("mailer") ||
      lower.includes("unexpected_failure") ||
      lower.includes("redirect") ||
      lower.includes("not allowed") ||
      code === "unexpected_failure" ||
      code === "validation_failed"
    ) {
      deps.onDeliveryFailure?.({
        status: error.status,
        code: error.code,
        name: error.name,
      });
      return {
        status: "error",
        message:
          "We could not send the password reset email due to a mail or URL configuration issue. Please try again shortly or contact support.",
      };
    }

    // Preserve account privacy if Supabase returns a user-lookup/not-found response.
    return {
      status: "success",
      message: PASSWORD_RESET_GENERIC_SUCCESS,
    };
  }

  return {
    status: "success",
    message: PASSWORD_RESET_GENERIC_SUCCESS,
  };
}

export interface UpdatePasswordAuthContext {
  userId: string | null;
  isActiveProfile: boolean;
  role?: UserRole;
}

export interface UpdatePasswordDeps {
  password: unknown;
  confirmPassword: unknown;
  getAuthContext: () => Promise<UpdatePasswordAuthContext>;
  updateUserPassword: (
    password: string
  ) => Promise<{ error: { message?: string; code?: string } | null }>;
}

export interface UpdatePasswordResult extends AuthActionState {
  redirectTo?: string;
}

/**
 * Verifies an active recovery session, validates the new password, and applies
 * the update through Supabase Auth.
 */
export async function executeUpdatePassword(
  deps: UpdatePasswordDeps
): Promise<UpdatePasswordResult> {
  const validation = validateNewPasswordInput(deps.password, deps.confirmPassword);
  if (!validation.ok) {
    return { status: "error", message: validation.message };
  }

  const authContext = await deps.getAuthContext();
  if (!authContext.userId) {
    return {
      status: "error",
      message:
        "Your password reset session is missing or has expired. Please request a new reset link.",
    };
  }

  if (!authContext.isActiveProfile) {
    return {
      status: "error",
      message:
        "This account is inactive or unavailable. Please contact HostelHelp support.",
    };
  }

  const { error } = await deps.updateUserPassword(validation.password);
  if (error) {
    const lower = (error.message ?? "").toLowerCase();
    const code = (error.code ?? "").toLowerCase();

    if (
      code === "same_password" ||
      lower.includes("different from the old password") ||
      lower.includes("same password")
    ) {
      return {
        status: "error",
        message: "Please choose a new password that differs from your current password.",
      };
    }

    if (
      lower.includes("session") ||
      lower.includes("expired") ||
      lower.includes("jwt") ||
      lower.includes("auth session missing")
    ) {
      return {
        status: "error",
        message:
          "Your password reset session is missing or has expired. Please request a new reset link.",
      };
    }

    if (lower.includes("rate limit") || lower.includes("too many requests")) {
      return {
        status: "error",
        message:
          "Too many password update attempts. Please wait a moment and try again.",
      };
    }

    if (lower.includes("password")) {
      return {
        status: "error",
        message: "Password must be at least 6 characters.",
      };
    }

    return {
      status: "error",
      message: "Unable to update your password right now. Please try again.",
    };
  }

  return {
    status: "success",
    message: "Your password has been updated. Please sign in with your new password.",
    redirectTo: "/login?message=password_updated",
  };
}
