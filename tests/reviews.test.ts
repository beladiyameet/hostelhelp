import assert from "node:assert/strict";
import { test } from "node:test";
import { getNotificationTypeLabel, NOTIFICATION_TYPES } from "@/lib/notifications/constants";
import { resolveNotificationHref } from "@/lib/notifications/validation";
import { getModerationOptions, parseReviewRating, parseReviewRevision, readReviewPage, readReviewQueue, STALE_MODERATION_MESSAGE, validateReviewText } from "@/lib/reviews/validation";

test("resolves every visit and review notification label before passing feed items to the client", () => {
  for (const type of NOTIFICATION_TYPES) assert.ok(getNotificationTypeLabel(type));
  assert.equal(getNotificationTypeLabel("visit_update"), "Visit Update");
  assert.equal(getNotificationTypeLabel("visit_reminder"), "Visit Reminder");
  assert.equal(getNotificationTypeLabel("review_reply_published"), "Owner Review Reply");
  const initial = { typeLabel: getNotificationTypeLabel("visit_update") };
  assert.deepEqual(JSON.parse(JSON.stringify(initial)), initial);
});

test("review notification routing follows recipient role and exposes no private entity identifier", () => {
  const entity = { entityType: null, entityId: null };
  assert.equal(resolveNotificationHref({ type: "review_published", viewerRole: "owner", ...entity }), "/owner/reviews");
  assert.equal(resolveNotificationHref({ type: "review_published", viewerRole: "seeker", ...entity }), null);
  assert.equal(resolveNotificationHref({ type: "review_reply_published", viewerRole: "seeker", ...entity }), "/dashboard/reviews");
  assert.equal(resolveNotificationHref({ type: "review_decision", viewerRole: "owner", ...entity }), null);
  assert.equal(resolveNotificationHref({ type: "review_report_resolved", viewerRole: "owner", ...entity }), null);
});

test("review inputs enforce integer stars and Unicode character limits", () => {
  assert.equal(parseReviewRating("5"), 5);
  for (const invalid of ["0", "6", "1.5", " 5", null]) assert.equal(parseReviewRating(invalid), null);
  assert.equal(validateReviewText(" ".repeat(25), 20, 1000), null);
  assert.equal(validateReviewText("é".repeat(19), 20, 1000), null);
  assert.equal(validateReviewText("😀".repeat(20), 20, 1000), "😀".repeat(20));
  assert.equal(validateReviewText("a".repeat(1000), 20, 1000), "a".repeat(1000));
  assert.equal(validateReviewText("a".repeat(1001), 20, 1000), null);
  assert.equal(validateReviewText("a".repeat(20) + "\x00", 20, 1000), null);
  assert.equal(validateReviewText(" x ", 1, 500), "x");
});

test("moderation controls do not offer invalid transitions and pagination is bounded", () => {
  assert.deepEqual(getModerationOptions("withdrawn"), {});
  assert.deepEqual(getModerationOptions("hidden"), { restore: "Restore" });
  assert.deepEqual(getModerationOptions("published"), { hide: "Hide" });
  assert.equal(readReviewPage("9999"), 1000);
  assert.equal(readReviewPage("2.5"), 1);
  assert.equal(readReviewQueue("reports"), "reports");
  assert.equal(readReviewQueue("constructor"), "pending");
});

test("moderation revision parser preserves exact 64-bit string tokens and rejects invalid values", () => {
  assert.equal(parseReviewRevision("1"), "1");
  assert.equal(parseReviewRevision("9007199254740993"), "9007199254740993"); // > Number.MAX_SAFE_INTEGER
  assert.equal(parseReviewRevision("9223372036854775807"), "9223372036854775807"); // max int64
  for (const bad of ["", "0", "-1", "1.5", "01", "9223372036854775808", "abc", null, undefined, 1]) {
    assert.equal(parseReviewRevision(bad), null);
  }
  assert.match(STALE_MODERATION_MESSAGE, /changed since you opened it/i);
});
