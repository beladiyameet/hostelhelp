import assert from "node:assert/strict";
import { mock, test } from "node:test";

let claim: "new" | "duplicate" | "missing" = "new";
let smtpFailed = false;
let ledgerFailed = false;
const sendMail = mock.fn(async () => {
  if (smtpFailed) throw new Error("provider private detail");
});
const update = mock.fn((values: { status: string; error_message: string | null }) => ({
  eq: async () => {
    if (ledgerFailed) throw new Error("ledger private detail");
    assert.equal(values.status, smtpFailed ? "failed" : "sent");
    assert.equal(values.error_message, smtpFailed ? "Mail service unavailable" : null);
    return { error: null };
  },
}));

mock.module("nodemailer", {
  defaultExport: { createTransport: () => ({ sendMail }) },
});
mock.module(new URL("../src/lib/supabase/admin.ts", import.meta.url).href, {
  namedExports: {
    createAdminClient: () => ({
      from: () => ({
        insert: () => ({
          select: () => ({
            single: async () => ({
              data: claim === "new" ? { id: "test-dispatch-record" } : null,
              error: claim === "duplicate" ? { code: "23505" } : null,
            }),
          }),
        }),
        update,
      }),
    }),
  },
});

const { sendIdempotentEmail } = await import("@/lib/email/mailer");

test("SMTP is used only after a valid unique claim and ledger failure preserves the transport result", async (t) => {
  const configuration = {
    SMTP_HOST: "smtp.example.test",
    SMTP_USER: "sender@example.test",
    SMTP_PASS: "fixture",
    SMTP_PORT: "587",
    EMAIL_FROM: "sender@example.test",
  };
  for (const [name, value] of Object.entries(configuration)) {
    const previous = process.env[name];
    process.env[name] = value;
    t.after(() => {
      if (previous === undefined) delete process.env[name];
      else process.env[name] = previous;
    });
  }
  const logger = t.mock.method(console, "error", () => {});
  const request = {
    idempotencyKey: "fixture", eventType: "fixture",
    to: "test@example.test", template: { subject: "Test", text: "Test", html: "<p>Test</p>" },
  };
  claim = "duplicate";
  assert.deepEqual(await sendIdempotentEmail(request), { sent: false, status: "duplicate_skipped" });
  claim = "missing";
  assert.deepEqual(await sendIdempotentEmail(request), { sent: false, status: "failed" });
  assert.equal(sendMail.mock.callCount(), 0);

  claim = "new";
  assert.deepEqual(await sendIdempotentEmail(request), { sent: true, status: "sent" });
  smtpFailed = true;
  assert.deepEqual(await sendIdempotentEmail(request), { sent: false, status: "failed" });
  ledgerFailed = true;
  assert.deepEqual(await sendIdempotentEmail(request), { sent: false, status: "failed" });
  smtpFailed = false;
  assert.deepEqual(await sendIdempotentEmail(request), { sent: true, status: "sent" });
  assert.equal(sendMail.mock.callCount(), 4);
  assert.equal(update.mock.callCount(), 4);
  assert.doesNotMatch(JSON.stringify(logger.mock.calls.map((call) => call.arguments)), /private detail/);
});
