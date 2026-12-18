import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildDiscoverySearchUrl,
  countActiveDiscoveryFilters,
  getTotalSearchPages,
  isOutOfRangeSearchPageError,
  isSearchPageOutOfRange,
  parseDiscoverySearchParams,
  validateDiscoveryRentRange,
} from "@/lib/discovery/search-params";
import { buildDashboardQuickSearchUrl } from "@/lib/seeker/dashboard";
import { buildPersonalizedSeekerSearchUrl } from "@/lib/seeker/dashboard";
import {
  getRoomOccupantCompatibilityMessage,
  getSafePropertySearchReturn,
  getStoredDepositLabel,
} from "@/lib/discovery/property-detail-helpers";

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
    assert.deepEqual(validateDiscoveryRentRange("5250", "8499"), {
      ok: true,
      minRent: 5250,
      maxRent: 8499,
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

describe("search result pagination recovery", () => {
  it("recognizes out-of-range pages while preserving the original search", () => {
    const filters = parseDiscoverySearchParams({
      city: "surat",
      college: "svnit",
      locality: "Piplod",
      minRent: "5250",
      maxRent: "8499",
      propertyType: "pg",
      genderPolicy: "boys",
      roomType: "twin_sharing",
      amenities: "wifi,cctv",
      sort: "rent_asc",
      page: "99",
    });
    const totalPages = getTotalSearchPages(2, 12);

    assert.equal(isSearchPageOutOfRange(filters.page, totalPages, 2), true);
    assert.equal(
      buildDiscoverySearchUrl({ ...filters, page: 1 }),
      "/search?city=surat&college=svnit&locality=Piplod&minRent=5250&maxRent=8499&propertyType=pg&genderPolicy=boys&roomType=twin_sharing&amenities=wifi%2Ccctv&sort=rent_asc"
    );
    assert.equal(isSearchPageOutOfRange(99, 0, 0), false);
  });

  it("handles only the PostgREST range error as recoverable", () => {
    assert.equal(isOutOfRangeSearchPageError({ code: "PGRST103" }), true);
    assert.equal(isOutOfRangeSearchPageError({ code: "57014" }), false);
    assert.equal(isOutOfRangeSearchPageError(null), false);
  });
});

describe("applied search filter count", () => {
  it("counts a rent range as one chip and excludes sort and page", () => {
    const filters = parseDiscoverySearchParams({
      city: "surat",
      minRent: "5000",
      maxRent: "8500",
      propertyType: "pg",
      sort: "rent_asc",
      page: "3",
    });

    assert.equal(countActiveDiscoveryFilters(filters), 3);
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

describe("Property detail safe return and room pricing presentation", () => {
  it("allows only validated internal search return URLs", () => {
    assert.equal(
      getSafePropertySearchReturn("/search?city=surat&sort=rent_asc&page=2"),
      "/search?city=surat&sort=rent_asc&page=2"
    );
    assert.equal(getSafePropertySearchReturn("https://example.com/search"), null);
    assert.equal(getSafePropertySearchReturn("//example.com/search"), null);
    assert.equal(getSafePropertySearchReturn("/properties/123"), null);
  });

  describe("Seeker dashboard quick search", () => {
    it("trims and encodes supported locality search values", () => {
      assert.equal(
        buildDashboardQuickSearchUrl("  SVNIT Surat  "),
        "/search?locality=SVNIT+Surat"
      );
      assert.equal(buildDashboardQuickSearchUrl("   "), "/search");
    });
  });

  describe("Seeker personalized discovery destination", () => {
    it("uses only a valid city-college relationship", () => {
      const cities = [
        { id: "city-a", name: "Surat", slug: "surat", state: "Gujarat", tagline: null, isLaunchCity: true },
      ];
      const colleges = [
        { id: "college-a", cityId: "city-a", name: "SVNIT", shortName: "SVNIT", slug: "svnit", locality: "Ichchhanath" },
      ];
      assert.equal(
        buildPersonalizedSeekerSearchUrl({
          cityId: "city-a",
          collegeId: "college-a",
          cities,
          colleges,
        }),
        "/search?city=surat&college=svnit"
      );
      assert.equal(
        buildPersonalizedSeekerSearchUrl({
          cityId: "city-a",
          collegeId: "other",
          cities,
          colleges,
        }),
        "/search?city=surat"
      );
    });
  });

  it("matches occupant count against both bed and sharing capacity", () => {
    const room = { label: "Twin Room", availableBeds: 3, sharingCapacity: 2 };
    assert.equal(getRoomOccupantCompatibilityMessage(room, 2), null);
    assert.match(
      getRoomOccupantCompatibilityMessage(room, 3) ?? "",
      /up to 2/
    );
    assert.match(
      getRoomOccupantCompatibilityMessage(room, 13) ?? "",
      /1 and 12/
    );
  });

  it("does not label a stored zero deposit as no deposit", () => {
    assert.equal(getStoredDepositLabel(0), "₹0 stored deposit");
    assert.equal(getStoredDepositLabel(5000), "Listed security deposit");
  });
});
