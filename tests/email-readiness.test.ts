import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { readFileSync } from "node:fs";
import type { SendMailOptions } from "nodemailer";

let claim: "new" | "duplicate" | "missing" = "new";
let smtpFailed = false;
let ledgerFailed = false;
const sendMail = mock.fn<(message: SendMailOptions) => Promise<void>>(async () => {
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
const ownerId = "11111111-1111-4111-8111-111111111111";
const propertyId = "22222222-2222-4222-8222-222222222222";
const coverPath = `${ownerId}/${propertyId}/educational-fixture.png`;
let registeredPath: string | null = coverPath;
let coverBlob: Blob | null = null;
let coverEmail = "test@example.test";
const reads: string[] = [];
const filterValues: [string, string, unknown][] = [];
function photoClient(scope: "anon" | "admin") {
  return {
    from(table: string) {
      reads.push(`${scope}:${table}`);
      const query = {
        select: () => query, is: () => query, order: () => query,
        limit: () => query, abortSignal: () => query,
        eq: (name: string, value: unknown) => {
          filterValues.push([table, name, value]);
          return query;
        },
        maybeSingle: async () => ({
          error: null,
          data: table === "properties" ? { owner_id: ownerId } :
            table === "profiles" ? { email: coverEmail } :
              registeredPath ? { storage_path: registeredPath } : null,
        }),
      };
      return query;
    },
    storage: { from(bucket: string) {
      reads.push(`${scope}:storage:${bucket}`);
      return { download: async (key: string) => {
        assert.equal(key, coverPath);
        return { data: coverBlob, error: null };
      } };
    } },
  };
}
mock.module(new URL("../src/lib/supabase/public.ts", import.meta.url).href, {
  namedExports: { getAnonPublicSupabaseClient: () => photoClient("anon") },
});
mock.module(new URL("../src/lib/supabase/admin.ts", import.meta.url).href, {
  namedExports: {
    createAdminClient: () => {
      const photos = photoClient("admin");
      return {
        ...photos,
        from: (table: string) => table === "email_dispatch_logs" ? ({
        insert: () => ({
          select: () => ({
            single: async () => ({
              data: claim === "new" ? { id: "test-dispatch-record" } : null,
              error: claim === "duplicate" ? { code: "23505" } : null,
            }),
          }),
        }),
        update,
        }) : photos.from(table),
      };
    },
  },
});

const { sendIdempotentEmail } = await import("@/lib/email/mailer");
const { buildPropertyApprovedEmail, buildSupportReplyUserEmail } = await import("@/lib/email/templates");
const { loadImageDecoder } = await import("@/lib/security/scan");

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

test("cover enrichment uses authorized Storage, embeds a matching CID and falls back to text and HTML", async (t) => {
  for (const [name, value] of Object.entries({
    SMTP_HOST: "smtp.example.test", SMTP_USER: "sender@example.test",
    SMTP_PASS: "fixture", EMAIL_FROM: "sender@example.test", NEXT_PUBLIC_SITE_URL: "https://example.test",
  })) {
    const previous = process.env[name];
    process.env[name] = value;
    t.after(() => {
      if (previous === undefined) delete process.env[name];
      else process.env[name] = previous;
    });
  }
  claim = "new";
  smtpFailed = false;
  ledgerFailed = false;
  const decoder = await loadImageDecoder();
  assert.ok(decoder);
  const png = await decoder.default({ create: { width: 1200, height: 900, channels: 3, background: "#304f6d" } })
    .png().toBuffer();
  const validCover = new Blob([new Uint8Array(png)], { type: "image/png" });
  const template = buildPropertyApprovedEmail({
    ownerName: "<Test Host>", propertyTitle: "Fictional Stay & Demo", locality: "Surat",
    ownerPropertyUrl: "https://example.test/owner/properties/fixture",
  });
  const message = () => sendMail.mock.calls.at(-1)!.arguments[0];
  const send = (audience: "public" | "owner" | "admin") => sendIdempotentEmail({
    idempotencyKey: "image-fixture", eventType: "property_test", to: "test@example.test",
    template, cover: { propertyId, audience },
  });

  coverBlob = validCover;
  claim = "duplicate";
  reads.length = 0;
  assert.equal((await send("owner")).status, "duplicate_skipped");
  assert.deepEqual(reads, []);
  claim = "new";

  assert.equal((await send("owner")).status, "sent");
  const attachment = message().attachments?.[0];
  assert.ok(attachment?.cid && Buffer.isBuffer(attachment.content));
  assert.ok(attachment.content.length <= 200 * 1024);
  const photo = await decoder.default(attachment.content).metadata();
  assert.equal(photo.width, 600);
  assert.equal(photo.format, "jpeg");
  assert.equal(photo.exif, undefined);
  assert.equal(attachment.contentDisposition, "inline");
  assert.ok(String(message().html).includes(`src="cid:${attachment.cid}"`));
  assert.doesNotMatch(JSON.stringify({ html: message().html, text: message().text }), /educational-fixture|\/storage\/v1/);
  assert.ok(filterValues.some(([table, name, value]) => table === "property_images" && name === "is_cover" && value === true));
  assert.match(template.html, /&lt;Test Host&gt;|Fictional Stay &amp; Demo/);

  reads.length = 0;
  assert.equal((await send("public")).status, "sent");
  assert.deepEqual(reads, ["anon:property_images", "anon:storage:property-images"]);
  assert.equal(message().attachments?.length, 1);

  assert.equal((await send("admin")).status, "sent");
  assert.ok(filterValues.some(([table, name, value]) => table === "profiles" && name === "role" && value === "admin"));
  assert.equal(message().attachments?.length, 1);

  for (const fixture of [
    { path: null, blob: validCover, email: "test@example.test" },
    { path: coverPath, blob: null, email: "test@example.test" },
    { path: coverPath, blob: new Blob(["malformed image"]), email: "test@example.test" },
    { path: coverPath, blob: new Blob([new Uint8Array(5 * 1024 * 1024 + 1)]), email: "test@example.test" },
    { path: coverPath, blob: validCover, email: "other@example.test" },
    { path: `${ownerId}/other/fixture.png`, blob: validCover, email: "test@example.test" },
  ]) {
    registeredPath = fixture.path;
    coverBlob = fixture.blob;
    coverEmail = fixture.email;
    assert.equal((await send("owner")).status, "sent");
    assert.equal(message().attachments, undefined);
    assert.equal(message().html, template.html);
    assert.equal(message().text, template.text);
  }
});

test("application and Auth emails include brand and support links and retain token callbacks", () => {
  const support = buildSupportReplyUserEmail({
    recipientName: "Example", subject: "Help with a booking", categoryLabel: "General",
    replyPreview: "Thanks for your message", ticketUrl: "https://example.test/dashboard/support/fixture",
  });
  assert.match(support.html, /apple-icon\.png/);
  assert.doesNotMatch(support.html, /src="cid:/);
  assert.match(support.text, /Contact support: https?:\/\/[^\s]+\/contact/);
  for (const [name, tail] of [["confirmation", "signup"], ["recovery", "recovery&next=%2Freset-password"]]) {
    const html = readFileSync(new URL(`../supabase/templates/${name}.html`, import.meta.url), "utf8");
    const callback = `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=${tail}`;
    assert.equal(html.split(`href="${callback}"`).length, 3);
    assert.ok(html.includes(`>${callback}</a>`));
    assert.ok(html.includes('src="{{ .SiteURL }}/apple-icon.png"'));
    assert.ok(html.includes('href="{{ .SiteURL }}/contact"'));
    assert.doesNotMatch(html, /src="cid:/);
  }
});
