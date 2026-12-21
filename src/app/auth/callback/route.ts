import { observeAuth, record } from "@/lib/security/record";
import { recoverySigningKey } from "@/lib/auth/recovery-key";
import { recoveryProof, recoveryCookie, lifetime } from "@/lib/auth/recovery-proof";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { executeAuthCallback } from "@/lib/auth/callback";
import { resolveAppOrigin, sanitizeRedirectPath } from "@/lib/auth/redirects";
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

  let recovery = false;
  let recoveryChallenge = false;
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
      const { data, error } = await observeAuth(type === "recovery" ? "recovery" : "verification",
        () => supabase.auth.verifyOtp({ type, token_hash }));
      if (!error && data.user && data.session) {
        if (type === "signup" && data.user.email_confirmed_at) await record("auth.email_verified", data.user.id);
        if (type === "recovery") await record("auth.recovery_verified", data.user.id);
      }
      recovery = !error && type === "recovery";
      return {
        error: error
          ? { code: error.code ?? null, message: error.message }
          : null,
      };
    },
    exchangeCodeForSession: async (code) => {
      const { data, error } = await observeAuth("verification", () => supabase.auth.exchangeCodeForSession(code));
      recovery = !error && "redirectType" in data && data.redirectType === "recovery";
      if (recovery && data.user && data.session) await record("auth.recovery_verified", data.user.id);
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
    challengeDestination: async (fresh) => {
      const {data,error}=await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if(error||data.nextLevel!=="aal2"||data.currentLevel==="aal2")return null;
      recoveryChallenge=fresh&&recovery;
      const next=recoveryChallenge?"/reset-password":sanitizeRedirectPath(searchParams.get("next"),"");
      return origin+"/auth/mfa?"+new URLSearchParams({next});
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

  const response = NextResponse.redirect(destination);
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  if (recovery && (recoveryChallenge || new URL(destination, origin).pathname === "/reset-password")) {
    const { data } = await supabase.auth.getClaims();
    const session = data?.claims.session_id;
    const key = recoverySigningKey();
    if (session && key) {
      response.cookies.set(recoveryCookie, recoveryProof(session, key, Math.floor(Date.now()/1000) + lifetime), {
        httpOnly: true, sameSite: "lax", secure: new URL(origin).protocol === "https:",
        path: "/", maxAge: lifetime,
      });
    }
  }
  return response;
}
