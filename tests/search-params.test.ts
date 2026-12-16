import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildDiscoverySearchUrl,
  parseDiscoverySearchParams,
  validateDiscoveryRentRange,
} from "@/lib/discovery/search-params";

describe("Discovery Search Rent Range Validation & Parsing", () => {
  it("accepts valid rent bounds and empty optional inputs", () => {
    assert.deepEqual(validateDiscoveryRentRange("", ""), {
      ok: true,
      minRent: null,
      maxRent: null,
    });
    assert.deepEqual(validateDiscoveryRentRange("0", "500000"), {
      ok: true,
      minRent: 0,
      maxRent: 500000,
    });
    assert.deepEqual(validateDiscoveryRentRange(" 4500 ", "9000"), {
      ok: true,
      minRent: 4500,
      maxRent: 9000,
    });
    assert.deepEqual(validateDiscoveryRentRange("6000", "6000"), {
      ok: true,
      minRent: 6000,
      maxRent: 6000,
    });
  });

  it("rejects negative values, inverted ranges (minRent > maxRent), and excess bounds", () => {
    const negativeMin = validateDiscoveryRentRange("-500", "10000");
    assert.equal(negativeMin.ok, false);

    const negativeMax = validateDiscoveryRentRange("2000", "-1");
    assert.equal(negativeMax.ok, false);

    const inverted = validateDiscoveryRentRange("15000", "6000");
    assert.equal(inverted.ok, false);
    if (!inverted.ok) {
      assert.equal(
        inverted.message,
        "Minimum rent cannot exceed maximum rent."
      );
    }

    const tooHigh = validateDiscoveryRentRange("2000", "600000");
    assert.equal(tooHigh.ok, false);
  });

  it("ignores negative URL rent params and serializes clean search URLs", () => {
    const parsedInvalid = parseDiscoverySearchParams({
      minRent: "-100",
      maxRent: "8000",
    });
    assert.equal(parsedInvalid.minRent, null);
    assert.equal(parsedInvalid.maxRent, 8000);

    const parsedSwapped = parseDiscoverySearchParams({
      minRent: "12000",
      maxRent: "5000",
    });
    assert.equal(parsedSwapped.minRent, 5000);
    assert.equal(parsedSwapped.maxRent, 12000);

    assert.equal(
      buildDiscoverySearchUrl({
        city: "surat",
        minRent: 4000,
        maxRent: 9500,
      }),
      "/search?city=surat&minRent=4000&maxRent=9500"
    );
  });
});

describe("Homepage discovery search URL contract", () => {
  it("omits default selections and keeps both selected filters on the results route", () => {
    assert.equal(
      buildDiscoverySearchUrl(parseDiscoverySearchParams({ city: undefined, propertyType: undefined })),
      "/search",
    );
    assert.equal(
      buildDiscoverySearchUrl(parseDiscoverySearchParams({ city: "surat", propertyType: "hostel" })),
      "/search?city=surat&propertyType=hostel",
    );
  });
});
