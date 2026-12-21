import { test } from "node:test";
import assert from "node:assert/strict";
import { authFailureMessage, classify, publicFetch, timed } from "@/lib/runtime-diagnostics";
import { readSearchPage } from "@/lib/discovery/search-read";
import { parseDiscoverySearchParams } from "@/lib/discovery/search-params";
import { createClient } from "@supabase/supabase-js";
import { checkServices } from "../scripts/dev-check.mjs";

const endpoint = "http://127.0.0.1:55321";
test("readiness refuses nonlocal endpoints and recognizes empty catalogs", async () => {
  const mock = async (url: RequestInfo | URL) => Response.json(String(url).includes("auth/v1") ? { version: "test" } : []);
  await assert.rejects(checkServices("https://remote.invalid", "test", mock));
  await assert.rejects(checkServices(endpoint, "", mock));
  const results = await checkServices(endpoint, "test", mock);
  assert.ok(results.every(r => ["ready", "empty"].includes(r.outcome)));
  assert.equal(results.find(r => r.name === "Search RPC")?.outcome, "empty");
});

test("readiness distinguishes Auth outage and schema failure without leaking bodies", async () => {
  const results = await checkServices(endpoint, "test", async (url: RequestInfo | URL) => {
    if (String(url).includes("auth/v1")) throw Error("private");
    return Response.json({ code: "PGRST002", message: "private" }, { status: 503 });
  });
  assert.equal(results.find(r => r.name === "Auth")?.outcome, "unreachable");
  assert.equal(results.find(r => r.name === "Search RPC")?.outcome, "schema unavailable");
  assert.ok(!JSON.stringify(results).includes("private"));
});

test("auth and HTTP failures have distinct, safe outcomes", () => {
  assert.equal(classify({}, 503), "unavailable");
  assert.equal(classify({ code: "unexpected_failure" }, 500), "service-error");
  assert.equal(classify({}, 0), "transport");
  assert.equal(classify({ code: "PGRST002" }, 503), "schema");
  assert.equal(classify({ name: "AbortError" }), "cancelled");
  assert.equal(classify({ message: "request timed out" }), "timeout");
  assert.match(authFailureMessage(new TypeError("fetch failed"))!, /Unable to reach/);
  assert.match(authFailureMessage({ status: 500, code: "unexpected_failure" })!, /temporary error/i);
  assert.match(authFailureMessage({ status: 429 })!, /Too many/);
  assert.match(authFailureMessage({ code: "invalid_credentials" })!, /Incorrect email or password/);
  assert.match(authFailureMessage({ message: "password timeout" })!, /timed out/);
});

test("transport forwards one unchanged attempt, preserves cancellation and redacts errors", async t => {
  const request = { method: "POST", headers: { Authorization: "private" }, body: "private",
    signal: new AbortController().signal };
  const response = Response.json({ private: true });
  let calls = 0;
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    assert.equal(init, request);
    if (++calls === 1) throw new DOMException("private", "AbortError");
    return response;
  });
  const warnings = t.mock.method(console, "warn", () => {});
  await assert.rejects(publicFetch(endpoint + "/private", request), { name: "AbortError" });
  assert.equal(calls, 1);
  assert.equal(await publicFetch(endpoint, request), response);
  assert.equal(response.bodyUsed, false);
  await timed("login", Promise.resolve({ error: { message: "private", status: 503 } }));
  assert.ok(!JSON.stringify(warnings.mock.calls.map(c => c.arguments)).includes("private"));
  if (process.env.NODE_ENV === "development") assert.ok(warnings.mock.calls.length >= 2);
});

test("failed RPC stays distinct from a successful user retry with zero matches", async () => {
  let calls = 0;
  const db = createClient(endpoint, "test", { auth: { persistSession: false }, global: {
    fetch: async () => {
      if (++calls === 1) throw new TypeError("fetch failed");
      return Response.json([], { headers: { "Content-Range": "*/0" } });
    },
  } });
  const filters = parseDiscoverySearchParams({ minRent: "3000" });
  const read = () => readSearchPage(db, filters, { amenities: [] }, "id");
  assert.equal(await read(), null);
  assert.equal(calls, 1);
  assert.deepEqual(await read(), { rows: [], count: 0 });
});
