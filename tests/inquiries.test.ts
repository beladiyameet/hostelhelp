import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  MAX_OCCUPANT_COUNT,
  MIN_OCCUPANT_COUNT,
} from "@/lib/inquiries/constants";
import { validateCreateInquiryInput } from "@/lib/inquiries/validation";

const VALID_PROPERTY_ID = "11111111-1111-4111-8111-111111111111";
const VALID_MESSAGE =
  "Hello, I am interested in booking a bed starting next month.";

describe("Inquiry Occupant Count Validation (1–12)", () => {
  it("enforces the approved 1–12 occupant count constants", () => {
    assert.equal(MIN_OCCUPANT_COUNT, 1);
    assert.equal(MAX_OCCUPANT_COUNT, 12);
  });

  it("accepts valid occupant count boundaries (1 and 12) and intermediate integers", () => {
    for (const count of [1, 2, 6, 12, "1", " 12 "]) {
      const result = validateCreateInquiryInput({
        propertyId: VALID_PROPERTY_ID,
        occupantCount: count,
        initialMessage: VALID_MESSAGE,
      });

      assert.equal(result.valid, true, `Expected ${String(count)} to be valid`);
      if (result.valid) {
        assert.equal(result.data.occupantCount, Number(String(count).trim()));
      }
    }

    // FormData and snake_case occupant_count inputs at boundaries
    const formData = new FormData();
    formData.set("property_id", VALID_PROPERTY_ID);
    formData.set("occupant_count", "12");
    formData.set("initial_message", VALID_MESSAGE);

    const formResult = validateCreateInquiryInput(formData);
    assert.equal(formResult.valid, true);
    if (formResult.valid) {
      assert.equal(formResult.data.occupantCount, 12);
    }
  });

  it("rejects out-of-range (0, negative, 13+), decimal, and malformed occupant counts", () => {
    for (const invalidCount of [
      0,
      -1,
      13,
      100,
      1.5,
      12.1,
      "0",
      "-2",
      "13",
      "3.5",
      "",
      "   ",
      "abc",
      "2beds",
      null,
      undefined,
      Number.NaN,
      Number.POSITIVE_INFINITY,
    ]) {
      const result = validateCreateInquiryInput({
        propertyId: VALID_PROPERTY_ID,
        occupantCount: invalidCount,
        initialMessage: VALID_MESSAGE,
      });

      assert.equal(
        result.valid,
        false,
        `Expected ${String(invalidCount)} to be rejected`
      );
      if (!result.valid) {
        assert.match(
          result.fieldErrors.occupantCount ?? "",
          /whole number between 1 and 12/i
        );
      }
    }
  });
});
