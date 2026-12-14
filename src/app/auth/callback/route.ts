import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { executeAuthCallback } from "@/lib/auth/callback";
import { resolveAppOrigin } from "@/lib/auth/redirects";
import { sendVerifiedWelcomeEmail } from "@/lib/email/events";

/**
 * Handles token_hash OTP verification and PKCE code exchange callbacks from
 * Supabase Auth, validates account state, and redirects safely by role.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin: nextUrlOrigin } = request.nextUrl;
  const origin = resolveAppOrigin({
    forwardedHost: request.headers.get("x-forwarded-host"),
    forwardedProto: request.headers.get("x-forwarded-proto"),
    host: request.headers.get("host"),
    fallbackOrigin: nextUrlOrigin,
  });

  const supabase = await createClient();

  const destination = await executeAuthCallback({
    origin,
    searchParams: {
      code: searchParams.get("code"),
      tokenHash: searchParams.get("token_hash"),
      type: searchParams.get("type"),
      next: searchParams.get("next"),
      error: searchParams.get("error"),
      errorCode: searchParams.get("error_code"),
      errorDescription: searchParams.get("error_description"),
    },
    verifyOtp: async ({ type, token_hash }) => {
      const { error } = await supabase.auth.verifyOtp({ type, token_hash });
      return {
        error: error
          ? { code: error.code ?? null, message: error.message }
          : null,
      };
    },
    exchangeCodeForSession: async (code) => {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      return {
        error: error
          ? { code: error.code ?? null, message: error.message }
          : null,
      };
    },
    getUser: async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      return {
        user: user
          ? {
              id: user.id,
              email: user.email ?? null,
              email_confirmed_at: user.email_confirmed_at ?? null,
              user_metadata:
                (user.user_metadata as Record<string, unknown> | undefined) ??
                null,
            }
          : null,
      };
    },
    getProfile: async (userId) => {
      const { data: profile } = await supabase
        .from("profiles")
        .select("role, phone, full_name, is_active, deleted_at")
        .eq("id", userId)
        .maybeSingle();
      return profile ?? null;
    },
    syncMetadataPhone: async (userId, phone) => {
      await supabase
        .from("profiles")
        .update({ phone })
        .eq("id", userId)
        .is("phone", null);
    },
    signOut: async () => {
      await supabase.auth.signOut({ scope: "local" }).catch(() => null);
    },
    sendWelcomeEmail: async (params) => {
      await sendVerifiedWelcomeEmail(params);
    },
  });

  return NextResponse.redirect(destination);
}
