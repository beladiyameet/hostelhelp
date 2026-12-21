import { test } from "node:test";
import assert from "node:assert/strict";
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
