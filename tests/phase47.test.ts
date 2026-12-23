import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildMessageDraftKey,
  formatReplyExcerpt,
  MAX_REPLY_EXCERPT_LENGTH,
} from "../src/lib/inquiries/drafts";
import { filterInquiryInbox } from "../src/lib/inquiries/inbox-filters";
import {
  MAX_OWNER_TEMPLATES,
  validateOwnerTemplateInput,
} from "../src/lib/inquiries/templates";
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  sanitizeNotificationPreferences,
} from "../src/lib/notifications/preferences";
import {
  buildSavedSearchHref,
  MAX_SAVED_SEARCHES,
  sanitizeSavedSearchFilters,
  validateSavedSearchName,
} from "../src/lib/discovery/saved-searches";
import {
  isAllowedNearbyCategory,
  isAllowedTravelMode,
  isLocationIntelProviderEnabled,
  NEARBY_MAX_RESULTS_PER_CATEGORY,
  NEARBY_RADIUS_METERS,
} from "../src/lib/maps/location-intel";

describe("Phase 4.7A messaging helpers", () => {
  it("builds account-scoped draft keys and bounds reply excerpts", () => {
    assert.equal(buildMessageDraftKey("u1", "c1"), "hh.msg-draft.v1:u1:c1");
    assert.notEqual(buildMessageDraftKey("u1", "c1"), buildMessageDraftKey("u2", "c1"));
    const long = "Hello   ".repeat(40);
    const excerpt = formatReplyExcerpt(long);
    assert.ok(excerpt.length <= MAX_REPLY_EXCERPT_LENGTH);
    assert.ok(excerpt.endsWith("…"));
  });

  it("searches conversations by participant displayName case-insensitively", () => {
    const items = [
      {
        status: "open" as const,
        unreadCount: 1,
        property: {
          id: "p1",
          title: "Sunrise Residency",
          slug: "sunrise-residency",
          locality: "Vesu",
          propertyType: "hostel",
          isPubliclyVisible: true,
          coverImageId: null,
          coverImageUrl: null,
          coverImageAlt: null,
        },
        initialMessage: "Is AC room available?",
        roomOption: {
          id: "r1",
          label: "Twin Sharing",
          roomType: "twin_sharing",
          monthlyRentInr: 7000,
          availableBeds: 2,
          isAvailable: true,
        },
        counterparty: {
          id: "s1",
          displayName: "Aarav Patel",
          hostDisplayName: null,
          userType: "student",
          isVerified: true,
          isVerifiedOwner: false,
        },
      },
    ];
    const hit = filterInquiryInbox(items, {
      status: "all",
      search: "aarav",
      unreadOnly: false,
      propertyId: "all",
    });
    assert.equal(hit.length, 1);
    const miss = filterInquiryInbox(items, {
      status: "all",
      search: "someoneelse",
      unreadOnly: false,
      propertyId: "all",
    });
    assert.equal(miss.length, 0);
  });

  it("validates owner quick-reply templates strictly", () => {
    assert.equal(MAX_OWNER_TEMPLATES, 10);
    const ok = validateOwnerTemplateInput({
      title: "Visit timing",
      category: "visit",
      body: "You can visit between 10 AM and 6 PM IST.",
    });
    assert.equal(ok.valid, true);
    assert.equal(
      validateOwnerTemplateInput({ title: "x", category: "visit", body: "Valid body" }).valid,
      false
    );
    assert.equal(
      validateOwnerTemplateInput({ title: "Valid", category: "invalid", body: "Valid body" }).valid,
      false
    );
  });
});

describe("Phase 4.7B notification preferences & saved searches", () => {
  it("defaults notification preferences to all enabled and sanitizes invalid values", () => {
    assert.deepEqual(sanitizeNotificationPreferences(null), DEFAULT_NOTIFICATION_PREFERENCES);
    const partial = sanitizeNotificationPreferences({ priceDropAlerts: false, visitReminders: "bad" });
    assert.equal(partial.priceDropAlerts, false);
    assert.equal(partial.visitReminders, true);
    assert.equal(partial.lowAvailabilityAlerts, true);
  });

  it("validates saved-search filters strictly and strips arbitrary or private fields", () => {
    assert.equal(MAX_SAVED_SEARCHES, 20);
    const clean = sanitizeSavedSearchFilters({
      city: "surat",
      college: "svnit-surat",
      radiusKm: 3,
      maxRent: 10000,
      amenities: ["wifi", "bad value!", "ac"],
      latitude: 21.17,
      longitude: 72.83,
      redirect: "https://evil.example",
      token: "secret",
    });
    assert.deepEqual(clean, {
      city: "surat",
      college: "svnit-surat",
      radiusKm: 3,
      maxRent: 10000,
      amenities: ["wifi", "ac"],
    });
    assert.equal(buildSavedSearchHref(clean!), "/search?city=surat&college=svnit-surat&radiusKm=3&maxRent=10000&amenities=wifi%2Cac");
    assert.equal(validateSavedSearchName("").valid, false);
    assert.equal(validateSavedSearchName("a".repeat(61)).valid, false);
    assert.equal(validateSavedSearchName("Near SVNIT").valid, true);
  });
});

describe("Phase 4.7C location intelligence safeguards", () => {
  it("enforces bounded radius, category/mode allowlists, and fail-closed default", () => {
    assert.equal(NEARBY_RADIUS_METERS, 2000);
    assert.equal(NEARBY_MAX_RESULTS_PER_CATEGORY, 5);
    assert.equal(isAllowedNearbyCategory("hospital"), true);
    assert.equal(isAllowedNearbyCategory("arbitrary_url"), false);
    assert.equal(isAllowedTravelMode("walk"), true);
    assert.equal(isAllowedTravelMode("helicopter"), false);
    assert.equal(isLocationIntelProviderEnabled(), false);
  });
});
