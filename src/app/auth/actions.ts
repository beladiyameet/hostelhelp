"use server";
import { observeAuth, record } from "@/lib/security/record";
import { captchaInput } from "@/lib/security/captcha";
import { rejected } from "@/lib/security/events";

import { authFailureMessage, timed } from "@/lib/runtime-diagnostics";
import { recoverySigningKey } from "@/lib/auth/recovery-key";
import { recoveryCookie, validRecovery } from "@/lib/auth/recovery-proof";
import { finishLogout } from "@/lib/auth/logout";
import { createServerClient } from "@supabase/ssr";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  executeRequestPasswordReset,
  executeUpdatePassword,
} from "@/lib/auth/password-reset";
import { validateRegistrationInput } from "@/lib/auth/registration";
import { LOGIN_PASSWORD_MIN_LENGTH, meetsLoginPasswordMinimum, WEAK_PASSWORD_MESSAGE } from "@/lib/auth/password-policy";
import {
  getDashboardPathForRole,
  resolveRoleRedirectTarget,
} from "@/lib/auth/session";
import {
  buildResendVerificationRedirectUrl,
  resolveAppOrigin,
} from "@/lib/auth/redirects";
import { createAdminClient } from "@/lib/supabase/admin";
import type { UserRole } from "@/types/accommodation";

export interface AuthActionState {
  status: "idle" | "error" | "success";
  message?: string;
  submittedEmail?: string;
  submittedRole?: "seeker" | "owner";
}


async function resolveRequestOrigin(): Promise<string> {
  const headerStore = await headers();
  return resolveAppOrigin({
    origin: headerStore.get("origin"),
    forwardedHost: headerStore.get("x-forwarded-host"),
    forwardedProto: headerStore.get("x-forwarded-proto"),
    host: headerStore.get("host"),
  });
}

function mapAuthError(errorMessage: string, error?: unknown): string {
  const temporary = authFailureMessage(error ?? { message: errorMessage });
  if (temporary) return temporary;
  const lower = errorMessage.toLowerCase();
  if (lower.includes("email not confirmed")) {
    return "Please confirm your email address using the link sent to your inbox before signing in.";
  }
  if (lower.includes("user already registered") || lower.includes("already been registered")) {
    return "An account with this email already exists. Try signing in instead.";
  }
  if (lower.includes("public signup permits only seeker or owner")) {
    return "Public registration only permits Seeker or Property Owner accounts.";
  }
  return "Authentication could not be completed. Please try again.";
}

/**
 * Signs in an existing user using email and password, validates active profile
 * membership, and redirects to their role portal or safe requested path.
 */
export async function loginAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const captcha = captchaInput(formData);
  if (!captcha.ok) return { status: "error", message: "Complete the verification challenge and try again." };
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const nextRaw = formData.get("next");
  const nextPath = typeof nextRaw === "string" ? nextRaw : null;

  if (!email || !email.includes("@")) {
    return { status: "error", message: "Please enter a valid email address." };
  }
  if (!meetsLoginPasswordMinimum(password)) {
    return {
      status: "error",
      message: `Please enter your password (at least ${LOGIN_PASSWORD_MIN_LENGTH} characters).`,
    };
  }

  const supabase = await createClient();
  const { data, error } = await observeAuth("login", () => timed("login", supabase.auth.signInWithPassword({ email, password, options: { captchaToken: captcha.token } })));

  if (error || !data.user) {
    if (!error) await record("auth.operation_unconfirmed", null, { operation: "login" });
    return {
      status: "error",
      message: mapAuthError(error?.message ?? "Unable to sign in.", error),
    };
  }

  const assurance = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (assurance.error) {
    await supabase.auth.signOut({ scope: "local" });
    return { status: "error", message: "Sign-in verification is unavailable. Try again." };
  }
  if (assurance.data.nextLevel === "aal2" && assurance.data.currentLevel !== "aal2") {
    redirect("/auth/mfa?" + new URLSearchParams({ next: nextPath ?? "" }));
  }

  const { data: profile, error: profileError } = await timed("login.profile", supabase
    .from("profiles")
    .select("role, is_active, deleted_at")
    .eq("id", data.user.id)
    .maybeSingle());

  if (
    profileError ||
    !profile ||
    !profile.is_active ||
    profile.deleted_at !== null
  ) {
    if (!profileError && profile?.is_active === false && !profile.deleted_at) {
      await record("access.suspended_denied", data.user.id, { surface: "login" });
    } else {
      await record("auth.operation_unconfirmed", data.user.id, { operation: "login" });
    }
    await supabase.auth.signOut();
    return {
      status: "error",
      message: authFailureMessage(profileError) ?? "Your account is currently inactive or unavailable.",
    };
  }

  const role = profile.role as UserRole;
  await record("auth.login_succeeded", data.user.id);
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
  const captcha = captchaInput(formData);
  if (!captcha.ok) return { status: "error", message: "Complete the verification challenge and try again." };
  const validation = validateRegistrationInput({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    phone: formData.get("phone"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
    role: formData.get("role"),
    userType: formData.get("userType"),
    hostDisplayName: formData.get("hostDisplayName"),
  });

  if (!validation.valid) {
    return {
      status: "error",
      message: validation.message,
    };
  }

  const {
    fullName,
    email,
    phone,
    password,
    role,
    userType,
    hostDisplayName,
  } = validation.data;

  const metadata: Record<string, string> = {
    full_name: fullName,
    phone,
    role,
  };
  if (role === "seeker" && userType) {
    metadata.user_type = userType;
  } else if (role === "owner" && hostDisplayName) {
    metadata.host_display_name = hostDisplayName;
  }

  const origin = await resolveRequestOrigin();
  const nextDefault = getDashboardPathForRole(role);
  const emailRedirectTo = `${origin}/auth/callback?next=${encodeURIComponent(nextDefault)}`;

  const supabase = await createClient();
  const { data, error } = await observeAuth("registration", () => supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo, captchaToken: captcha.token,
      data: metadata,
    },
  }));

  if (error) {
    return {
      status: "error",
      message: error.code === "weak_password" ? WEAK_PASSWORD_MESSAGE : mapAuthError(error.message, error),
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

  // Persist the validated phone number into public.profiles without altering handle_new_user().
  if (data.user?.id) {
    if (data.session) {
      const { error: phoneUpdateError } = await supabase
        .from("profiles")
        .update({ phone })
        .eq("id", data.user.id);

      if (phoneUpdateError) {
        console.error("[auth] Failed to save registration phone via session", {
          code: phoneUpdateError.code,
        });
      }
    } else {
      try {
        const adminClient = createAdminClient();
        const { error: phoneUpdateError } = await adminClient
          .from("profiles")
          .update({ phone })
          .eq("id", data.user.id)
          .is("phone", null);

        if (phoneUpdateError) {
          console.error("[auth] Failed to save registration phone", {
            code: phoneUpdateError.code,
          });
        }
      } catch {
        // Fallback sync also runs in /auth/callback upon email confirmation.
      }
    }
  }

  // If confirmation emails are disabled (default local dev), session is created immediately.
  if (data.session) {
    redirect(nextDefault);
  }

  return {
    status: "success",
    message:
      "Account created! Check your email for the confirmation link before signing in.",
    submittedEmail: email,
    submittedRole: role,
  };
}

/**
 * Resends the Supabase signup confirmation email for an unverified account,
 * preserving role/next context while respecting rate limits and privacy.
 */
export async function resendVerificationEmailAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const roleRaw = formData.get("role");
  const nextRaw = formData.get("next");
  const submittedRole =
    roleRaw === "owner" || roleRaw === "seeker" ? roleRaw : undefined;

  if (!email || !email.includes("@")) {
    return {
      status: "error",
      message: "Please enter a valid email address first.",
    };
  }

  const origin = await resolveRequestOrigin();
  const emailRedirectTo = buildResendVerificationRedirectUrl({
    origin,
    role: submittedRole,
    next: typeof nextRaw === "string" ? nextRaw : null,
  });
  const supabase = await createClient();

  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
    options: {
      emailRedirectTo,
    },
  });

  if (error) {
    const lower = error.message.toLowerCase();
    if (
      lower.includes("rate limit") ||
      lower.includes("too many requests") ||
      lower.includes("for security purposes") ||
      error.status === 429
    ) {
      return {
        status: "error",
        message:
          "Too many verification email requests. Please wait a moment before trying again.",
        submittedEmail: email,
      };
    }

    if (
      lower.includes("failed to fetch") ||
      lower.includes("fetch failed") ||
      lower.includes("network") ||
      lower.includes("smtp") ||
      lower.includes("error sending confirmation email")
    ) {
      console.error("[auth] Resend verification email delivery failed", {
        code: error.code ?? null,
        status: error.status ?? null,
      });
      return {
        status: "error",
        message:
          "Unable to send the verification email right now. Please try again shortly.",
        submittedEmail: email,
      };
    }
  }

  return {
    status: "success",
    message:
      "If an unverified account exists for that email address, a new verification link has been sent. Please check your inbox and spam folder.",
    submittedEmail: email,
  };
}

/**
 * Signs out the current authenticated user, clears auth cookies, and returns to login.
 */
export async function logoutAction(): Promise<void> {
  const store = await cookies();
  const snapshot = store.getAll();
  const provider = { provider_result: "unknown" };
  const revoked = await finishLogout(
    snapshot.map(({ name }) => name),
    (name) => store.delete(name),
    async (signal) => {
      // Never let a late refresh write cookies after local sign-out.
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (!url || !key) return false;
      const client = createServerClient(url, key, {
        cookies: { getAll: () => snapshot, setAll: () => {} },
        global: { fetch: async (input, init) => {
          const response = await fetch(input, { ...init, signal });
          if (new URL(response.url).pathname.endsWith("/logout")) {
            provider.provider_result = response.ok ? "confirmed" : rejected(response) ? "failed" : "unknown";
          }
          return response;
        } },
      });
      const { error } = await client.auth.signOut();
      return !error;
    },
  ).catch(async (error) => {
    await record("auth.logout_failed", null, provider);
    throw error;
  });
  await record("auth.logout_succeeded", null, provider);
  redirect(revoked ? "/login?message=signed_out" : "/login?error=Local%20sign-out%20only.%20Other%20sessions%20may%20still%20be%20active.");

}

/**
 * Requests a Supabase password recovery email routed back through /auth/callback.
 */
export async function requestPasswordResetAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const captcha = captchaInput(formData);
  if (!captcha.ok) return { status: "error", message: "Complete the verification challenge and try again." };
  const origin = await resolveRequestOrigin();
  const supabase = await createClient();

  return executeRequestPasswordReset({
    email: formData.get("email"),
    origin,
    resetPasswordForEmail: async (email, options) =>
      observeAuth("reset", () => supabase.auth.resetPasswordForEmail(email, { ...options, captchaToken: captcha.token })),
    onDeliveryFailure: (details) => {
      console.error("[auth] Password reset email request failed", details);
    },
  });
}

/**
 * Updates the password for the verified active recovery session and redirects to login.
 */
export async function updatePasswordAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const supabase = await createClient();

  const store = await cookies();
  const { data } = await supabase.auth.getClaims();
  if (!validRecovery(store.get(recoveryCookie)?.value ?? "", data?.claims.session_id ?? "",
    recoverySigningKey(), Math.floor(Date.now()/1000))) {
    return { status: "error", message: "Request a new password reset link and open it in this browser." };
  }
  let recoveryActor: string | null = null;
  const result = await executeUpdatePassword({
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
    getAuthContext: async () => {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        return { userId: null, isActiveProfile: false };
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role, is_active, deleted_at")
        .eq("id", user.id)
        .maybeSingle();

      if (
        profileError ||
        !profile ||
        !profile.is_active ||
        profile.deleted_at !== null
      ) {
        return { userId: user.id, isActiveProfile: false };
      }

      recoveryActor = user.id;
      return {
        userId: user.id,
        isActiveProfile: true,
        role: profile.role as UserRole,
      };
    },
    updateUserPassword: async (password) =>
      observeAuth("password", () => supabase.auth.updateUser({ password }), recoveryActor),
  });

  if (result.status !== "success") {
    return {
      status: result.status,
      message: result.message,
    };
  }

  store.delete(recoveryCookie);
  await supabase.auth.signOut({ scope: "local" }).catch(() => null);
  redirect(result.redirectTo ?? "/login?message=password_updated");
}
