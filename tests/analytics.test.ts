import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  classifyAvailabilityState,
  computeAvailabilityPercent,
  computeInquiryConversionPercent,
  computeListingCompleteness,
  formatAvailabilityLabel,
  isValidVisitorToken,
  parseAnalyticsDays,
} from "../src/lib/analytics/validation";
import { getNotificationTypeLabel } from "../src/lib/notifications/constants";
import { resolveNotificationHref } from "../src/lib/notifications/validation";

describe("Phase 4.6 owner analytics helpers", () => {
  it("parses supported analytics day windows and defaults safely", () => {
    assert.equal(parseAnalyticsDays(7), 7);
    assert.equal(parseAnalyticsDays("30"), 30);
    assert.equal(parseAnalyticsDays("90"), 90);
    assert.equal(parseAnalyticsDays(14), 30);
    assert.equal(parseAnalyticsDays("invalid"), 30);
    assert.equal(parseAnalyticsDays(undefined), 30);
  });

  it("validates visitor tokens strictly without accepting short or unsafe strings", () => {
    assert.equal(isValidVisitorToken("abcd1234EFGH5678"), true);
    assert.equal(isValidVisitorToken("tok_9f8e7d6c-5b4a-3210-fedc"), true);
    assert.equal(isValidVisitorToken("too-short"), false);
    assert.equal(isValidVisitorToken("a".repeat(129)), false);
    assert.equal(isValidVisitorToken("bad token with spaces!"), false);
    assert.equal(isValidVisitorToken(null), false);
  });

  it("classifies and formats availability states across thresholds", () => {
    assert.equal(classifyAvailabilityState(0), "none");
    assert.equal(classifyAvailabilityState(-1), "none");
    assert.equal(classifyAvailabilityState(1), "low");
    assert.equal(classifyAvailabilityState(2), "low");
    assert.equal(classifyAvailabilityState(3), "available");
    assert.equal(classifyAvailabilityState(12), "available");

    assert.equal(formatAvailabilityLabel("none"), "No availability");
    assert.equal(formatAvailabilityLabel("low"), "Low availability");
    assert.equal(formatAvailabilityLabel("available"), "Available");
  });

  it("computes availability and conversion percentages safely including zero denominators", () => {
    assert.equal(computeAvailabilityPercent(0, 0), null);
    assert.equal(computeAvailabilityPercent(3, 10), 30);
    assert.equal(computeAvailabilityPercent(15, 10), 100);

    assert.equal(computeInquiryConversionPercent(0, 0), null);
    assert.equal(computeInquiryConversionPercent(2, 5), 40);
    assert.equal(computeInquiryConversionPercent(-1, 5), null);
    assert.equal(computeInquiryConversionPercent(8, 5), 100);
  });

  it("computes listing completeness score and missing items", () => {
    const complete = computeListingCompleteness({
      propertyId: "11111111-1111-1111-1111-111111111111",
      hasDescription: true,
      activeRooms: 2,
      photoCount: 4,
      amenityCount: 5,
      hasVerifiedPin: true,
      isVerified: true,
    });
    assert.equal(complete.score, 100);
    assert.deepEqual(complete.missingRequired, []);
    assert.deepEqual(complete.missingRecommended, []);

    const partial = computeListingCompleteness({
      propertyId: "11111111-1111-1111-1111-111111111111",
      hasDescription: true,
      activeRooms: 0,
      photoCount: 0,
      amenityCount: 2,
      hasVerifiedPin: false,
      isVerified: false,
    });
    assert.equal(partial.score, 20);
    assert.equal(partial.missingRequired.length, 2);
    assert.equal(partial.missingRecommended.length, 3);
  });

  it("routes low_availability notifications strictly to owners", () => {
    const propertyId = "b0f993e6-6819-454e-a9d6-297987b9f5e8";
    assert.equal(getNotificationTypeLabel("low_availability"), "Low Availability");
    assert.equal(
      resolveNotificationHref({
        viewerRole: "owner",
        type: "low_availability",
        entityType: "property",
        entityId: propertyId,
      }),
      `/owner/properties/${propertyId}`
    );
    assert.equal(
      resolveNotificationHref({
        viewerRole: "owner",
        type: "low_availability",
        entityType: null,
        entityId: null,
      }),
      "/owner/analytics"
    );
    assert.equal(
      resolveNotificationHref({
        viewerRole: "seeker",
        type: "low_availability",
        entityType: "property",
        entityId: propertyId,
      }),
      null
    );
  });
});
