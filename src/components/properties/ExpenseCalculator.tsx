"use client";

import { useEffect, useMemo, useState } from "react";
import { Calculator, Copy, RotateCcw, Share2 } from "lucide-react";
import { usePropertyRoomSelection } from "@/components/properties/PropertyRoomSelectionContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  buildCanonicalPropertyUrl,
  calculateStayExpenses,
  EMPTY_EXPENSE_INPUTS,
  EXPENSE_STORAGE_KEY,
  formatExpenseCurrency,
  formatExpenseSummary,
  parseAllExpenseInputs,
  type ExpenseFieldKey,
  type ExpenseRawInputs,
} from "@/lib/discovery/expense";

interface ExpenseCalculatorProps {
  propertyId: string;
  propertyTitle: string;
  locality: string;
  cityName: string;
  startingRentInr: number | null;
}

const EXPENSE_FIELDS: ReadonlyArray<{
  key: ExpenseFieldKey;
  label: string;
  hint: string;
  section: "recurring" | "onetime";
}> = [
  {
    key: "food",
    label: "Monthly food",
    hint: "Mess, tiffin or self-cooking",
    section: "recurring",
  },
  {
    key: "transport",
    label: "Monthly transport",
    hint: "Bus, auto, metro or fuel",
    section: "recurring",
  },
  {
    key: "electricity",
    label: "Monthly electricity",
    hint: "If billed separately",
    section: "recurring",
  },
  {
    key: "otherRecurring",
    label: "Other recurring",
    hint: "Laundry, Wi-Fi or study costs",
    section: "recurring",
  },
  {
    key: "movingCosts",
    label: "One-time moving / setup",
    hint: "Luggage, bedding or essentials",
    section: "onetime",
  },
];

function isValidStoredInputs(value: unknown): value is ExpenseRawInputs {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const obj = value as Record<string, unknown>;
  return (
    typeof obj.food === "string" &&
    typeof obj.transport === "string" &&
    typeof obj.electricity === "string" &&
    typeof obj.otherRecurring === "string" &&
    typeof obj.movingCosts === "string"
  );
}

export function ExpenseCalculator({
  propertyId,
  propertyTitle,
  locality,
  cityName,
  startingRentInr,
}: ExpenseCalculatorProps) {
  const roomSelection = usePropertyRoomSelection();
  const selectedRoom = roomSelection?.selectedRoom ?? null;

  const [inputs, setInputs] = useState<ExpenseRawInputs>(EMPTY_EXPENSE_INPUTS);
  const [hydrated, setHydrated] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [fallbackSummary, setFallbackSummary] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const stored = window.localStorage.getItem(EXPENSE_STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (isValidStoredInputs(parsed)) {
            setInputs(parsed);
          }
        }
      } catch {
        // Storage unavailable — continue with in-memory estimates only
      } finally {
        setHydrated(true);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      const isAllEmpty = Object.values(inputs).every((val) => val.trim() === "");
      if (isAllEmpty) {
        window.localStorage.removeItem(EXPENSE_STORAGE_KEY);
      } else {
        window.localStorage.setItem(EXPENSE_STORAGE_KEY, JSON.stringify(inputs));
      }
    } catch {
      // Storage unavailable or blocked
    }
  }, [inputs, hydrated]);

  const parsed = useMemo(() => parseAllExpenseInputs(inputs), [inputs]);

  const listedRent = selectedRoom?.monthlyRentInr ?? startingRentInr;
  const listedDeposit = selectedRoom ? selectedRoom.securityDepositInr : null;

  const result = useMemo(
    () =>
      calculateStayExpenses(
        {
          monthlyRentInr: listedRent,
          securityDepositInr: listedDeposit,
        },
        parsed.estimates
      ),
    [listedRent, listedDeposit, parsed.estimates]
  );

  const handleFieldChange = (key: ExpenseFieldKey, value: string) => {
    setFeedback("");
    setFallbackSummary("");
    setInputs((prev) => ({ ...prev, [key]: value }));
  };

  const handleReset = () => {
    setInputs(EMPTY_EXPENSE_INPUTS);
    setFallbackSummary("");
    setFeedback("Estimates reset.");
    try {
      window.localStorage.removeItem(EXPENSE_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  const buildSummary = () => {
    const canonicalPropertyUrl =
      typeof window !== "undefined"
        ? buildCanonicalPropertyUrl(window.location.origin, propertyId)
        : undefined;
    return formatExpenseSummary({
      propertyTitle,
      locality,
      cityName,
      roomLabel: selectedRoom?.label ?? null,
      estimates: parsed.estimates,
      result,
      canonicalPropertyUrl,
    });
  };

  const handleCopySummary = async () => {
    setFeedback("");
    setFallbackSummary("");
    const text = buildSummary();
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard unavailable");
      }
      await navigator.clipboard.writeText(text);
      setFeedback("Budget summary copied.");
    } catch {
      setFallbackSummary(text);
      setFeedback("Copy the summary below manually.");
    }
  };

  const handleShareSummary = async () => {
    setFeedback("");
    setFallbackSummary("");
    const text = buildSummary();
    const url =
      typeof window !== "undefined"
        ? buildCanonicalPropertyUrl(window.location.origin, propertyId)
        : undefined;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: `Expense Estimate — ${propertyTitle}`,
          text,
          url,
        });
        setFeedback("Budget summary shared.");
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    await handleCopySummary();
  };

  return (
    <Card id="expense-calculator" className="scroll-mt-24">
      <CardHeader className="pb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight text-foreground">
              <Calculator className="h-5 w-5 text-primary" aria-hidden="true" />
              Stay Expense Calculator
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Estimate monthly, first-month, and annual costs. Personal entries stay only on this device.
            </p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={handleReset}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-primary/20 bg-primary/5 p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">
              Owner-listed monthly rent
            </p>
            <p className="mt-1 text-xl font-bold tabular-nums text-foreground">
              {formatExpenseCurrency(result.monthlyRentInr)}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {selectedRoom
                ? `Selected: ${selectedRoom.label}`
                : "Starting rent (select a room above for exact option)"}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-background p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Owner-listed security deposit
            </p>
            <p className="mt-1 text-xl font-bold tabular-nums text-foreground">
              {result.hasUnknownDeposit
                ? "Select a room"
                : formatExpenseCurrency(result.securityDepositInr)}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {result.hasUnknownDeposit
                ? "Excluded from upfront totals until a room is selected."
                : result.securityDepositInr === 0
                  ? "Stored deposit is ₹0 — confirm refund/deposit terms in writing."
                  : "Potentially refundable — confirm conditions with the owner."}
            </p>
          </div>
        </div>

        <fieldset className="space-y-3">
          <legend className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Your editable estimates (INR)
          </legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {EXPENSE_FIELDS.map((field) => {
              const error = parsed.errors[field.key];
              const inputId = `expense-${field.key}`;
              return (
                <div
                  key={field.key}
                  className={field.section === "onetime" ? "sm:col-span-2" : ""}
                >
                  <label
                    htmlFor={inputId}
                    className="block text-xs font-semibold text-foreground"
                  >
                    {field.label}
                  </label>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {field.hint}
                  </p>
                  <input
                    id={inputId}
                    type="text"
                    inputMode="decimal"
                    placeholder="0"
                    value={inputs[field.key]}
                    onChange={(event) =>
                      handleFieldChange(field.key, event.target.value)
                    }
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? `${inputId}-error` : undefined}
                    className="mt-1.5 h-10 w-full rounded-lg border border-input bg-card px-3 text-sm tabular-nums text-foreground placeholder:text-muted-foreground focus-visible:hh-keyboard-focus"
                  />
                  {error && (
                    <p
                      id={`${inputId}-error`}
                      role="alert"
                      className="mt-1 text-xs font-medium text-red-700"
                    >
                      {error}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </fieldset>

        {!parsed.valid && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            Please fix the highlighted estimate values above. Invalid inputs are treated as ₹0 in totals until corrected.
          </p>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Monthly expenses
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">
              {formatExpenseCurrency(result.monthlyTotal)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Rent + food + transport + electricity + other recurring
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              First-month cash requirement
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">
              {formatExpenseCurrency(result.firstMonthCashRequirement)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {result.hasUnknownDeposit
                ? "Estimate excl. unknown security deposit"
                : "Monthly expenses + refundable deposit + moving costs"}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-background p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Annual recurring (12 months)
            </p>
            <p className="mt-1 text-xl font-bold tabular-nums text-foreground">
              {formatExpenseCurrency(result.annualRecurringTotal)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Permanent recurring expenses only (excludes deposit)
            </p>
          </div>

          <div className="rounded-xl border border-border bg-background p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              First-year cash requirement
            </p>
            <p className="mt-1 text-xl font-bold tabular-nums text-foreground">
              {formatExpenseCurrency(result.firstYearCashRequirement)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {result.hasUnknownDeposit
                ? "Estimate excl. unknown security deposit"
                : "Annual recurring + refundable deposit + moving costs"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleCopySummary}
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            Copy budget summary
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleShareSummary}
          >
            <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
            Share summary
          </Button>
          {feedback && (
            <p role="status" className="text-xs text-muted-foreground">
              {feedback}
            </p>
          )}
        </div>

        {fallbackSummary && (
          <textarea
            readOnly
            rows={8}
            aria-label="Budget summary to copy manually"
            value={fallbackSummary}
            onFocus={(event) => event.currentTarget.select()}
            className="w-full rounded-lg border border-input bg-background p-3 text-xs leading-relaxed text-foreground"
          />
        )}

        <p className="text-xs leading-relaxed text-muted-foreground">
          Estimate only — not a lease quote, guaranteed price, or confirmed total.
          Owner-listed rent and deposit are separate from your personal estimates.
          Shared links only include the public listing URL, never your budget values.
        </p>
      </CardContent>
    </Card>
  );
}
