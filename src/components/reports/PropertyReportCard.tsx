"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Flag,
  Loader2,
} from "lucide-react";
import { submitListingReportAction } from "@/app/reports/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  REPORT_DETAILS_MAX_LENGTH,
  REPORT_DETAILS_MIN_LENGTH,
  REPORT_REASON_OPTIONS,
  type ActivePropertyReportSummary,
  type ListingReportReason,
} from "@/lib/reports/constants";

interface PropertyReportCardProps {
  propertyId: string;
  initialActiveReport: ActivePropertyReportSummary | null;
}

function getReasonLabel(reason: ListingReportReason): string {
  return (
    REPORT_REASON_OPTIONS.find((item) => item.value === reason)?.label ?? reason
  );
}

export function PropertyReportCard({
  propertyId,
  initialActiveReport,
}: PropertyReportCardProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [reason, setReason] = useState<ListingReportReason>("wrong_pricing");
  const [details, setDetails] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submittedReport, setSubmittedReport] =
    useState<ActivePropertyReportSummary | null>(initialActiveReport);
  const [isPending, startTransition] = useTransition();

  if (submittedReport) {
    return (
      <div
        data-testid="active-report-summary"
        className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-bold text-amber-950">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Report Submitted</span>
          </span>
          <Badge variant="outline">
            {submittedReport.status === "under_review"
              ? "Under Review"
              : "Open"}
          </Badge>
        </div>
        <p className="text-amber-900">
          Category:{" "}
          <span className="font-semibold">
            {getReasonLabel(submittedReport.reason)}
          </span>
        </p>
        <p className="leading-relaxed text-amber-900/90">
          Our moderation team has your report on file. Duplicate reports are
          locked while this review is active.
        </p>
      </div>
    );
  }

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isPending) return;

    const trimmedDetails = details.trim();
    if (trimmedDetails.length < REPORT_DETAILS_MIN_LENGTH) {
      setErrorMessage(
        `Please enter at least ${REPORT_DETAILS_MIN_LENGTH} characters describing the issue.`
      );
      return;
    }

    if (trimmedDetails.length > REPORT_DETAILS_MAX_LENGTH) {
      setErrorMessage(
        `Description must not exceed ${REPORT_DETAILS_MAX_LENGTH} characters.`
      );
      return;
    }

    setErrorMessage(null);

    startTransition(async () => {
      const result = await submitListingReportAction({
        propertyId,
        reason,
        details: trimmedDetails,
      });

      if (!result.ok) {
        const msg =
          result.error.fieldErrors?.details ??
          result.error.fieldErrors?.reason ??
          result.error.message;
        setErrorMessage(msg);
        return;
      }

      setSubmittedReport({
        id: result.data.reportId,
        propertyId: result.data.propertyId,
        reason: result.data.reason,
        status: result.data.status,
        createdAt: result.data.createdAt,
      });
      setIsOpen(false);
      setDetails("");
      router.refresh();
    });
  };

  return (
    <div className="space-y-3 border-t border-border pt-4">
      {!isOpen ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => {
            setErrorMessage(null);
            setIsOpen(true);
          }}
          data-testid="open-report-form-btn"
          className="w-full justify-center text-muted-foreground hover:text-destructive"
        >
          <Flag className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Report inaccurate or suspicious listing</span>
        </Button>
      ) : (
        <form
          onSubmit={handleSubmit}
          data-testid="property-report-form"
          className="space-y-3 rounded-xl border border-border bg-muted/30 p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-foreground">
              <Flag className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Report Listing</span>
            </h3>
            <button
              type="button"
              disabled={isPending}
              onClick={() => {
                setErrorMessage(null);
                setIsOpen(false);
              }}
              className="text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              Cancel
            </button>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="report-reason"
              className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
            >
              Issue Category
            </label>
            <select
              id="report-reason"
              value={reason}
              disabled={isPending}
              onChange={(e) => setReason(e.target.value as ListingReportReason)}
              className="h-10 w-full rounded-lg border border-input bg-card px-3 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {REPORT_REASON_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="report-details"
              className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
            >
              Details (min {REPORT_DETAILS_MIN_LENGTH} chars)
            </label>
            <textarea
              id="report-details"
              value={details}
              disabled={isPending}
              rows={3}
              minLength={REPORT_DETAILS_MIN_LENGTH}
              maxLength={REPORT_DETAILS_MAX_LENGTH}
              onChange={(e) => {
                setDetails(e.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              placeholder="Explain what is misleading, inaccurate, or unsafe about this listing..."
              className="w-full rounded-lg border border-input bg-card px-3 py-2 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <div className="flex justify-between text-[11px] text-muted-foreground">
              <span>Sent securely to HostelHelp moderation</span>
              <span>
                {details.trim().length} / {REPORT_DETAILS_MAX_LENGTH}
              </span>
            </div>
          </div>

          {errorMessage ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              <AlertTriangle
                className="mt-0.5 h-3.5 w-3.5 shrink-0"
                aria-hidden="true"
              />
              <span>{errorMessage}</span>
            </div>
          ) : null}

          <Button
            type="submit"
            size="sm"
            variant="outline"
            disabled={isPending}
            className="w-full border-red-300 text-red-700 hover:bg-red-50 hover:text-red-800"
          >
            {isPending ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>Submitting Report...</span>
              </>
            ) : (
              <>
                <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Submit Report</span>
              </>
            )}
          </Button>
        </form>
      )}
    </div>
  );
}
