import test from "node:test";
import assert from "node:assert/strict";
import {
  formatIstSlot,
  generateVisitTimeSlots,
  parseIstSlotToUtcIso,
  validateVisitMessage,
  validateVisitSlotIso,
} from "@/lib/visits/validation";
import { resolveNotificationHref } from "@/lib/notifications/validation";
import {
  NOTIFICATION_TYPE_LABELS,
  NOTIFICATION_TYPES,
} from "@/lib/notifications/constants";

test("generateVisitTimeSlots covers 9:00 AM to 7:30 PM IST on 30-min boundaries", () => {
  const slots = generateVisitTimeSlots();
  assert.equal(slots.length, 22);
  assert.equal(slots[0].value, "09:00");
  assert.equal(slots[0].label, "9:00 AM");
  assert.equal(slots[slots.length - 1].value, "19:30");
  assert.equal(slots[slots.length - 1].label, "7:30 PM");
});

test("parseIstSlotToUtcIso validates operating hours, boundaries, and calendar dates", () => {
  const ok = parseIstSlotToUtcIso("2026-12-25", "10:30");
  assert.equal(ok, "2026-12-25T05:00:00.000Z");

  assert.equal(parseIstSlotToUtcIso("2026-12-25", "08:30"), null); // too early
  assert.equal(parseIstSlotToUtcIso("2026-12-25", "20:00"), null); // too late (ends 20:30)
  assert.equal(parseIstSlotToUtcIso("2026-12-25", "10:15"), null); // not 30-min boundary
  assert.equal(parseIstSlotToUtcIso("2026-02-30", "10:00"), null); // impossible date
  assert.equal(parseIstSlotToUtcIso("invalid", "10:00"), null);
});

test("validateVisitSlotIso enforces 2h lead time, 30-day window, and IST hours", () => {
  const nowMs = Date.parse("2026-12-22T04:30:00.000Z"); // 10:00 AM IST

  // 1 hour ahead -> rejected (< 2h)
  assert.equal(validateVisitSlotIso("2026-12-22T05:30:00.000Z", nowMs).valid, false);
  // 2 hours ahead (12:00 PM IST) -> accepted
  assert.equal(validateVisitSlotIso("2026-12-22T06:30:00.000Z", nowMs).valid, true);
  // 31 days ahead -> rejected
  assert.equal(validateVisitSlotIso("2027-01-22T06:30:00.000Z", nowMs).valid, false);
  // Non-zero seconds -> rejected
  assert.equal(validateVisitSlotIso("2026-12-22T06:30:10.000Z", nowMs).valid, false);
});

test("formatIstSlot and validateVisitMessage behave safely", () => {
  assert.match(formatIstSlot("2026-12-25T05:00:00.000Z"), /10:30/i);
  assert.match(formatIstSlot("2026-12-25T05:00:00.000Z"), /IST/);
  assert.equal(validateVisitMessage("   ").value, null);
  assert.equal(validateVisitMessage("a".repeat(501)).valid, false);
  assert.equal(validateVisitMessage("Can I see the twin room?").valid, true);
});

test("visit notification types resolve safely per role", () => {
  assert.ok(NOTIFICATION_TYPES.includes("visit_update"));
  assert.ok(NOTIFICATION_TYPES.includes("visit_reminder"));
  assert.equal(NOTIFICATION_TYPE_LABELS.visit_update, "Visit Update");
  assert.equal(NOTIFICATION_TYPE_LABELS.visit_reminder, "Visit Reminder");

  assert.equal(
    resolveNotificationHref({
      viewerRole: "seeker",
      type: "visit_update",
      entityType: "property",
      entityId: "b0f993e6-6819-454e-a9d6-297987b9f5e8",
    }),
    "/dashboard/visits"
  );
  assert.equal(
    resolveNotificationHref({
      viewerRole: "owner",
      type: "visit_reminder",
      entityType: "property",
      entityId: "b0f993e6-6819-454e-a9d6-297987b9f5e8",
    }),
    "/owner/visits"
  );
});
