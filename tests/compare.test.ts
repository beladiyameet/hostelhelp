import assert from "node:assert/strict";
import test from "node:test";
import {
  buildCanonicalCompareUrl,
  buildComparePath,
  findHighestComparable,
  findLowestComparable,
  formatStraightLineDistance,
  hasValueDifferences,
  parseCompareParams,
  straightLineKm,
} from "@/lib/discovery/compare";
import { filterEligibleColleges } from "@/lib/maps/validation";

const ID1 = "11111111-1111-4111-8111-111111111111";
const ID2 = "22222222-2222-4222-8222-222222222222";
const ID3 = "33333333-3333-4333-8333-333333333333";
const ID4 = "44444444-4444-4444-8444-444444444444";

test("parseCompareParams supports 2 and 3 properties, rejects 4th, deduplicates and filters malformed IDs", () => {
  assert.deepEqual(parseCompareParams({ ids: `${ID1},${ID2}` }).ids, [ID1, ID2]);
  assert.deepEqual(
    parseCompareParams({ ids: `${ID1},${ID2},${ID3},${ID4}` }).ids,
    [ID1, ID2, ID3]
  );
  assert.deepEqual(
    parseCompareParams({ ids: `${ID1.toUpperCase()},${ID1},not-a-uuid,${ID2}` }).ids,
    [ID1, ID2]
  );
  assert.equal(parseCompareParams({ college: "SVNIT-Surat" }).college, "svnit-surat");
  assert.equal(parseCompareParams({ college: "../bad/slug" }).college, null);
  assert.equal(parseCompareParams({ diff: "1" }).diffOnly, true);
  assert.equal(parseCompareParams({ diff: "0" }).diffOnly, false);
});

test("findLowestComparable and findHighestComparable handle zero, null, ties, and single known values", () => {
  // Zero is distinct from null/unknown
  assert.equal(findLowestComparable([0, 5000]), 0);
  assert.equal(findLowestComparable([null, 5000]), null);
  assert.equal(findLowestComparable([null, null]), null);
  // Ties return null (no misleading single winner)
  assert.equal(findLowestComparable([6500, 6500]), null);
  assert.equal(findLowestComparable([6500, 6500, 8000]), 6500);
  // Available beds
  assert.equal(findHighestComparable([2, 5, 1]), 5);
  assert.equal(findHighestComparable([0, 3]), 3);
  assert.equal(findHighestComparable([3, 3]), null);
  assert.equal(findHighestComparable([null, 4]), null);
});

test("straightLineKm and formatStraightLineDistance compute accurate distances and reject invalid coords", () => {
  const svnit = { lat: 21.164583, lng: 72.785239 };
  const same = straightLineKm(svnit, svnit);
  assert.equal(same, 0);
  assert.equal(formatStraightLineDistance(same), "0 m");

  const nearby = { lat: 21.1700, lng: 72.785239 };
  const km = straightLineKm(svnit, nearby);
  assert.ok(km !== null && km > 0.5 && km < 0.7);
  assert.match(formatStraightLineDistance(km), /^\d+ m$/);

  const farther = { lat: 21.2000, lng: 72.8300 };
  const kmFar = straightLineKm(svnit, farther);
  assert.ok(kmFar !== null && kmFar > 5 && kmFar < 7);
  assert.match(formatStraightLineDistance(kmFar), /^\d+\.\d km$/);

  assert.equal(straightLineKm(null, svnit), null);
  assert.equal(straightLineKm(svnit, { lat: 999, lng: 72 }), null);
  assert.equal(formatStraightLineDistance(null), "Unavailable");
  assert.equal(formatStraightLineDistance(-1), "Unavailable");
});

test("hasValueDifferences distinguishes null from values and detects identical rows", () => {
  assert.equal(hasValueDifferences([6500, 6500]), false);
  assert.equal(hasValueDifferences([6500, 7000]), true);
  assert.equal(hasValueDifferences([0, null]), true);
  assert.equal(hasValueDifferences([null, null]), false);
  assert.equal(hasValueDifferences([true, false]), true);
});

test("canonical share URL includes only validated public IDs and optional college slug", () => {
  const url = buildCanonicalCompareUrl("http://localhost:3000/", [ID1, ID2, ID3, ID4], "svnit-surat");
  assert.equal(
    url,
    `http://localhost:3000/compare?ids=${encodeURIComponent(`${ID1},${ID2},${ID3}`)}&college=svnit-surat`
  );
  assert.equal(buildComparePath([ID1, "bad"], { college: "bad slug!", diffOnly: true }), `/compare?ids=${ID1}&diff=1`);
  // Non-http(s) or malformed origins safely fall back to a relative internal path
  assert.equal(buildCanonicalCompareUrl("javascript:alert(1)", [ID1, ID2]), `/compare?ids=${encodeURIComponent(`${ID1},${ID2}`)}`);
  assert.equal(buildCanonicalCompareUrl("//evil.invalid", [ID1, ID2]), `/compare?ids=${encodeURIComponent(`${ID1},${ID2}`)}`);
});

test("mixed eligible/ineligible properties and unverified colleges preserve location privacy", () => {
  const colleges = filterEligibleColleges([
    { id: "c-ok", name: "Verified College", slug: "verified-college", locality: "Piplod", city_id: "city1", latitude: 21.164583, longitude: 72.785239, is_active: true, location_verified: true },
    { id: "c-unv", name: "Unverified College", slug: "unverified-college", locality: "Vesu", city_id: "city1", latitude: 21.15, longitude: 72.78, is_active: true, location_verified: false },
    { id: "c-ina", name: "Inactive College", slug: "inactive-college", locality: "Adajan", city_id: "city1", latitude: 21.18, longitude: 72.80, is_active: false, location_verified: true },
  ]);
  assert.deepEqual(colleges.map((c) => c.slug), ["verified-college"]);
  const origin = { lat: colleges[0].lat, lng: colleges[0].lng };

  // Simulated public_property_listings rows:
  // - prop1: eligible (approved, verified, consent=true) -> coords present
  // - prop2: unverified or consent withdrawn -> public_property_listings exposes null coords
  // - prop3: missing coords -> null coords
  const publicRows = [
    { id: ID1, lat: 21.1681, lng: 72.785239 },
    { id: ID2, lat: null, lng: null },
    { id: ID3, lat: null, lng: null },
  ];
  const distances = publicRows.map((p) =>
    p.lat !== null && p.lng !== null ? straightLineKm(origin, { lat: p.lat, lng: p.lng }) : null
  );
  assert.ok(distances[0] !== null && distances[0] > 0.3 && distances[0] < 0.5);
  assert.equal(formatStraightLineDistance(distances[1]), "Unavailable");
  assert.equal(formatStraightLineDistance(distances[2]), "Unavailable");
  // Single comparable distance must NOT award a misleading "Nearest" badge
  assert.equal(findLowestComparable(distances), null);
});
