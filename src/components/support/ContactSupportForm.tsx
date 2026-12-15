"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  HelpCircle,
  KeyRound,
  LifeBuoy,
  Loader2,
  Send,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import { createSupportTicketAction } from "@/app/support/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  MAX_SUPPORT_MESSAGE_LENGTH,
  MAX_SUPPORT_SUBJECT_LENGTH,
  SUPPORT_CATEGORIES,
  SUPPORT_CATEGORY_META,
  type SupportCategory,
  type SupportSenderRole,
} from "@/lib/support/constants";
import { validateCreateSupportTicketInput } from "@/lib/support/validation";
import { cn } from "@/lib/utils";

interface ContactSupportFormProps {
  senderRole: SupportSenderRole;
  displayName: string;
  email: string;
  mySupportHref: "/dashboard/support" | "/owner/support";
}

const CATEGORY_ICONS: Record<SupportCategory, typeof HelpCircle> = {
  general: HelpCircle,
  account: KeyRound,
  listing_help: Building2,
  verification_question: ShieldCheck,
  technical_issue: Wrench,
  other: LifeBuoy,
};

export function ContactSupportForm({
  senderRole,
  displayName,
  email,
  mySupportHref,
}: ContactSupportFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const defaultCategory: SupportCategory =
    senderRole === "owner" ? "listing_help" : "general";

  const [category, setCategory] = useState<SupportCategory>(defaultCategory);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<{
    message: string;
    ticketHref: string;
  } | null>(null);
  const [isLocked, setIsLocked] = useState(false);

  const isBusy = isPending || isLocked;
  const roleLabel = senderRole === "owner" ? "Property Owner" : "Stay Seeker";

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isBusy) return;

    setFormError(null);
    setFieldErrors({});
    setSuccessInfo(null);

    const check = validateCreateSupportTicketInput({
      category,
      subject,
      message,
    });

    if (!check.valid) {
      setFormError(check.message);
      setFieldErrors(check.fieldErrors);
      return;
    }

    setIsLocked(true);

    startTransition(async () => {
      try {
        const res = await createSupportTicketAction(check.data);
        if (!res.ok) {
          setIsLocked(false);
          setFormError(res.error.message);
          if (res.error.fieldErrors) {
            setFieldErrors(res.error.fieldErrors);
          }
          return;
        }

        setSuccessInfo({
          message: "Support request submitted! Opening your conversation...",
          ticketHref: res.data.redirectPath,
        });
        router.push(res.data.redirectPath);
        router.refresh();
      } catch {
        setIsLocked(false);
        setFormError(
          "Unable to submit your support request right now. Please try again."
        );
      }
    });
  };

  return (
    <Card id="support-request-form" className="scroll-mt-24 overflow-hidden">
      <CardHeader className="border-b border-border/70 bg-muted/30 px-5 py-4 sm:px-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="space-y-0.5">
            <h2 className="text-lg font-bold text-foreground">
              New Support Request
            </h2>
            <p className="text-xs text-muted-foreground sm:text-sm">
              Account:{" "}
              <span className="font-semibold text-foreground">
                {displayName}
              </span>{" "}
              · {roleLabel} ({email})
            </p>
          </div>
          <Button asChild variant="outline" size="sm" className="shrink-0">
            <Link href={mySupportHref}>My Support Requests</Link>
          </Button>
        </div>
      </CardHeader>

      <CardContent className="p-5 sm:p-6">
        <form
          onSubmit={handleSubmit}
          aria-busy={isBusy}
          className="space-y-5"
          noValidate
        >
          <input type="hidden" name="category" value={category} />

          {formError ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-900"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-red-700"
                aria-hidden="true"
              />
              <span>{formError}</span>
            </div>
          ) : null}

          {successInfo ? (
            <div
              role="status"
              aria-live="polite"
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900"
            >
              <span className="flex items-center gap-2">
                <CheckCircle2
                  className="h-4 w-4 shrink-0 text-emerald-700"
                  aria-hidden="true"
                />
                <span>{successInfo.message}</span>
              </span>
              <Link
                href={successInfo.ticketHref}
                className="font-semibold text-primary underline underline-offset-2"
              >
                Open ticket
              </Link>
            </div>
          ) : null}

          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span
                id="support-category-label"
                className="text-sm font-semibold text-foreground"
              >
                Select Support Category
              </span>
              <span className="text-xs font-medium text-primary">
                {SUPPORT_CATEGORY_META[category].label}
              </span>
            </div>

            <div
              role="radiogroup"
              aria-labelledby="support-category-label"
              aria-describedby={
                fieldErrors.category ? "support-category-error" : undefined
              }
              className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3"
            >
              {SUPPORT_CATEGORIES.map((cat) => {
                const meta = SUPPORT_CATEGORY_META[cat];
                const Icon = CATEGORY_ICONS[cat];
                const isSelected = category === cat;

                return (
                  <button
                    key={cat}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    disabled={isBusy}
                    onClick={() => {
                      setCategory(cat);
                      if (fieldErrors.category) {
                        setFieldErrors((prev) => ({ ...prev, category: "" }));
                      }
                    }}
                    className={cn(
                      "group relative flex items-start gap-2.5 rounded-xl border p-3 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer",
                      isSelected
                        ? "border-primary bg-secondary/75 shadow-2xs ring-1 ring-primary/25"
                        : "border-border bg-card hover:border-primary/40 hover:bg-muted/40"
                    )}
                  >
                    <span
                      className={cn(
                        "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors",
                        isSelected
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground group-hover:text-primary"
                      )}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-bold text-foreground sm:text-sm">
                          {meta.label}
                        </span>
                        {isSelected ? (
                          <Check
                            className="h-3.5 w-3.5 shrink-0 text-primary"
                            aria-hidden="true"
                          />
                        ) : null}
                      </span>
                      <span className="mt-0.5 line-clamp-2 block text-[11px] leading-snug text-muted-foreground">
                        {meta.description}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            {fieldErrors.category ? (
              <p
                id="support-category-error"
                role="alert"
                className="text-xs font-medium text-red-700"
              >
                {fieldErrors.category}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="support-subject"
                className="text-sm font-semibold text-foreground"
              >
                Subject
              </label>
              <span className="text-xs text-muted-foreground tabular-nums">
                {subject.trim().length} / {MAX_SUPPORT_SUBJECT_LENGTH}
              </span>
            </div>
            <input
              id="support-subject"
              name="subject"
              type="text"
              required
              minLength={5}
              maxLength={MAX_SUPPORT_SUBJECT_LENGTH}
              disabled={isBusy}
              value={subject}
              onChange={(event) => {
                setSubject(event.target.value);
                if (fieldErrors.subject) {
                  setFieldErrors((prev) => ({ ...prev, subject: "" }));
                }
              }}
              aria-invalid={Boolean(fieldErrors.subject)}
              aria-describedby={
                fieldErrors.subject ? "support-subject-error" : undefined
              }
              placeholder={
                senderRole === "owner"
                  ? "e.g., Verification document format question"
                  : "e.g., Need help updating my account details"
              }
              className="h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm text-foreground transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
            />
            {fieldErrors.subject ? (
              <p
                id="support-subject-error"
                role="alert"
                className="text-xs font-medium text-red-700"
              >
                {fieldErrors.subject}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="support-message"
                className="text-sm font-semibold text-foreground"
              >
                Message
              </label>
              <span className="text-xs text-muted-foreground tabular-nums">
                {message.trim().length} / {MAX_SUPPORT_MESSAGE_LENGTH}
              </span>
            </div>
            <textarea
              id="support-message"
              name="message"
              required
              rows={4}
              maxLength={MAX_SUPPORT_MESSAGE_LENGTH}
              disabled={isBusy}
              value={message}
              onChange={(event) => {
                setMessage(event.target.value);
                if (fieldErrors.message) {
                  setFieldErrors((prev) => ({ ...prev, message: "" }));
                }
              }}
              aria-invalid={Boolean(fieldErrors.message)}
              aria-describedby={
                fieldErrors.message ? "support-message-error" : undefined
              }
              placeholder="Explain your question or issue clearly. Do not include passwords or payment credentials."
              className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
            />
            {fieldErrors.message ? (
              <p
                id="support-message-error"
                role="alert"
                className="text-xs font-medium text-red-700"
              >
                {fieldErrors.message}
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
            <p className="text-xs text-muted-foreground">
              Replies appear directly in your HostelHelp Support inbox.
            </p>
            <Button type="submit" disabled={isBusy} aria-busy={isBusy}>
              {isBusy ? (
                <>
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                  <span>Submitting...</span>
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" aria-hidden="true" />
                  <span>Submit Support Request</span>
                </>
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
