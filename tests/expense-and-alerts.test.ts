import test from "node:test";
import assert from "node:assert/strict";
import {
  buildCanonicalPropertyUrl,
  calculateStayExpenses,
  EMPTY_EXPENSE_INPUTS,
  formatExpenseSummary,
  MAX_EXPENSE_ITEM_INR,
  parseAllExpenseInputs,
  parseExpenseAmount,
} from "@/lib/discovery/expense";
import { resolveNotificationHref } from "@/lib/notifications/validation";
import {
  NOTIFICATION_TYPE_LABELS,
  NOTIFICATION_TYPES,
} from "@/lib/notifications/constants";

test("parseExpenseAmount validates empty, decimals, negatives, non-numeric, and max bounds", () => {
  assert.deepEqual(parseExpenseAmount(""), { valid: true, value: 0, error: null });
  assert.deepEqual(parseExpenseAmount(" 1,500.50 "), { valid: true, value: 1500.5, error: null });

  const neg = parseExpenseAmount("-100");
  assert.equal(neg.valid, false);
  assert.equal(neg.value, 0);

  const badChars = parseExpenseAmount("12abc");
  assert.equal(badChars.valid, false);

  const tooManyDecimals = parseExpenseAmount("100.123");
  assert.equal(tooManyDecimals.valid, false);

  const overMax = parseExpenseAmount(String(MAX_EXPENSE_ITEM_INR + 1));
  assert.equal(overMax.valid, false);
});

test("calculateStayExpenses computes monthly, first-month, and annual totals accurately", () => {
  const parsed = parseAllExpenseInputs({
    food: "3000",
    transport: "500",
    electricity: "800",
    otherRecurring: "200",
    movingCosts: "1500",
  });
  assert.equal(parsed.valid, true);

  const result = calculateStayExpenses(
    { monthlyRentInr: 7000, securityDepositInr: 10000 },
    parsed.estimates
  );
  assert.equal(result.monthlyExtrasTotal, 4500);
  assert.equal(result.monthlyTotal, 11500);
  assert.equal(result.annualRecurringTotal, 138000);
  assert.equal(result.firstMonthCashRequirement, 23000);
  assert.equal(result.firstYearCashRequirement, 149500);
  assert.equal(result.hasUnknownDeposit, false);
  assert.equal(result.isComplete, true);
});

test("calculateStayExpenses distinguishes known zero deposit from unknown deposit", () => {
  const zero = parseAllExpenseInputs(EMPTY_EXPENSE_INPUTS).estimates;

  const knownZero = calculateStayExpenses(
    { monthlyRentInr: 6000, securityDepositInr: 0 },
    zero
  );
  assert.equal(knownZero.hasUnknownDeposit, false);
  assert.equal(knownZero.securityDepositInr, 0);
  assert.equal(knownZero.isComplete, true);
  assert.equal(knownZero.firstMonthCashRequirement, 6000);

  const unknownDeposit = calculateStayExpenses(
    { monthlyRentInr: 6000, securityDepositInr: null },
    zero
  );
  assert.equal(unknownDeposit.hasUnknownDeposit, true);
  assert.equal(unknownDeposit.securityDepositInr, null);
  assert.equal(unknownDeposit.isComplete, false);
  assert.equal(unknownDeposit.firstMonthCashRequirement, 6000);

  const summary = formatExpenseSummary({
    propertyTitle: "Test Stay",
    locality: "Piplod",
    cityName: "Surat",
    roomLabel: null,
    estimates: zero,
    result: unknownDeposit,
    canonicalPropertyUrl: "https://hostelhelp.example/properties/abc",
  });
  assert.match(summary, /unknown/i);
  assert.match(summary, /excl\. unknown deposit/i);
  assert.match(summary, /not a lease quote/i);
});

test("calculateStayExpenses handles unknown rent without substituting zero", () => {
  const result = calculateStayExpenses(
    { monthlyRentInr: null, securityDepositInr: 5000 },
    parseAllExpenseInputs({ ...EMPTY_EXPENSE_INPUTS, food: "2000" }).estimates
  );
  assert.equal(result.hasUnknownRent, true);
  assert.equal(result.monthlyTotal, null);
  assert.equal(result.annualRecurringTotal, null);
  assert.equal(result.firstMonthCashRequirement, null);
  assert.equal(result.firstYearCashRequirement, null);
  assert.equal(result.isComplete, false);
});

test("buildCanonicalPropertyUrl rejects unsafe origins and never embeds budgets", () => {
  assert.equal(
    buildCanonicalPropertyUrl("https://hostelhelp.example", "b0f993e6-6819-454e-a9d6-297987b9f5e8"),
    "https://hostelhelp.example/properties/b0f993e6-6819-454e-a9d6-297987b9f5e8"
  );
  assert.equal(
    buildCanonicalPropertyUrl("javascript:alert(1)", "abc"),
    "/properties/abc"
  );
  assert.equal(
    buildCanonicalPropertyUrl("not a url", "abc"),
    "/properties/abc"
  );
});

test("room alert notification types resolve safely for seekers only", () => {
  assert.ok(NOTIFICATION_TYPES.includes("price_drop"));
  assert.ok(NOTIFICATION_TYPES.includes("availability_alert"));
  assert.equal(NOTIFICATION_TYPE_LABELS.price_drop, "Price Drop");
  assert.equal(NOTIFICATION_TYPE_LABELS.availability_alert, "Availability Alert");

  const propId = "b0f993e6-6819-454e-a9d6-297987b9f5e8";
  assert.equal(
    resolveNotificationHref({
      viewerRole: "seeker",
      type: "price_drop",
      entityType: "property",
      entityId: propId,
      isEntityAccessible: true,
    }),
    `/properties/${propId}`
  );
  assert.equal(
    resolveNotificationHref({
      viewerRole: "seeker",
      type: "availability_alert",
      entityType: "property",
      entityId: propId,
      isEntityAccessible: false,
    }),
    null
  );
  assert.equal(
    resolveNotificationHref({
      viewerRole: "owner",
      type: "price_drop",
      entityType: "property",
      entityId: propId,
      isEntityAccessible: true,
    }),
    null
  );
});
