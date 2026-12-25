import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { removeEvidenceObjects } from "@/lib/owner/evidence-removal";

const createClient = mock.fn<() => unknown>(() => {
  throw new Error("Upload processing should not reach Supabase against this request");
});
const readFile = mock.fn(() => {
  throw new Error("Upload processing should not read this request body");
});
const saveFile = mock.fn<(...args: unknown[]) => Promise<{ error: null }>>(async () => ({ error: null }));
const useStorage = mock.fn<(bucket: string) => { upload: typeof saveFile }>(() => ({ upload: saveFile }));
const touchStorage = mock.fn(() => ({ storage: { from: useStorage } }));
const scanner = mock.fn<(bytes: Buffer) => Promise<string>>(async () => "unavailable");
const pdfCheck = mock.fn<(bytes: Buffer) => Promise<string>>(async () => "unavailable");
const validate = mock.fn<(...args: unknown[]) => Promise<{ mime: string; extension: string; bytes: Buffer }>>(async () => ({
  mime: "image/png",
  extension: "png",
  bytes: Buffer.from("normalized"),
}));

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
    inspectUpload: validate,
    inspectPdfStructure: pdfCheck,
    scanFile: scanner,
  },
});

const { POST } = await import("@/app/api/secure-upload/route");
const { secureUploadMode } = await import("@/lib/security/upload-availability");

test("absent, false and malformed values fail closed before touching the request, database or Storage", async (t) => {
  const flag = "HOSTELHELP_SECURE_UPLOADS_ENABLED";
  const saved = process.env[flag];
  t.after(() => {
    if (saved === undefined) delete process.env[flag];
    else process.env[flag] = saved;
  });
  t.mock.method(globalThis, "fetch", readFile);
  const request = new Proxy({} as Request, {
    get(_target, key) {
      throw new Error("Disabled endpoint accessed " + String(key));
    },
  });

  const savedMode = process.env.HOSTELHELP_UPLOAD_MODE;
  t.after(() => {
    if (savedMode === undefined) delete process.env.HOSTELHELP_UPLOAD_MODE;
    else process.env.HOSTELHELP_UPLOAD_MODE = savedMode;
  });
  process.env.HOSTELHELP_UPLOAD_MODE = "educational";
  for (const value of [undefined, "false", "", "TRUE", " true ", "1"]) {
    if (value === undefined) delete process.env[flag];
    else process.env[flag] = value;
    assert.equal(secureUploadMode(), "disabled");
    const response = await POST(request);
    assert.equal(response.status, 503);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    assert.match((await response.json()).message, /temporarily unavailable/i);
  }
  process.env[flag] = "true";
  for (const mode of ["EDUCATIONAL", "", " strict ", "unknown"]) {
    process.env.HOSTELHELP_UPLOAD_MODE = mode;
    assert.equal(secureUploadMode(), "disabled");
    assert.equal((await POST(request)).status, 503);
  }
  assert.equal(createClient.mock.callCount(), 0);
  assert.equal(touchStorage.mock.callCount(), 0);
  assert.equal(validate.mock.callCount(), 0);
  assert.equal(readFile.mock.callCount(), 0);
});

test("explicit true restores request validation with the existing cross-origin and body checks", async (t) => {
  const flag = "HOSTELHELP_SECURE_UPLOADS_ENABLED";
  const saved = process.env[flag];
  const savedMode = process.env.HOSTELHELP_UPLOAD_MODE;
  delete process.env.HOSTELHELP_UPLOAD_MODE;
  process.env[flag] = "true";
  t.after(() => {
    if (saved === undefined) delete process.env[flag];
    else process.env[flag] = saved;
    if (savedMode === undefined) delete process.env.HOSTELHELP_UPLOAD_MODE;
    else process.env.HOSTELHELP_UPLOAD_MODE = savedMode;
  });

  assert.equal(secureUploadMode(), "strict");
  const address = "https://demo.example/api/secure-upload?property=61111111-1111-4111-8111-111111111111&type=evidence&name=fixture.pdf";
  const crossOrigin = await POST(new Request(address, { method: "POST", headers: { Origin: "https://other.example" } }));
  assert.equal(crossOrigin.status, 403);
  const noFile = await POST(new Request(address, { method: "POST", headers: { Origin: "https://demo.example" } }));
  assert.equal(noFile.status, 400);
  assert.equal((await noFile.json()).message, "Choose a file.");
  assert.equal(touchStorage.mock.callCount(), 0);
});

test("educational evidence stores only normalized images and requires active ownership and capacity", async (t) => {
  const flag = "HOSTELHELP_SECURE_UPLOADS_ENABLED";
  const mode = "HOSTELHELP_UPLOAD_MODE";
  const oldFlag = process.env[flag];
  const oldMode = process.env[mode];
  process.env[flag] = "true";
  process.env[mode] = "educational";
  t.after(() => {
    if (oldFlag === undefined) delete process.env[flag];
    else process.env[flag] = oldFlag;
    if (oldMode === undefined) delete process.env[mode];
    else process.env[mode] = oldMode;
  });
  let user: { id: string } | null = null;
  let reservation: { data: boolean; error: { code: string } | null } = { data: false, error: null };
  let active = true;
  let ownedListing = true;
  const rpc = mock.fn(async (name: string) => name === "hh_session_active"
    ? { data: active, error: null }
    : reservation);
  const query = {
    select: () => query, eq: () => query, is: () => query, neq: () => query,
    maybeSingle: async () => ({ data: ownedListing ? { id: "fixture" } : null }),
  };
  createClient.mock.mockImplementation(() => ({
    auth: { getUser: async () => ({ data: { user } }) },
    rpc,
    from: () => query,
  }));
  const address = "https://demo.example/api/secure-upload?property=61111111-1111-4111-8111-111111111111&type=evidence";
  const request = (name: string, type: string, body: BodyInit = "synthetic", length?: number) =>
    new Request(address + "&name=" + name, {
      method: "POST",
      body,
      headers: {
        Origin: "https://demo.example",
        "Content-Type": type,
        ...(length ? { "Content-Length": String(length) } : {}),
      },
    });

  assert.equal((await POST(request("proof.pdf", "application/pdf"))).status, 415);
  assert.equal((await POST(request("proof.png", "image/png", "test", 4 * 1024 * 1024 + 1))).status, 413);
  assert.equal((await POST(request("proof.png", "image/png"))).status, 401);
  user = { id: "owner-fixture" };
  reservation = { data: false, error: { code: "42501" } };
  assert.equal((await POST(request("proof.png", "image/png"))).status, 403);
  reservation = { data: false, error: null };
  assert.equal((await POST(request("proof.png", "image/png"))).status, 429);
  reservation = { data: true, error: null };
  assert.equal((await POST(request("proof.png", "image/png", new Uint8Array(4 * 1024 * 1024 + 1)))).status, 413);
  ownedListing = false;
  assert.equal((await POST(request("proof.png", "image/png"))).status, 403);
  ownedListing = true;
  active = false;
  assert.equal((await POST(request("proof.png", "image/png"))).status, 403);
  active = true;
  assert.equal(saveFile.mock.callCount(), 0);
  const accepted = await POST(request("page-1.png", "image/png"));
  assert.equal(accepted.status, 200);
  assert.match((await accepted.json()).path, /^owner-fixture\/61111111-1111-4111-8111-111111111111\/educational-/);
  assert.equal(scanner.mock.callCount(), 0);
  assert.equal(pdfCheck.mock.callCount(), 0);
  assert.equal(useStorage.mock.calls[0].arguments[0], "verification-evidence");
  assert.deepEqual(saveFile.mock.calls[0].arguments[1], Buffer.from("normalized"));

  process.env[mode] = "strict";
  assert.equal((await POST(request("proof.png", "image/png"))).status, 503);
  assert.equal(scanner.mock.callCount(), 1);
  assert.equal(saveFile.mock.callCount(), 1);
});

const uploadedPages = ["owner/property/page-one.jpg", "owner/property/page-two.jpg"];

test("discard confirms every deleted evidence object by its full path", async () => {
  const remove = mock.fn(async (paths: string[]) => ({
    data: paths.map((name) => ({ name })).reverse(),
    error: null,
  }));
  assert.deepEqual(await removeEvidenceObjects(uploadedPages, remove), []);
  assert.deepEqual(remove.mock.calls[0].arguments, [uploadedPages]);
  assert.deepEqual(await removeEvidenceObjects([], remove), []);
  assert.equal(remove.mock.callCount(), 1);
});

test("partial discard retains only unconfirmed paths and retries just those paths", async () => {
  const remove = mock.fn(async (paths: string[]) => ({
    data: [
      { name: paths[0] },
      { name: "other/property/page-two.jpg" },
      { name: "page-two.jpg" },
    ],
    error: null,
  }));
  const pending = await removeEvidenceObjects(uploadedPages, remove);
  assert.deepEqual(pending, [uploadedPages[1]]);
  assert.deepEqual(await removeEvidenceObjects(pending, remove), []);
  assert.deepEqual(remove.mock.calls[1].arguments, [[uploadedPages[1]]]);
});

test("failed or unconfirmed discard retains every requested path", async () => {
  const error = { data: null, error: new Error("Storage request denied") };
  for (const response of [error, { data: [], error: null }]) {
    assert.deepEqual(await removeEvidenceObjects(uploadedPages, async () => response), uploadedPages);
  }
  const offline = async () => { throw new Error("Network unavailable"); };
  assert.deepEqual(await removeEvidenceObjects(uploadedPages, offline), uploadedPages);
});
