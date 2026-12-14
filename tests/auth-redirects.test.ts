import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { executeAuthCallback } from "@/lib/auth/callback";
import {
  buildLoginRedirectPath,
  buildResendVerificationRedirectUrl,
  getDashboardPathForRole,
  isProtectedAppPath,
  isSupabaseSessionCookieName,
  resolveAppOrigin,
  resolveRoleRedirectTarget,
  sanitizeRedirectPath,
} from "@/lib/auth/redirects";

describe("Authentication Callbacks & Redirect Safety", () => {
  it("handles signup confirmation via token_hash/verifyOtp cleanly without PKCE cookies and routes by DB role", async () => {
    const welcomeCalls: Array<{
      userId: string;
      email: string;
      role: string;
      origin: string;
    }> = [];
    const syncedPhones: Array<{ userId: string; phone: string }> = [];

    const seekerRedirect = await executeAuthCallback({
      origin: "http://localhost:3000",
      searchParams: {
        tokenHash: "tok_signup_seeker",
        type: "signup",
      },
      verifyOtp: async ({ type, token_hash }) => {
        assert.equal(type, "signup");
        assert.equal(token_hash, "tok_signup_seeker");
        return { error: null };
      },
      exchangeCodeForSession: async () => {
        throw new Error("Should not exchange PKCE code when token_hash is used");
      },
      getUser: async () => ({
        user: {
          id: "11111111-1111-4111-8111-111111111111",
          email: "seeker@example.com",
          email_confirmed_at: "2026-12-09T07:00:00Z",
          user_metadata: { full_name: "Aarav Patel", phone: "+919876543210" },
        },
      }),
      getProfile: async () => ({
        role: "seeker",
        phone: null,
        full_name: "Aarav Patel",
        is_active: true,
        deleted_at: null,
      }),
      syncMetadataPhone: async (userId, phone) => {
        syncedPhones.push({ userId, phone });
      },
      signOut: async () => {},
      sendWelcomeEmail: async (payload) => {
        welcomeCalls.push({
          userId: payload.userId,
          email: payload.email,
          role: payload.role,
          origin: payload.origin,
        });
      },
    });

    assert.equal(seekerRedirect, "http://localhost:3000/dashboard");
    assert.deepEqual(syncedPhones, [
      {
        userId: "11111111-1111-4111-8111-111111111111",
        phone: "+919876543210",
      },
    ]);
    assert.equal(welcomeCalls.length, 1);
    assert.equal(welcomeCalls[0]?.role, "seeker");

    const ownerRedirect = await executeAuthCallback({
      origin: "http://localhost:3000",
      searchParams: {
        tokenHash: "tok_signup_owner",
        type: "signup",
      },
      verifyOtp: async () => ({ error: null }),
      exchangeCodeForSession: async () => ({ error: null }),
      getUser: async () => ({
        user: {
          id: "22222222-2222-4222-8222-222222222222",
          email: "owner@example.com",
          email_confirmed_at: "2026-12-09T07:00:00Z",
        },
      }),
      getProfile: async () => ({
        role: "owner",
        phone: "+919825012345",
        full_name: "Desai Host",
        is_active: true,
        deleted_at: null,
      }),
      syncMetadataPhone: async () => {},
      signOut: async () => {},
      sendWelcomeEmail: async (payload) => {
        welcomeCalls.push({
          userId: payload.userId,
          email: payload.email,
          role: payload.role,
          origin: payload.origin,
        });
      },
    });

    assert.equal(ownerRedirect, "http://localhost:3000/owner");
    assert.equal(welcomeCalls.length, 2);
    assert.equal(welcomeCalls[1]?.role, "owner");
  });

  it("handles recovery token_hash callbacks to /reset-password without sending welcome emails", async () => {
    let welcomeSent = false;

    const destination = await executeAuthCallback({
      origin: "http://localhost:3000",
      searchParams: {
        tokenHash: "tok_recovery",
        type: "recovery",
        next: "/reset-password",
      },
      verifyOtp: async ({ type, token_hash }) => {
        assert.equal(type, "recovery");
        assert.equal(token_hash, "tok_recovery");
        return { error: null };
      },
      exchangeCodeForSession: async () => ({ error: null }),
      getUser: async () => ({
        user: {
          id: "11111111-1111-4111-8111-111111111111",
          email: "seeker@example.com",
          email_confirmed_at: "2026-12-09T07:00:00Z",
        },
      }),
      getProfile: async () => ({
        role: "seeker",
        phone: "+919876543210",
        full_name: "Aarav Patel",
        is_active: true,
        deleted_at: null,
      }),
      syncMetadataPhone: async () => {},
      signOut: async () => {},
      sendWelcomeEmail: async () => {
        welcomeSent = true;
      },
    });

    assert.equal(destination, "http://localhost:3000/reset-password");
    assert.equal(welcomeSent, false);
  });

  it("preserves PKCE ?code= callback compatibility and reports missing code_verifier cleanly", async () => {
    const pkceSuccess = await executeAuthCallback({
      origin: "http://localhost:3000",
      searchParams: {
        code: "pkce_auth_code_123",
        next: "/owner/properties/new",
      },
      verifyOtp: async () => ({ error: null }),
      exchangeCodeForSession: async (code) => {
        assert.equal(code, "pkce_auth_code_123");
        return { error: null };
      },
      getUser: async () => ({
        user: {
          id: "22222222-2222-4222-8222-222222222222",
          email: "owner@example.com",
          email_confirmed_at: "2026-12-09T07:00:00Z",
        },
      }),
      getProfile: async () => ({
        role: "owner",
        phone: "+919825012345",
        full_name: "Owner",
        is_active: true,
        deleted_at: null,
      }),
      syncMetadataPhone: async () => {},
      signOut: async () => {},
      sendWelcomeEmail: async () => {},
    });

    assert.equal(pkceSuccess, "http://localhost:3000/owner/properties/new");

    const pkceMissingVerifier = await executeAuthCallback({
      origin: "http://localhost:3000",
      searchParams: {
        code: "pkce_auth_code_123",
      },
      verifyOtp: async () => ({ error: null }),
      exchangeCodeForSession: async () => ({
        error: {
          code: "pkce_code_verifier_not_found",
          message: "PKCE code verifier not found in storage.",
        },
      }),
      getUser: async () => ({ user: null }),
      getProfile: async () => null,
      syncMetadataPhone: async () => {},
      signOut: async () => {},
      sendWelcomeEmail: async () => {},
    });

    assert.match(pkceMissingVerifier, /^http:\/\/localhost:3000\/login\?error=/);
    assert.match(
      decodeURIComponent(pkceMissingVerifier),
      /could not be completed in this browser session/i
    );
  });

  it("handles expired, Supabase error query params, reused active links, and inactive profiles safely", async () => {
    const expiredQueryError = await executeAuthCallback({
      origin: "http://localhost:3000",
      searchParams: {
        error: "access_denied",
        errorCode: "otp_expired",
        errorDescription: "Email link is invalid or has expired",
      },
      verifyOtp: async () => ({ error: null }),
      exchangeCodeForSession: async () => ({ error: null }),
      getUser: async () => ({ user: null }),
      getProfile: async () => null,
      syncMetadataPhone: async () => {},
      signOut: async () => {},
      sendWelcomeEmail: async () => {},
    });
    assert.match(expiredQueryError, /^http:\/\/localhost:3000\/login\?error=/);
    assert.match(decodeURIComponent(expiredQueryError), /expired|already been used/i);

    // Reused signup verification link when this browser already holds a verified active session
    const reusedWhileLoggedIn = await executeAuthCallback({
      origin: "http://localhost:3000",
      searchParams: {
        tokenHash: "already_used_hash",
        type: "signup",
      },
      verifyOtp: async () => ({
        error: { code: "otp_expired", message: "Token has expired or is invalid" },
      }),
      exchangeCodeForSession: async () => ({ error: null }),
      getUser: async () => ({
        user: {
          id: "22222222-2222-4222-8222-222222222222",
          email: "owner@example.com",
          email_confirmed_at: "2026-12-09T07:00:00Z",
        },
      }),
      getProfile: async () => ({
        role: "owner",
        phone: "+919825012345",
        full_name: "Owner",
        is_active: true,
        deleted_at: null,
      }),
      syncMetadataPhone: async () => {},
      signOut: async () => {},
      sendWelcomeEmail: async () => {},
    });
    assert.equal(reusedWhileLoggedIn, "http://localhost:3000/owner");

    // Failed recovery token must NEVER redirect to /reset-password even if signed in
    const failedRecoveryWhileSignedIn = await executeAuthCallback({
      origin: "http://localhost:3000",
      searchParams: {
        tokenHash: "expired_recovery_hash",
        type: "recovery",
        next: "/reset-password",
      },
      verifyOtp: async () => ({
        error: { code: "otp_expired", message: "Token has expired or is invalid" },
      }),
      exchangeCodeForSession: async () => ({ error: null }),
      getUser: async () => ({
        user: {
          id: "11111111-1111-4111-8111-111111111111",
          email: "seeker@example.com",
          email_confirmed_at: "2026-12-09T07:00:00Z",
        },
      }),
      getProfile: async () => ({
        role: "seeker",
        is_active: true,
        deleted_at: null,
      }),
      syncMetadataPhone: async () => {},
      signOut: async () => {},
      sendWelcomeEmail: async () => {},
    });
    assert.match(
      failedRecoveryWhileSignedIn,
      /^http:\/\/localhost:3000\/login\?error=/
    );
    assert.match(
      decodeURIComponent(failedRecoveryWhileSignedIn),
      /password reset link/i
    );

    // Suspended or deleted profile is signed out immediately
    let signedOut = false;
    const inactiveRedirect = await executeAuthCallback({
      origin: "http://localhost:3000",
      searchParams: {
        tokenHash: "valid_hash",
        type: "signup",
      },
      verifyOtp: async () => ({ error: null }),
      exchangeCodeForSession: async () => ({ error: null }),
      getUser: async () => ({
        user: {
          id: "33333333-3333-4333-8333-333333333333",
          email: "suspended@example.com",
          email_confirmed_at: "2026-12-09T07:00:00Z",
        },
      }),
      getProfile: async () => ({
        role: "seeker",
        is_active: false,
        deleted_at: null,
      }),
      syncMetadataPhone: async () => {},
      signOut: async () => {
        signedOut = true;
      },
      sendWelcomeEmail: async () => {},
    });
    assert.equal(signedOut, true);
    assert.match(decodeURIComponent(inactiveRedirect), /inactive or unavailable/i);
  });

  it("enforces seeker, owner, and admin role portals and rejects cross-role or unsafe redirects", () => {
    assert.equal(getDashboardPathForRole("seeker"), "/dashboard");
    assert.equal(getDashboardPathForRole("owner"), "/owner");
    assert.equal(getDashboardPathForRole("admin"), "/admin");

    assert.equal(
      resolveRoleRedirectTarget("/dashboard/favourites", "seeker"),
      "/dashboard/favourites"
    );
    assert.equal(
      resolveRoleRedirectTarget("/owner/properties/new", "seeker"),
      "/dashboard"
    );
    assert.equal(resolveRoleRedirectTarget("/admin/users", "owner"), "/owner");
    assert.equal(
      resolveRoleRedirectTarget("/owner/properties/abc", "owner"),
      "/owner/properties/abc"
    );
    assert.equal(
      resolveRoleRedirectTarget("/admin/reports", "admin"),
      "/admin/reports"
    );
    assert.equal(
      resolveRoleRedirectTarget("/properties/123?tab=rooms", "seeker"),
      "/properties/123?tab=rooms"
    );

    // Unsafe external, protocol-relative, backslash, and /auth/* paths must be rejected
    for (const unsafe of [
      "https://evil.example/phish",
      "//evil.example/phish",
      "/\\evil.example",
      "/auth/callback",
      "/auth",
      "/dashboard\r\nSet-Cookie:evil=1",
    ]) {
      assert.equal(sanitizeRedirectPath(unsafe, "/login"), "/login");
      assert.equal(resolveRoleRedirectTarget(unsafe, "owner"), "/owner");
    }
  });

  it("preserves role context on verification resend and resolves localhost origin consistently", () => {
    assert.equal(
      buildResendVerificationRedirectUrl({
        origin: "http://localhost:3000/",
        role: "owner",
      }),
      "http://localhost:3000/auth/callback?next=%2Fowner"
    );
    assert.equal(
      buildResendVerificationRedirectUrl({
        origin: "http://localhost:3000",
        role: "seeker",
      }),
      "http://localhost:3000/auth/callback?next=%2Fdashboard"
    );
    assert.equal(
      buildResendVerificationRedirectUrl({
        origin: "http://localhost:3000",
        next: "/properties/abc",
      }),
      "http://localhost:3000/auth/callback?next=%2Fproperties%2Fabc"
    );
    assert.equal(
      buildResendVerificationRedirectUrl({
        origin: "http://localhost:3000",
        next: "//evil.example",
      }),
      "http://localhost:3000/auth/callback"
    );

    assert.equal(resolveAppOrigin({}, {}), "http://localhost:3000");
    assert.equal(
      resolveAppOrigin({ host: "0.0.0.0:3000" }, {}),
      "http://localhost:3000"
    );
    assert.equal(
      resolveAppOrigin({ origin: "http://localhost:3000/" }, {}),
      "http://localhost:3000"
    );
  });

  it("enforces strict allowlist validation in resolveAppOrigin() and rejects spoofed headers", () => {
    const prodEnv = {
      NODE_ENV: "production",
      NEXT_PUBLIC_SITE_URL: "https://hostelhelp.in/",
      NEXT_PUBLIC_APP_URL: "https://app.hostelhelp.in",
      VERCEL_URL: "hostelhelp-git-preview.vercel.app",
    };

    // Valid configured production & preview origins in production
    assert.equal(
      resolveAppOrigin({ origin: "https://hostelhelp.in" }, prodEnv),
      "https://hostelhelp.in"
    );
    assert.equal(
      resolveAppOrigin({ origin: "https://app.hostelhelp.in" }, prodEnv),
      "https://app.hostelhelp.in"
    );
    assert.equal(
      resolveAppOrigin(
        {
          forwardedHost: "hostelhelp-git-preview.vercel.app",
          forwardedProto: "https",
        },
        prodEnv
      ),
      "https://hostelhelp-git-preview.vercel.app"
    );

    // Valid local development & test hosts (accepted even if NEXT_PUBLIC_SITE_URL is set)
    for (const devEnv of [
      {},
      { NODE_ENV: "development" },
      { NODE_ENV: "test" },
      { NODE_ENV: "development", NEXT_PUBLIC_SITE_URL: "https://hostelhelp.in" },
    ]) {
      assert.equal(
        resolveAppOrigin({ host: "localhost:3000" }, devEnv),
        "http://localhost:3000"
      );
      assert.equal(
        resolveAppOrigin({ host: "127.0.0.1:3000" }, devEnv),
        "http://127.0.0.1:3000"
      );
      assert.equal(
        resolveAppOrigin({ host: "[::1]:3000" }, devEnv),
        "http://[::1]:3000"
      );
      assert.equal(
        resolveAppOrigin({ origin: "http://0.0.0.0:3000" }, devEnv),
        "http://localhost:3000"
      );
      assert.equal(
        resolveAppOrigin({ fallbackOrigin: "http://0.0.0.0:3000" }, devEnv),
        "http://localhost:3000"
      );
    }

    // Production must reject incoming localhost origins (localhost, 127.0.0.1, [::1], 0.0.0.0)
    for (const localHeader of [
      { origin: "http://localhost:3000" },
      { origin: "http://127.0.0.1:3000" },
      { origin: "http://[::1]:3000" },
      { origin: "http://0.0.0.0:3000" },
      { forwardedHost: "localhost:3000", forwardedProto: "http" },
      { host: "127.0.0.1:4000" },
      { fallbackOrigin: "http://[::1]:4000" },
    ]) {
      assert.equal(
        resolveAppOrigin(localHeader, prodEnv),
        "https://hostelhelp.in"
      );
      // Missing production config must NEVER trust incoming localhost or arbitrary headers
      assert.equal(
        resolveAppOrigin(localHeader, { NODE_ENV: "production" }),
        "http://localhost:3000"
      );
    }

    // Reject spoofed/malformed/path/credential/CRLF/proto-mismatched inputs in dev & prod
    for (const unsafeHeaders of [
      { origin: "https://evil.example" },
      { origin: "not-a-valid-url" },
      { origin: "https://user:pass@localhost:3000" },
      { origin: "http://user@127.0.0.1:3000" },
      { origin: "http://localhost:3000/unexpected/path" },
      { origin: "http://localhost:3000?foo=bar" },
      { origin: "http://localhost:3000#frag" },
      { origin: "https://localhost:3000" },
      { origin: "http://localhost:3000\r\nSet-Cookie: a=1" },
      { forwardedHost: "evil.example", forwardedProto: "https" },
      { forwardedHost: "localhost:3000@evil.example" },
      { forwardedHost: "localhost:3000", forwardedProto: "javascript" },
      { forwardedHost: "localhost:3000", forwardedProto: "https" },
      { host: "evil.example" },
      { host: "localhost:3000/evil" },
      { host: "localhost:3000\nX-Injected: true" },
    ]) {
      assert.equal(
        resolveAppOrigin(unsafeHeaders, { NODE_ENV: "development" }),
        "http://localhost:3000"
      );
      assert.equal(
        resolveAppOrigin(unsafeHeaders, prodEnv),
        "https://hostelhelp.in"
      );
      assert.equal(
        resolveAppOrigin(unsafeHeaders, { NODE_ENV: "production" }),
        "http://localhost:3000"
      );
    }

    // Safe fallback when production headers are missing
    assert.equal(resolveAppOrigin({}, prodEnv), "https://hostelhelp.in");

    // Downgrade attempt on production domain (http instead of https) falls back to https
    assert.equal(
      resolveAppOrigin(
        { forwardedHost: "hostelhelp.in", forwardedProto: "http" },
        prodEnv
      ),
      "https://hostelhelp.in"
    );
  });

  it("excludes PKCE verifier cookies from session checks and computes protected route redirects", () => {
    // Session cookies & chunked session cookies pass
    assert.equal(isSupabaseSessionCookieName("sb-hostelhelp-auth-token"), true);
    assert.equal(isSupabaseSessionCookieName("sb-hostelhelp-auth-token.0"), true);

    // PKCE verifier & flow index cookies do not count as authenticated sessions
    assert.equal(
      isSupabaseSessionCookieName("sb-hostelhelp-auth-token-code-verifier"),
      false
    );
    assert.equal(
      isSupabaseSessionCookieName(
        "sb-hostelhelp-auth-token-flow-abcdef123456-code-verifier"
      ),
      false
    );
    assert.equal(
      isSupabaseSessionCookieName("sb-hostelhelp-auth-token-flows-code-verifier"),
      false
    );

    assert.equal(isProtectedAppPath("/dashboard"), true);
    assert.equal(isProtectedAppPath("/dashboard/inquiries/123"), true);
    assert.equal(isProtectedAppPath("/owner/properties/new"), true);
    assert.equal(isProtectedAppPath("/admin/verifications"), true);
    assert.equal(isProtectedAppPath("/search"), false);
    assert.equal(isProtectedAppPath("/reset-password"), false);

    assert.equal(
      buildLoginRedirectPath("/owner/properties/123", "?tab=rooms"),
      "/login?next=%2Fowner%2Fproperties%2F123%3Ftab%3Drooms"
    );
    assert.equal(buildLoginRedirectPath("//evil.com", ""), "/login");
  });
});
