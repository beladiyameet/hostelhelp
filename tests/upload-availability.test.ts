import assert from "node:assert/strict";
import { mock, test } from "node:test";

const createClient = mock.fn(() => {
  throw new Error("Upload processing should not reach Supabase against this request");
});
const readFile = mock.fn(() => {
  throw new Error("Upload processing should not read this request body");
});
const touchStorage = mock.fn(() => {
  throw new Error("Upload processing should not write Storage");
});

mock.module(new URL("../src/lib/supabase/server.ts", import.meta.url).href, {
  namedExports: { createClient },
});
mock.module(new URL("../src/lib/supabase/admin.ts", import.meta.url).href, {
  namedExports: { createAdminClient: touchStorage },
});
mock.module(new URL("../src/lib/security/record.ts", import.meta.url).href, {
  namedExports: { record: () => {} },
});
mock.module(new URL("../src/lib/security/scan.ts", import.meta.url).href, {
  namedExports: {
    inspectUpload: readFile,
    inspectPdfStructure: readFile,
    scanFile: readFile,
  },
});

const { POST } = await import("@/app/api/secure-upload/route");
const { secureUploadsEnabled } = await import("@/lib/security/upload-availability");

test("absent, false and malformed values fail closed before touching the request, database or Storage", async (t) => {
  const flag = "HOSTELHELP_SECURE_UPLOADS_ENABLED";
  const saved = process.env[flag];
  t.after(() => {
    if (saved === undefined) delete process.env[flag];
    else process.env[flag] = saved;
  });
  const request = new Proxy({} as Request, {
    get(_target, key) {
      throw new Error("Disabled endpoint accessed " + String(key));
    },
  });

  for (const value of [undefined, "false", "", "TRUE", " true ", "1"]) {
    if (value === undefined) delete process.env[flag];
    else process.env[flag] = value;
    assert.equal(secureUploadsEnabled(), false);
    const response = await POST(request);
    assert.equal(response.status, 503);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    assert.match((await response.json()).message, /temporarily unavailable/i);
  }
  assert.equal(createClient.mock.callCount(), 0);
  assert.equal(touchStorage.mock.callCount(), 0);
  assert.equal(readFile.mock.callCount(), 0);
});

test("explicit true restores request validation with the existing cross-origin and body checks", async (t) => {
  const flag = "HOSTELHELP_SECURE_UPLOADS_ENABLED";
  const saved = process.env[flag];
  process.env[flag] = "true";
  t.after(() => {
    if (saved === undefined) delete process.env[flag];
    else process.env[flag] = saved;
  });

  assert.equal(secureUploadsEnabled(), true);
  const address = "https://demo.example/api/secure-upload?property=61111111-1111-4111-8111-111111111111&type=evidence&name=fixture.pdf";
  const crossOrigin = await POST(new Request(address, { method: "POST", headers: { Origin: "https://other.example" } }));
  assert.equal(crossOrigin.status, 403);
  const noFile = await POST(new Request(address, { method: "POST", headers: { Origin: "https://demo.example" } }));
  assert.equal(noFile.status, 400);
  assert.equal((await noFile.json()).message, "Choose a file.");
  assert.equal(touchStorage.mock.callCount(), 0);
});
