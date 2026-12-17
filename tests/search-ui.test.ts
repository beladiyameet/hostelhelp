import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  countDiscoverySearchDraftFilters,
  createDiscoverySearchDraft,
  createEmptyDiscoverySearchDraft,
  getActiveSearchBudgetPreset,
} from "@/lib/discovery/search-ui";
import { parseDiscoverySearchParams } from "@/lib/discovery/search-params";

describe("search budget presets", () => {
  it("recognizes preset maximums and ignores manually edited ranges", () => {
    assert.equal(getActiveSearchBudgetPreset("", "8000"), 8_000);
    assert.equal(getActiveSearchBudgetPreset(" ", " 15000 "), 15_000);
    assert.equal(getActiveSearchBudgetPreset("4000", "8000"), null);
    assert.equal(getActiveSearchBudgetPreset("", "9000"), null);
    assert.equal(getActiveSearchBudgetPreset("", "8000.5"), null);
  });
});

describe("search filter drafts", () => {
  it("creates an isolated draft from applied filters and resets from the applied source", () => {
    const appliedFilters = parseDiscoverySearchParams({
      city: "surat",
      minRent: "5000",
      maxRent: "8500",
      propertyType: "pg",
      amenities: "wifi",
    });
    const draft = createDiscoverySearchDraft(appliedFilters);
    draft.maxRent = "8000";
    draft.amenities.push("cctv");

    const dismissedDraft = createDiscoverySearchDraft(appliedFilters);
    assert.equal(dismissedDraft.maxRent, "8500");
    assert.deepEqual(dismissedDraft.amenities, ["wifi"]);
    assert.equal(appliedFilters.maxRent, 8500);
    assert.deepEqual(appliedFilters.amenities, ["wifi"]);
    assert.equal(countDiscoverySearchDraftFilters(dismissedDraft), 4);
  });

  it("clears every draft field without changing the applied filter count", () => {
    const appliedFilters = parseDiscoverySearchParams({
      city: "surat",
      minRent: "5000",
      maxRent: "8500",
      propertyType: "pg",
    });
    const emptyDraft = createEmptyDiscoverySearchDraft();

    assert.equal(countDiscoverySearchDraftFilters(emptyDraft), 0);
    assert.equal(appliedFilters.city, "surat");
    assert.equal(appliedFilters.minRent, 5000);
  });
});
