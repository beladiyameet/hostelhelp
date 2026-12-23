import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeAdjustedAvailableBeds,
  evaluateBedInventoryChange,
  MAX_ROOM_TOTAL_BEDS,
} from "../src/lib/owner/inventory";

describe("Phase 4.6.1 flexible bed inventory rules", () => {
  it("handles capacity increase examples accurately", () => {
    // 2/2 -> add 3 available -> 5/5
    const avail5 = computeAdjustedAvailableBeds(
      { totalBeds: 2, availableBeds: 2, isAvailable: true },
      5,
      true
    );
    assert.equal(avail5, 5);
    const incAvail = evaluateBedInventoryChange(
      { totalBeds: 2, availableBeds: 2, isAvailable: true },
      { newTotalBeds: 5, newAvailableBeds: avail5, newIsAvailable: true }
    );
    assert.equal(incAvail.valid, true);
    if (incAvail.valid) {
      assert.equal(incAvail.newTotalBeds, 5);
      assert.equal(incAvail.newAvailableBeds, 5);
      assert.equal(incAvail.newUnavailableBeds, 0);
    }

    // 2/2 -> add 3 unavailable -> 2/5
    const avail2 = computeAdjustedAvailableBeds(
      { totalBeds: 2, availableBeds: 2, isAvailable: true },
      5,
      false
    );
    assert.equal(avail2, 2);
    const incUnavail = evaluateBedInventoryChange(
      { totalBeds: 2, availableBeds: 2, isAvailable: true },
      { newTotalBeds: 5, newAvailableBeds: avail2, newIsAvailable: true }
    );
    assert.equal(incUnavail.valid, true);
    if (incUnavail.valid) {
      assert.equal(incUnavail.newTotalBeds, 5);
      assert.equal(incUnavail.newAvailableBeds, 2);
      assert.equal(incUnavail.newUnavailableBeds, 3);
    }

    // 3/10 -> add 2 available -> 5/12 (existing 7 unavailable stay unavailable)
    const avail5of12 = computeAdjustedAvailableBeds(
      { totalBeds: 10, availableBeds: 3, isAvailable: true },
      12,
      true
    );
    assert.equal(avail5of12, 5);
    const incPartial = evaluateBedInventoryChange(
      { totalBeds: 10, availableBeds: 3, isAvailable: true },
      { newTotalBeds: 12, newAvailableBeds: avail5of12, newIsAvailable: true }
    );
    assert.equal(incPartial.valid, true);
    if (incPartial.valid) {
      assert.equal(incPartial.newUnavailableBeds, 7);
    }
  });

  it("permits safe capacity reduction and blocks unsafe removal of unavailable beds", () => {
    // 5/10 -> remove 2 available -> 3/8
    const suggested = computeAdjustedAvailableBeds(
      { totalBeds: 10, availableBeds: 5, isAvailable: true },
      8,
      true
    );
    assert.equal(suggested, 3);
    const safeRed = evaluateBedInventoryChange(
      { totalBeds: 10, availableBeds: 5, isAvailable: true },
      { newTotalBeds: 8, newAvailableBeds: 3, newIsAvailable: true }
    );
    assert.equal(safeRed.valid, true);
    if (safeRed.valid) {
      assert.equal(safeRed.newUnavailableBeds, 5);
    }

    // 2/10 -> reduce by 3 (exceeds 2 available beds) -> REJECT
    const unsafeRed = evaluateBedInventoryChange(
      { totalBeds: 10, availableBeds: 2, isAvailable: true },
      { newTotalBeds: 7, newAvailableBeds: 0, newIsAvailable: false }
    );
    assert.equal(unsafeRed.valid, false);
  });

  it("rejects out-of-range, fractional, negative, and inconsistent inventory inputs", () => {
    const base = { totalBeds: 4, availableBeds: 2, isAvailable: true };

    assert.equal(
      evaluateBedInventoryChange(base, {
        newTotalBeds: 0,
        newAvailableBeds: 0,
        newIsAvailable: false,
      }).valid,
      false
    );
    assert.equal(
      evaluateBedInventoryChange(base, {
        newTotalBeds: MAX_ROOM_TOTAL_BEDS + 1,
        newAvailableBeds: 2,
        newIsAvailable: true,
      }).valid,
      false
    );
    assert.equal(
      evaluateBedInventoryChange(base, {
        newTotalBeds: 4.5,
        newAvailableBeds: 2,
        newIsAvailable: true,
      }).valid,
      false
    );
    assert.equal(
      evaluateBedInventoryChange(base, {
        newTotalBeds: 5,
        newAvailableBeds: -1,
        newIsAvailable: false,
      }).valid,
      false
    );
    assert.equal(
      evaluateBedInventoryChange(base, {
        newTotalBeds: 5,
        newAvailableBeds: 6,
        newIsAvailable: true,
      }).valid,
      false
    );
    assert.equal(
      evaluateBedInventoryChange(base, {
        newTotalBeds: 5,
        newAvailableBeds: 0,
        newIsAvailable: true,
      }).valid,
      false
    );
  });
});
