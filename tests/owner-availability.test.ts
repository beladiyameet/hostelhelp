import assert from "node:assert/strict";
import { test } from "node:test";
import { matchesOwnerAvailability } from "@/lib/owner/validation";

const listing = {
  inventoryKnown: true, status: "approved", is_available: true,
  archived_at: null, publicAvailableBeds: 0,
} as const;

test("full means enabled and approved with no eligible beds", () => {
  assert.equal(matchesOwnerAvailability(listing, "full"), true);
  for (const state of [
    { ...listing, status: "draft" } as const,
    { ...listing, status: "suspended" } as const,
    { ...listing, is_available: false },
    { ...listing, archived_at: "2026-01-01" },
    { ...listing, inventoryKnown: false },
  ]) assert.equal(matchesOwnerAvailability(state, "full"), false);
});

test("low is one or two public beds and unknown inventory stays unfiltered", () => {
  assert.equal(matchesOwnerAvailability({ ...listing, publicAvailableBeds: 1 }, "low"), true);
  assert.equal(matchesOwnerAvailability({ ...listing, publicAvailableBeds: 2 }, "low"), true);
  assert.equal(matchesOwnerAvailability({ ...listing, publicAvailableBeds: 3 }, "low"), false);
  assert.equal(matchesOwnerAvailability({ ...listing, inventoryKnown: false }, "all"), true);
});
