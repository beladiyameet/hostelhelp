import { executeAuthCallback } from "@/lib/auth/callback";
import { test } from "node:test";
import assert from "node:assert/strict";
import { recoveryProof, validRecovery } from "@/lib/auth/recovery-proof";

test("recovery is short lived and bound to its callback session", () => {
  const now = 1800000000;
  const proof = recoveryProof("a", "fixture", now+900);
  assert.ok(validRecovery(proof,"a","fixture",now));
  assert.equal(validRecovery(proof,"b","fixture",now),false);
  assert.equal(validRecovery(proof,"a","fixture",now+900),false);
  assert.equal(validRecovery(proof,"a","other",now),false);
  assert.equal(validRecovery("", "a","fixture",now),false);
});

test("callback never welcomes or routes a session without an active database profile", async () => {
  let signedOut = false;
  const location = await executeAuthCallback({
    origin: "http://localhost:3000", searchParams: { code: "fixture" },
    verifyOtp: async () => ({ error: null }),
    exchangeCodeForSession: async () => ({ error: null }),
    getUser: async () => ({ user: { id: "fixture", email: "fixture@example.invalid", email_confirmed_at: "today" } }),
    getProfile: async () => null,
    syncMetadataPhone: async () => assert.fail(),
    sendWelcomeEmail: async () => assert.fail(),
    signOut: async () => { signedOut = true; },
  });
  assert.equal(signedOut, true);
  assert.equal(new URL(location).pathname, "/login");
});
