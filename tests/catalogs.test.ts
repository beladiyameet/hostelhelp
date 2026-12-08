import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ADMIN_AMENITY_CATEGORIES } from "@/lib/admin/constants";
import {
  mapAdminDbError,
  validateAmenityMutationInput,
  validateCityMutationInput,
  validateCollegeMutationInput,
} from "@/lib/admin/validation";

const CITY_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const COLLEGE_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const AMENITY_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

describe("Admin Catalog Validators", () => {
  it("validates City creation, edit, and inactive toggle inputs", () => {
    const createRes = validateCityMutationInput({
      name: "  Surat  ",
      slug: " SURAT ",
      state: " Gujarat ",
      tagline: "  Diamond & Textile Hub  ",
      isLaunchCity: true,
      displayOrder: "2",
    });

    assert.equal(createRes.valid, true);
    if (createRes.valid) {
      assert.equal(createRes.data.id, null);
      assert.equal(createRes.data.name, "Surat");
      assert.equal(createRes.data.slug, "surat");
      assert.equal(createRes.data.state, "Gujarat");
      assert.equal(createRes.data.tagline, "Diamond & Textile Hub");
      assert.equal(createRes.data.isLaunchCity, true);
      assert.equal(createRes.data.isActive, true);
      assert.equal(createRes.data.displayOrder, 2);
    }

    const deactivateRes = validateCityMutationInput({
      id: CITY_ID,
      name: "Vadodara",
      slug: "vadodara",
      state: "Gujarat",
      tagline: "",
      isLaunchCity: false,
      isActive: false,
      displayOrder: 0,
    });
    assert.equal(deactivateRes.valid, true);
    if (deactivateRes.valid) {
      assert.equal(deactivateRes.data.id, CITY_ID);
      assert.equal(deactivateRes.data.tagline, null);
      assert.equal(deactivateRes.data.isActive, false);
    }
  });

  it("rejects invalid City IDs, slugs, names, and displayOrder values", () => {
    const res = validateCityMutationInput({
      id: "not-a-uuid",
      name: "A",
      slug: "Invalid Slug!",
      state: "G",
      displayOrder: -1,
    });

    assert.equal(res.valid, false);
    if (!res.valid) {
      assert.ok(res.fieldErrors.id);
      assert.ok(res.fieldErrors.name);
      assert.ok(res.fieldErrors.slug);
      assert.ok(res.fieldErrors.state);
      assert.ok(res.fieldErrors.displayOrder);
    }

    const decimalOrder = validateCityMutationInput({
      name: "Rajkot",
      slug: "rajkot",
      state: "Gujarat",
      displayOrder: 1.5,
    });
    assert.equal(decimalOrder.valid, false);
    if (!decimalOrder.valid) {
      assert.ok(decimalOrder.fieldErrors.displayOrder);
    }
  });

  it("validates College inputs with both paired coordinates and empty coordinates", () => {
    const withCoords = validateCollegeMutationInput({
      id: COLLEGE_ID,
      cityId: CITY_ID,
      name: "  SVNIT Surat ",
      shortName: " SVNIT ",
      slug: "svnit-surat",
      locality: " Athwa ",
      latitude: "21.1663",
      longitude: "72.7833",
      isActive: true,
    });

    assert.equal(withCoords.valid, true);
    if (withCoords.valid) {
      assert.equal(withCoords.data.id, COLLEGE_ID);
      assert.equal(withCoords.data.cityId, CITY_ID);
      assert.equal(withCoords.data.shortName, "SVNIT");
      assert.equal(withCoords.data.latitude, 21.1663);
      assert.equal(withCoords.data.longitude, 72.7833);
    }

    const withoutCoords = validateCollegeMutationInput({
      cityId: CITY_ID,
      name: "Veer Narmad South Gujarat University",
      shortName: "",
      slug: "vnsgu-surat",
      locality: "Udhna Magdalla Road",
      latitude: null,
      longitude: null,
      isActive: false,
    });

    assert.equal(withoutCoords.valid, true);
    if (withoutCoords.valid) {
      assert.equal(withoutCoords.data.shortName, null);
      assert.equal(withoutCoords.data.latitude, null);
      assert.equal(withoutCoords.data.longitude, null);
      assert.equal(withoutCoords.data.isActive, false);
    }
  });

  it("rejects unpaired or out-of-range College coordinates and invalid cityId", () => {
    const unpaired = validateCollegeMutationInput({
      cityId: "bad-city-id",
      name: "Test College",
      slug: "test-college",
      locality: "Vesu",
      latitude: "21.15",
      longitude: "",
    });

    assert.equal(unpaired.valid, false);
    if (!unpaired.valid) {
      assert.ok(unpaired.fieldErrors.cityId);
      assert.ok(unpaired.fieldErrors.latitude);
    }

    const outOfRange = validateCollegeMutationInput({
      cityId: CITY_ID,
      name: "Test College",
      slug: "test-college",
      locality: "Vesu",
      latitude: 95,
      longitude: -200,
    });

    assert.equal(outOfRange.valid, false);
    if (!outOfRange.valid) {
      assert.ok(outOfRange.fieldErrors.latitude);
      assert.ok(outOfRange.fieldErrors.longitude);
    }
  });

  it("validates Amenity categories, optional iconName, and rejects invalid inputs", () => {
    for (const category of ADMIN_AMENITY_CATEGORIES) {
      const valid = validateAmenityMutationInput({
        id: AMENITY_ID,
        name: "Wi-Fi",
        slug: "wifi",
        category,
        iconName: " wifi ",
        isActive: true,
      });
      assert.equal(valid.valid, true);
      if (valid.valid) {
        assert.equal(valid.data.category, category);
        assert.equal(valid.data.iconName, "wifi");
      }
    }

    const invalid = validateAmenityMutationInput({
      id: "bad",
      name: "X",
      slug: "Bad Slug",
      category: "invalid_category",
    });

    assert.equal(invalid.valid, false);
    if (!invalid.valid) {
      assert.ok(invalid.fieldErrors.id);
      assert.ok(invalid.fieldErrors.name);
      assert.ok(invalid.fieldErrors.slug);
      assert.ok(invalid.fieldErrors.category);
    }
  });

  it("maps catalog DB constraint and authorization error codes cleanly", () => {
    assert.equal(mapAdminDbError({ code: "23505" }).code, "CONFLICT");
    assert.equal(mapAdminDbError({ code: "23503" }).code, "INVALID_INPUT");
    assert.equal(mapAdminDbError({ code: "23514" }).code, "INVALID_INPUT");
    assert.equal(mapAdminDbError({ code: "P0002" }).code, "NOT_FOUND");
    assert.equal(mapAdminDbError({ code: "42501" }).code, "FORBIDDEN");
  });
});
