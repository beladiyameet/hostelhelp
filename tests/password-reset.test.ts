import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  PASSWORD_RESET_GENERIC_SUCCESS,
  buildPasswordRecoveryRedirectUrl,
  executeRequestPasswordReset,
  executeUpdatePassword,
  validateNewPasswordInput,
  validateResetEmailInput,
} from "@/lib/auth/password-reset";

describe("Module A: Password Reset", () => {
  it("normalizes and validates reset email input", () => {
    const ok = validateResetEmailInput("  Student.User@Example.COM ");
    assert.deepEqual(ok, { ok: true, email: "student.user@example.com" });

    assert.equal(validateResetEmailInput("").ok, false);
    assert.equal(validateResetEmailInput("not-an-email").ok, false);
    assert.equal(validateResetEmailInput("user@domain").ok, false);
  });

  it("builds recovery redirect URL pointing to /auth/callback?next=/reset-password", () => {
    assert.equal(
      buildPasswordRecoveryRedirectUrl("https://hostelhelp.in/"),
      "https://hostelhelp.in/auth/callback?next=%2Freset-password"
    );
  });

  it("sends reset link with callback redirect and preserves email privacy", async () => {
    let capturedEmail = "";
    let capturedRedirect = "";

    const res = await executeRequestPasswordReset({
      email: "  Seeker@Gujarat.edu ",
      origin: "http://127.0.0.1:3000",
      resetPasswordForEmail: async (email, options) => {
        capturedEmail = email;
        capturedRedirect = options.redirectTo;
        return { error: null };
      },
    });

    assert.equal(capturedEmail, "seeker@gujarat.edu");
    assert.equal(
      capturedRedirect,
      "http://127.0.0.1:3000/auth/callback?next=%2Freset-password"
    );
    assert.deepEqual(res, {
      status: "success",
      message: PASSWORD_RESET_GENERIC_SUCCESS,
    });

    // Even if Supabase reports an unknown account / generic failure, never leak account existence.
    const maskedRes = await executeRequestPasswordReset({
      email: "missing@example.com",
      origin: "http://127.0.0.1:3000",
      resetPasswordForEmail: async () => ({
        error: { message: "User not found" },
      }),
    });
    assert.deepEqual(maskedRes, {
      status: "success",
      message: PASSWORD_RESET_GENERIC_SUCCESS,
    });

    // Rate-limit errors (429 and GoTrue rate-limit codes) are surfaced safely without disclosing account status.
    const rateLimited = await executeRequestPasswordReset({
      email: "seeker@example.com",
      origin: "http://127.0.0.1:3000",
      resetPasswordForEmail: async () => ({
        error: { status: 429, message: "Too many requests" },
      }),
    });
    assert.equal(rateLimited.status, "error");
    assert.match(rateLimited.message ?? "", /too many reset requests/i);

    const emailQuotaLimited = await executeRequestPasswordReset({
      email: "seeker@example.com",
      origin: "http://localhost:3000",
      resetPasswordForEmail: async () => ({
        error: { code: "over_email_send_rate_limit", message: "Quota exceeded" },
      }),
    });
    assert.equal(emailQuotaLimited.status, "error");
    assert.match(emailQuotaLimited.message ?? "", /too many reset requests/i);

    // Genuine SMTP/server delivery failures must not falsely report email sent.
    let loggedFailureCount = 0;
    const smtpFailure = await executeRequestPasswordReset({
      email: "seeker@example.com",
      origin: "http://localhost:3000",
      resetPasswordForEmail: async () => ({
        error: {
          status: 500,
          code: "unexpected_failure",
          message: "Error sending recovery email",
        },
      }),
      onDeliveryFailure: () => {
        loggedFailureCount += 1;
      },
    });
    assert.equal(smtpFailure.status, "error");
    assert.equal(loggedFailureCount, 1);
    assert.match(smtpFailure.message ?? "", /mail or url configuration issue/i);

    // Disallowed redirect URL errors must surface safely instead of masking.
    const redirectRejected = await executeRequestPasswordReset({
      email: "seeker@example.com",
      origin: "http://localhost:3000",
      resetPasswordForEmail: async () => ({
        error: {
          status: 400,
          message: "redirect_to url is not allowed",
        },
      }),
    });
    assert.equal(redirectRejected.status, "error");

    // Node undici transport errors ("fetch failed") must surface unreachable-service error.
    const unreachableAuth = await executeRequestPasswordReset({
      email: "seeker@example.com",
      origin: "http://localhost:3000",
      resetPasswordForEmail: async () => ({
        error: {
          name: "AuthRetryableFetchError",
          message: "fetch failed",
        },
      }),
    });
    assert.equal(unreachableAuth.status, "error");
    assert.match(
      unreachableAuth.message ?? "",
      /unable to reach the authentication service/i
    );
  });

  it("validates new password policy and matching confirmation", () => {
    const tooShort = validateNewPasswordInput("é".repeat(14), "é".repeat(14));
    assert.equal(tooShort.ok, false);
    if (!tooShort.ok) assert.match(tooShort.message, /at least 15 characters/);

    for (const password of ["a".repeat(15), "a".repeat(72), "é".repeat(36)]) {
      assert.deepEqual(validateNewPasswordInput(password, password), { ok: true, password });
    }

    const mismatch = validateNewPasswordInput("a".repeat(15), "b".repeat(15));
    assert.equal(mismatch.ok, false);
    if (!mismatch.ok) assert.match(mismatch.message, /passwords do not match/i);
  });

  it("rejects oversized passwords before attempting the provider update", async () => {
    for (const password of ["a".repeat(73), "é".repeat(36) + "a"]) {
      const result = await executeUpdatePassword({
        password,
        confirmPassword: password,
        getAuthContext: async () => ({
          userId: "11111111-1111-4111-8111-111111111111",
          isActiveProfile: true,
        }),
        updateUserPassword: async () => assert.fail("Oversized password reached the provider"),
      });
      assert.equal(result.status, "error");
      assert.match(result.message ?? "", /72 UTF-8 bytes/);
    }
  });

  it("maps the provider weak-password response to the new policy", async () => {
    const password = "a".repeat(15);
    const result = await executeUpdatePassword({
      password,
      confirmPassword: password,
      getAuthContext: async () => ({
        userId: "11111111-1111-4111-8111-111111111111",
        isActiveProfile: true,
      }),
      updateUserPassword: async () => ({
        error: { code: "weak_password", message: "Provider password policy rejection" },
      }),
    });
    assert.equal(result.status, "error");
    assert.match(result.message ?? "", /at least 15 characters/);
  });

  it("rejects password update when recovery session is missing or profile is inactive", async () => {
    let updated = false;

    const missingSession = await executeUpdatePassword({
      password: "new password test phrase",
      confirmPassword: "new password test phrase",
      getAuthContext: async () => ({ userId: null, isActiveProfile: false }),
      updateUserPassword: async () => {
        updated = true;
        return { error: null };
      },
    });
    assert.equal(updated, false);
    assert.equal(missingSession.status, "error");
    assert.match(missingSession.message ?? "", /missing or has expired/i);

    const inactiveProfile = await executeUpdatePassword({
      password: "new password test phrase",
      confirmPassword: "new password test phrase",
      getAuthContext: async () => ({
        userId: "11111111-1111-4111-8111-111111111111",
        isActiveProfile: false,
      }),
      updateUserPassword: async () => {
        updated = true;
        return { error: null };
      },
    });
    assert.equal(updated, false);
    assert.equal(inactiveProfile.status, "error");
    assert.match(inactiveProfile.message ?? "", /inactive or unavailable/i);
  });

  it("maps same-password error and succeeds for valid recovery session", async () => {
    const samePassword = await executeUpdatePassword({
      password: "existing password test phrase",
      confirmPassword: "existing password test phrase",
      getAuthContext: async () => ({
        userId: "11111111-1111-4111-8111-111111111111",
        isActiveProfile: true,
        role: "seeker",
      }),
      updateUserPassword: async () => ({
        error: {
          code: "same_password",
          message: "New password should be different from the old password.",
        },
      }),
    });
    assert.equal(samePassword.status, "error");
    assert.match(samePassword.message ?? "", /differs from your current/i);

    let persistedPassword = "";
    const ok = await executeUpdatePassword({
      password: "fresh password test phrase",
      confirmPassword: "fresh password test phrase",
      getAuthContext: async () => ({
        userId: "11111111-1111-4111-8111-111111111111",
        isActiveProfile: true,
        role: "seeker",
      }),
      updateUserPassword: async (pw) => {
        persistedPassword = pw;
        return { error: null };
      },
    });
    assert.equal(persistedPassword, "fresh password test phrase");
    assert.equal(ok.status, "success");
    assert.equal(ok.redirectTo, "/login?message=password_updated");
  });
});
