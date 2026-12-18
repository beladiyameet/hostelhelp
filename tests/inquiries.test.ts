import { applyUnreadSnapshot, buildInquiryInboxHref, filterInquiryInbox, getInquiryInboxEmptyState, readInquiryInboxFilters } from "@/lib/inquiries/inbox-filters";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CONVERSATION_MESSAGE_RATE_LIMIT_MAX,
  CONVERSATION_MESSAGE_RATE_LIMIT_WINDOW_SECONDS,
  INQUIRY_CREATE_RATE_LIMIT_MAX,
  INQUIRY_CREATE_RATE_LIMIT_WINDOW_MINUTES,
  MAX_OCCUPANT_COUNT,
  MIN_OCCUPANT_COUNT,
} from "@/lib/inquiries/constants";
import {
  mapInquiryDbError,
  getSafeInquiryInboxReturn,
  resolveEffectiveRoomOptionId,
  validateCreateInquiryInput,
} from "@/lib/inquiries/validation";
import { getContextualConversationAction } from "@/lib/seeker/dashboard";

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

describe("Inquiry & Conversation Message Rate-Limit Error Mapping", () => {
  it("exposes approved rate-limit constants and maps message/inquiry P0429 errors cleanly", () => {
    assert.equal(INQUIRY_CREATE_RATE_LIMIT_MAX, 10);
    assert.equal(INQUIRY_CREATE_RATE_LIMIT_WINDOW_MINUTES, 60);
    assert.equal(CONVERSATION_MESSAGE_RATE_LIMIT_MAX, 20);
    assert.equal(CONVERSATION_MESSAGE_RATE_LIMIT_WINDOW_SECONDS, 60);

    const msgLimited = mapInquiryDbError({
      code: "P0429",
      message:
        "You have reached the limit of 20 messages per minute. Please try again in about 42 seconds.",
    });
    assert.equal(msgLimited.code, "RATE_LIMITED");
    assert.equal(
      msgLimited.message,
      "You have reached the limit of 20 messages per minute. Please try again in about 42 seconds."
    );

    const inquiryLimited = mapInquiryDbError({
      code: "P0429",
      message:
        "You have reached the limit of 10 new property inquiries per hour. Please try again in about 15 minutes.",
    });
    assert.equal(inquiryLimited.code, "RATE_LIMITED");
    assert.equal(
      inquiryLimited.message,
      "You have reached the limit of 10 new property inquiries per hour. Please try again in about 15 minutes."
    );

    const sanitizedFallback = mapInquiryDbError({
      code: "P0429",
      message: "internal detail should not appear",
    });
    assert.equal(sanitizedFallback.code, "RATE_LIMITED");
    assert.equal(
      sanitizedFallback.message,
      "You have sent too many requests in a short period. Please wait a moment and try again."
    );

    const duplicate = mapInquiryDbError({
      code: "23505",
      message: "duplicate key value violates unique constraint uq_inquiries_active_pair",
    });
    assert.equal(duplicate.code, "DUPLICATE_INQUIRY");
  });
});

describe("Property Inquiry Room Selection Resolution", () => {
  it("supports empty, selected and locally selected room states without TDZ-prone component derivation", () => {
    assert.equal(resolveEffectiveRoomOptionId(undefined, ""), "");
    assert.equal(resolveEffectiveRoomOptionId("", ""), "");
    assert.equal(
      resolveEffectiveRoomOptionId("room-a", ""),
      "room-a"
    );
    assert.equal(
      resolveEffectiveRoomOptionId(undefined, "room-b"),
      "room-b"
    );
  });

  describe("Seeker inquiry inbox return safety", () => {
    it("accepts only internal inbox destinations", () => {
      assert.equal(
        getSafeInquiryInboxReturn("/dashboard/inquiries?status=open&q=svnit"),
        "/dashboard/inquiries?status=open&q=svnit"
      );
      assert.equal(getSafeInquiryInboxReturn("https://example.com/dashboard/inquiries"), "/dashboard/inquiries");
    assert.equal(getSafeInquiryInboxReturn("/dashboard/inquiries/another-thread"), "/dashboard/inquiries");
      assert.equal(getSafeInquiryInboxReturn("//example.com/dashboard/inquiries"), "/dashboard/inquiries");
    });

    describe("Seeker dashboard conversation actions", () => {
      it("uses status and unread state to select a contextual action", () => {
        assert.deepEqual(
          getContextualConversationAction({
            conversationId: "conversation-a",
            unreadCount: 2,
            status: "responded",
          }),
          {
            label: "Read message",
            href: "/dashboard/inquiries/conversation-a",
          }
        );
        assert.equal(
          getContextualConversationAction({
            conversationId: "conversation-a",
            unreadCount: 0,
            status: "open",
          }).label,
          "Reply"
        );
        assert.equal(
          getContextualConversationAction({
            conversationId: "conversation-a",
            unreadCount: 0,
            status: "closed",
          }).label,
          "View history"
        );
      });
    });
  });
});

describe("Seeker unread inquiry filters", () => {
  const read = { status: "open", unreadCount: 0, initialMessage: "Twin room", property: null, roomOption: null } as const;
  const unread = { ...read, status: "responded", unreadCount: 2 } as const;

  it("handles zero unread results with the all-status filter without a status-label lookup", () => {
    const filters = readInquiryInboxFilters(new URLSearchParams("unread=1"));
    assert.deepEqual(filterInquiryInbox([read], filters), []);
    assert.equal(getInquiryInboxEmptyState(filters).action, "View all inquiries");
  });

  it("reconciles delayed counts without claiming an empty window is caught up", () => {
    const items = [{id:"older",unreadCount:1},{id:"new",unreadCount:0}];
    assert.deepEqual(applyUnreadSnapshot(items, new Map([["new", 2]])).map(i=>i.unreadCount), [0,2]);
    assert.deepEqual(applyUnreadSnapshot(items, new Map()).map(i=>i.unreadCount), [0,0]);
    assert.equal(applyUnreadSnapshot(items, undefined), items);
    const filters = readInquiryInboxFilters(new URLSearchParams("unread=1"));
    assert.equal(getInquiryInboxEmptyState(filters, 1).title, "No matching inquiries");
  });

  it("keeps only unread matches and combines status and search", () => {
    const filters = readInquiryInboxFilters(new URLSearchParams("unread=1&q=twin&status=responded"));
    assert.deepEqual(filterInquiryInbox([read, unread], filters), [unread]);
    assert.deepEqual(filterInquiryInbox([read, unread], { ...filters, search: "single" }), []);
    assert.equal(getInquiryInboxEmptyState(filters).action, "Clear filters");
    assert.equal(buildInquiryInboxHref(filters), "/dashboard/inquiries?status=responded&q=twin&unread=1");
  });

  it("falls back for invalid and duplicate filter values", () => {
    const filters = readInquiryInboxFilters(new URLSearchParams("status=bogus&unread=2&unread=1"));
    assert.deepEqual(filters, {
      status: "all",
      search: "",
      unreadOnly: false,
      propertyId: "all",
    });
    assert.equal(buildInquiryInboxHref(filters), "/dashboard/inquiries");
  });

  it("supports owner property filtering and owner-safe return URLs", () => {
    const propertyA = {
      ...read,
      property: {
        id: "property-a",
        title: "A",
        slug: "a",
        locality: "Area",
        propertyType: "hostel",
        isPubliclyVisible: true,
        coverImageId: null,
        coverImageUrl: null,
        coverImageAlt: null,
      },
    };
    const propertyB = {
      ...read,
      property: {
        id: "property-b",
        title: "B",
        slug: "b",
        locality: "Area",
        propertyType: "hostel",
        isPubliclyVisible: true,
        coverImageId: null,
        coverImageUrl: null,
        coverImageAlt: null,
      },
    };
    const filters = readInquiryInboxFilters(
      new URLSearchParams("property=property-a")
    );
    assert.deepEqual(filterInquiryInbox([propertyA, propertyB], filters), [
      propertyA,
    ]);
    assert.equal(
      buildInquiryInboxHref(filters, "/owner/inquiries"),
      "/owner/inquiries?property=property-a"
    );
    assert.equal(
      getSafeInquiryInboxReturn(
        "/owner/inquiries?property=property-a",
        "/owner/inquiries"
      ),
      "/owner/inquiries?property=property-a"
    );
  });
});
