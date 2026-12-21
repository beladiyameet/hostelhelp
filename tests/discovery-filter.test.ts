import { test } from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { readMetadata } from "@/lib/discovery/metadata-pages";
import { readSearchPage } from "@/lib/discovery/search-read";
import {
  buildDiscoverySearchUrl,
  parseDiscoverySearchParams,
  validateDiscoveryRentRange,
} from "@/lib/discovery/search-params";

function mockClient(fetcher: typeof fetch) {
  return createClient("http://127.0.0.1:58321", "test-only", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: fetcher },
  });
}

test("a failed required lookup is different from an unknown amenity", async () => {
  const client = mockClient(async () => { throw Error("unexpected request"); });
  const filters = parseDiscoverySearchParams({ amenities: "wifi", page: "2" });
  assert.equal(await readSearchPage(client, filters, { amenities: [], hasError: true }, "id"), null);
  assert.deepEqual(await readSearchPage(client, filters, { amenities: [] }, "id"), { rows: [], count: 0 });
});

test("retry retains all filters, URL, and exact recovery predicates", async () => {
  const requests: string[] = [];
  const client = mockClient(async (url, init) => {
    const query = new URL(String(url)).searchParams;
    for (const key of ["offset", "limit", "order", "select"]) query.delete(key);
    requests.push(query.toString() + String(init?.body));
    if (requests.length === 1) return Response.json({ code: "test" }, { status: 400 });
    if (requests.length === 2) return Response.json({ code: "PGRST103" }, { status: 416 });
    return Response.json([{ id: "match" }], { headers: { "Content-Range": "0-0/1" } });
  });
  const filters = parseDiscoverySearchParams({
    city: "surat", college: "svnit", locality: "Adajan", propertyType: "hostel",
    roomType: "single", genderPolicy: "girls", amenities: "wifi", minRent: "4000",
    maxRent: "8000", page: "3", sort: "rent_desc",
  });
  const before = buildDiscoverySearchUrl(filters);
  const catalog = { amenities: [{ id: "fixture", slug: "wifi" }] };
  const run = () => readSearchPage(client, filters, catalog, "id");
  assert.equal(await run(), null);
  assert.deepEqual(await run(), { rows: [], count: 1 });
  assert.equal(requests.length, 3);
  assert.equal(new Set(requests).size, 1);
  assert.match(requests[0], /svnit/);
  assert.match(requests[0], /fixture/);
  assert.equal(buildDiscoverySearchUrl(filters), before);
});

test("optional catalog failure does not block a successful empty unfiltered search", async () => {
  const client = mockClient(async () => Response.json([], { headers: { "Content-Range": "*/0" } }));
  const result = await readSearchPage(client, parseDiscoverySearchParams({}), { amenities: [], hasError: true }, "id");
  assert.deepEqual(result, { rows: [], count: 0 });
});

test("a changed count on continuation discards the incomplete metadata", async () => {
  const result = await readMetadata(() => ({
    range: async (from) => ({ data: [from], count: from ? 3 : 2, error: null }),
  }));
  assert.ok(result.error);
  assert.equal(result.data, null);
});

test("rent errors distinguish negatives, fractions, malformed text and crossed bounds", () => {
  for (const [min, max, message] of [
    ["-1", "", "Minimum rent cannot be negative."],
    ["", "25.50", "Maximum rent must be a whole number of rupees."],
    ["2k", "", "Minimum rent must contain digits only."],
    ["", "abc", "Maximum rent must contain digits only."],
    ["8", "7", "Minimum rent cannot exceed maximum rent."],
  ]) {
    assert.deepEqual(validateDiscoveryRentRange(min, max), { ok: false, message });
  }
  const normalized = parseDiscoverySearchParams({ minRent: "8", maxRent: "7" });
  assert.deepEqual([normalized.minRent, normalized.maxRent], [7, 8]);
});
