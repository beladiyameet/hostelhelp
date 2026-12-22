import { formatInr } from "@/lib/utils";

export const MAX_EXPENSE_ITEM_INR = 1_000_000;
export const EXPENSE_STORAGE_KEY = "hostelhelp.expense-estimates.v1";

export type ExpenseFieldKey =
  | "food"
  | "transport"
  | "electricity"
  | "otherRecurring"
  | "movingCosts";

export interface ExpenseRawInputs {
  food: string;
  transport: string;
  electricity: string;
  otherRecurring: string;
  movingCosts: string;
}

export interface ExpenseEstimates {
  food: number;
  transport: number;
  electricity: number;
  otherRecurring: number;
  movingCosts: number;
}

export interface ParsedExpenseField {
  valid: boolean;
  value: number;
  error: string | null;
}

export interface ExpenseCalculationResult {
  monthlyRentInr: number | null;
  securityDepositInr: number | null;
  hasUnknownRent: boolean;
  hasUnknownDeposit: boolean;
  monthlyExtrasTotal: number;
  monthlyTotal: number | null;
  annualRecurringTotal: number | null;
  firstMonthCashRequirement: number | null;
  firstYearCashRequirement: number | null;
  oneTimeTotal: number;
  isComplete: boolean;
}

export const EMPTY_EXPENSE_INPUTS: ExpenseRawInputs = {
  food: "",
  transport: "",
  electricity: "",
  otherRecurring: "",
  movingCosts: "",
};

const VALID_AMOUNT_PATTERN = /^\d+(?:\.\d{1,2})?$/;

export function parseExpenseAmount(raw: string): ParsedExpenseField {
  const trimmed = raw.trim().replaceAll(",", "");
  if (trimmed === "") {
    return { valid: true, value: 0, error: null };
  }
  if (trimmed.startsWith("-")) {
    return { valid: false, value: 0, error: "Amount cannot be negative." };
  }
  if (!VALID_AMOUNT_PATTERN.test(trimmed)) {
    return {
      valid: false,
      value: 0,
      error: "Enter a valid amount (up to 2 decimal places).",
    };
  }
  const numeric = Number(trimmed);
  if (!Number.isFinite(numeric) || numeric < 0) {
    return { valid: false, value: 0, error: "Enter a finite positive amount." };
  }
  if (numeric > MAX_EXPENSE_ITEM_INR) {
    return {
      valid: false,
      value: 0,
      error: `Enter an amount up to ${formatInr(MAX_EXPENSE_ITEM_INR)}.`,
    };
  }
  return { valid: true, value: numeric, error: null };
}

export function parseAllExpenseInputs(raw: ExpenseRawInputs): {
  valid: boolean;
  estimates: ExpenseEstimates;
  errors: Record<ExpenseFieldKey, string | null>;
} {
  const food = parseExpenseAmount(raw.food);
  const transport = parseExpenseAmount(raw.transport);
  const electricity = parseExpenseAmount(raw.electricity);
  const otherRecurring = parseExpenseAmount(raw.otherRecurring);
  const movingCosts = parseExpenseAmount(raw.movingCosts);

  return {
    valid:
      food.valid &&
      transport.valid &&
      electricity.valid &&
      otherRecurring.valid &&
      movingCosts.valid,
    estimates: {
      food: food.value,
      transport: transport.value,
      electricity: electricity.value,
      otherRecurring: otherRecurring.value,
      movingCosts: movingCosts.value,
    },
    errors: {
      food: food.error,
      transport: transport.error,
      electricity: electricity.error,
      otherRecurring: otherRecurring.error,
      movingCosts: movingCosts.error,
    },
  };
}

/**
 * Computes monthly, first-month, and annual student accommodation estimates.
 * Distinguishes known zero deposit (0) from unknown deposit (null).
 * Never substitutes null listed values with 0 silently.
 */
export function calculateStayExpenses(
  listed: {
    monthlyRentInr: number | null | undefined;
    securityDepositInr: number | null | undefined;
  },
  estimates: ExpenseEstimates
): ExpenseCalculationResult {
  const monthlyRentInr =
    typeof listed.monthlyRentInr === "number" &&
    Number.isFinite(listed.monthlyRentInr) &&
    listed.monthlyRentInr >= 0
      ? listed.monthlyRentInr
      : null;

  const securityDepositInr =
    typeof listed.securityDepositInr === "number" &&
    Number.isFinite(listed.securityDepositInr) &&
    listed.securityDepositInr >= 0
      ? listed.securityDepositInr
      : null;

  const hasUnknownDeposit = securityDepositInr === null;

  const monthlyExtrasTotal = roundCurrency(
    estimates.food +
      estimates.transport +
      estimates.electricity +
      estimates.otherRecurring
  );
  const oneTimeTotal = roundCurrency(estimates.movingCosts);

  if (monthlyRentInr === null) {
    return {
      monthlyRentInr: null,
      securityDepositInr,
      hasUnknownRent: true,
      hasUnknownDeposit,
      monthlyExtrasTotal,
      monthlyTotal: null,
      annualRecurringTotal: null,
      firstMonthCashRequirement: null,
      firstYearCashRequirement: null,
      oneTimeTotal,
      isComplete: false,
    };
  }

  const monthlyTotal = roundCurrency(monthlyRentInr + monthlyExtrasTotal);
  const annualRecurringTotal = roundCurrency(monthlyTotal * 12);
  const knownDeposit = securityDepositInr ?? 0;

  return {
    monthlyRentInr,
    securityDepositInr,
    hasUnknownRent: false,
    hasUnknownDeposit,
    monthlyExtrasTotal,
    monthlyTotal,
    annualRecurringTotal,
    firstMonthCashRequirement: roundCurrency(
      monthlyTotal + knownDeposit + oneTimeTotal
    ),
    firstYearCashRequirement: roundCurrency(
      annualRecurringTotal + knownDeposit + oneTimeTotal
    ),
    oneTimeTotal,
    isComplete: !hasUnknownDeposit,
  };
}

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

export function formatExpenseCurrency(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "Unavailable";
  if (Number.isInteger(value)) return formatInr(value);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

/**
 * Builds a canonical public property URL with zero private data, tokens, or budget params.
 * Rejects non-http(s) or malformed origins by falling back to a relative internal path.
 */
export function buildCanonicalPropertyUrl(
  origin: string,
  propertyId: string
): string {
  const safeId = encodeURIComponent(propertyId.trim());
  const path = `/properties/${safeId}`;
  try {
    const parsed = new URL(origin.trim());
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return path;
    return `${parsed.origin}${path}`;
  } catch {
    return path;
  }
}

export function formatExpenseSummary(params: {
  propertyTitle: string;
  locality: string;
  cityName: string;
  roomLabel: string | null;
  estimates: ExpenseEstimates;
  result: ExpenseCalculationResult;
  canonicalPropertyUrl?: string;
}): string {
  const { propertyTitle, locality, cityName, roomLabel, estimates, result } =
    params;
  const depositLine = result.hasUnknownDeposit
    ? "Security deposit (potentially refundable): Not selected / unknown (excluded from upfront total)"
    : result.securityDepositInr === 0
      ? "Security deposit (potentially refundable): ₹0 (owner-listed zero — confirm in writing)"
      : `Security deposit (potentially refundable): ${formatExpenseCurrency(result.securityDepositInr)}`;

  const lines = [
    `HostelHelp Stay Expense Estimate — ${propertyTitle}`,
    `${locality}, ${cityName}${roomLabel ? ` · Room: ${roomLabel}` : ""}`,
    "",
    `Listed monthly rent: ${formatExpenseCurrency(result.monthlyRentInr)}`,
    `Food estimate (monthly): ${formatExpenseCurrency(estimates.food)}`,
    `Transport estimate (monthly): ${formatExpenseCurrency(estimates.transport)}`,
    `Electricity estimate (monthly): ${formatExpenseCurrency(estimates.electricity)}`,
    `Other recurring (monthly): ${formatExpenseCurrency(estimates.otherRecurring)}`,
    `Estimated monthly expenses: ${formatExpenseCurrency(result.monthlyTotal)}`,
    "",
    depositLine,
    `One-time moving/setup estimate: ${formatExpenseCurrency(estimates.movingCosts)}`,
    `First-month cash requirement${result.hasUnknownDeposit ? " (excl. unknown deposit)" : ""}: ${formatExpenseCurrency(result.firstMonthCashRequirement)}`,
    "",
    `Annual recurring expenses (12 months): ${formatExpenseCurrency(result.annualRecurringTotal)}`,
    `First-year cash requirement${result.hasUnknownDeposit ? " (excl. unknown deposit)" : ""}: ${formatExpenseCurrency(result.firstYearCashRequirement)}`,
    "",
    "Note: This is a personal estimate only, not a lease quote or confirmed price. Confirm all charges and refund terms directly with the owner.",
  ];

  if (params.canonicalPropertyUrl) {
    lines.push("", `Listing: ${params.canonicalPropertyUrl}`);
  }

  return lines.join("\n");
}
