import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import {
  getDashboardPathForRole,
  resolveRoleRedirectTarget,
} from "@/lib/auth/session";
import type { UserRole } from "@/types/accommodation";

const VALID_OTP_TYPES = new Set<EmailOtpType>([
  "signup",
  "email",
  "recovery",
  "invite",
  "email_change",
]);

/**
 * Handles PKCE code exchange and email confirmation OTP verification links
 * from Supabase Auth, then redirects to the verified user's target route.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const nextParam = searchParams.get("next");

  const supabase = await createClient();
  let authSucceeded = false;

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    authSucceeded = !error;
  } else if (tokenHash && type && VALID_OTP_TYPES.has(type)) {
    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    });
    authSucceeded = !error;
  }

  if (!authSucceeded) {
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent(
        "Email verification link is invalid or has expired. Please sign in or request a new link."
      )}`
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  let resolvedRole: UserRole | null = null;
  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    if (profile?.role) {
      resolvedRole = profile.role as UserRole;
    }
  }

  const target = resolvedRole
    ? resolveRoleRedirectTarget(nextParam, resolvedRole)
    : nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//")
      ? nextParam
      : getDashboardPathForRole("seeker");
  return NextResponse.redirect(`${origin}${target}`);
}
