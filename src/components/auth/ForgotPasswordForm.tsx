"use client";

import { CaptchaChallenge } from "./CaptchaChallenge";
import { useActionState, useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Loader2, Mail } from "lucide-react";
import {
  requestPasswordResetAction,
  type AuthActionState,
} from "@/app/auth/actions";
import { validateResetEmailInput } from "@/lib/auth/password-reset";
import { Button } from "@/components/ui/button";

const INITIAL_STATE: AuthActionState = { status: "idle" };

/**
 * Form that submits a password recovery request by email via Supabase Auth.
 */
export function ForgotPasswordForm() {
  const [state, formAction, isPending] = useActionState(
    requestPasswordResetAction,
    INITIAL_STATE
  );
  const [email, setEmail] = useState("");
  const [clientError, setClientError] = useState<string | null>(null);

  const errorBanner =
    clientError ?? (state.status === "error" ? state.message : undefined);
  const successBanner = state.status === "success" ? state.message : undefined;

  if (successBanner) {
    return (
      <div className="space-y-5">
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
            <div>
              <h2 className="text-base font-bold">Check your email</h2>
              <p className="mt-1 text-sm leading-relaxed">
                If an eligible account exists, follow the recovery link in your inbox.
                Check spam or junk folders too.
              </p>
            </div>
          </div>
        </div>
        <Button asChild className="h-11 w-full">
          <Link href="/login">Back to sign in</Link>
        </Button>
      </div>
    );
  }

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    if (isPending) {
      event.preventDefault();
      return;
    }

    const check = validateResetEmailInput(email);
    if (!check.ok) {
      event.preventDefault();
      setClientError(check.message);
      return;
    }

    setClientError(null);
  };

  return (
    <form
      action={formAction}
      onSubmit={handleSubmit}
      aria-busy={isPending}
      className="space-y-3"
      noValidate
    >
      {errorBanner ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs font-medium text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorBanner}</span>
        </div>
      ) : null}

      {successBanner ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs font-medium text-emerald-800"
        >
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0"
            aria-hidden="true"
          />
          <span>{successBanner}</span>
        </div>
      ) : null}

      <div>
        <label
          htmlFor="forgot-password-email"
          className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
        >
          Email Address
        </label>
        <input
          id="forgot-password-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          readOnly={isPending}
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (clientError) setClientError(null);
          }}
          placeholder="you@example.com"
          className="h-12 w-full rounded-xl border border-input bg-background px-3.5 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-11 sm:text-sm"
        />
      </div>

      <CaptchaChallenge pending={isPending} />
      <Button type="submit" disabled={isPending} className="h-11 w-full">
        {isPending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Sending reset link...</span>
          </>
        ) : (
          <>
            <Mail className="h-4 w-4" aria-hidden="true" />
            <span>Send Reset Link</span>
          </>
        )}
      </Button>

      <p className="pt-2 text-center text-sm text-muted-foreground">
        Remembered your password?{" "}
        <Link
          href="/login"
          className="font-semibold text-primary hover:underline"
        >
          Back to sign in
        </Link>
      </p>
    </form>
  );
}
