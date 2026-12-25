"use client";

import { CaptchaChallenge } from "./CaptchaChallenge";
import { useActionState, useRef, useState, useTransition } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  LogIn,
} from "lucide-react";
import {
  loginAction,
  resendVerificationEmailAction,
  type AuthActionState,
} from "@/app/auth/actions";
import { Button } from "@/components/ui/button";
import { AuthPasswordField } from "@/components/auth/AuthPasswordField";
import { LOGIN_PASSWORD_MIN_LENGTH, meetsLoginPasswordMinimum } from "@/lib/auth/password-policy";

interface LoginFormProps {
  nextPath?: string;
  initialError?: string;
  initialMessage?: string;
}

const INITIAL_STATE: AuthActionState = { status: "idle" };

/**
 * Email-and-password sign-in form backed by the loginAction Server Action.
 */
export function LoginForm({
  nextPath,
  initialError,
  initialMessage,
}: LoginFormProps) {
  const [state, formAction, isPending] = useActionState(
    loginAction,
    INITIAL_STATE
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [clientError, setClientError] = useState<string | null>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const [resendState, setResendState] =
    useState<AuthActionState>(INITIAL_STATE);
  const [isResending, startResendTransition] = useTransition();

  const errorBanner =
    clientError ??
    (state.status === "error" ? state.message : undefined) ??
    initialError;

  const canResendVerification = Boolean(
    errorBanner &&
      errorBanner.toLowerCase().includes("confirm your email") &&
      email.trim().includes("@")
  );

  const handleResendVerification = () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) return;
    startResendTransition(async () => {
      const payload = new FormData();
      payload.set("email", trimmedEmail);
      if (nextPath) {
        payload.set("next", nextPath);
      }
      const nextState = await resendVerificationEmailAction(
        INITIAL_STATE,
        payload
      );
      setResendState(nextState);
    });
  };

  const successBanner =
    initialMessage === "signed_out"
      ? "You have been signed out safely."
      : initialMessage === "password_updated"
        ? "Your password has been updated. Please sign in with your new password."
        : state.status === "success"
          ? state.message
          : undefined;

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    const trimmedEmail = email.trim();

    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      event.preventDefault();
      setClientError("Please enter a valid email address.");
      requestAnimationFrame(() => emailRef.current?.focus());
      return;
    }
    if (!meetsLoginPasswordMinimum(password)) {
      event.preventDefault();
      setClientError(`Password must be at least ${LOGIN_PASSWORD_MIN_LENGTH} characters.`);
      requestAnimationFrame(() => passwordRef.current?.focus());
      return;
    }
    setClientError(null);
  };

  return (
    <form action={formAction} onSubmit={handleSubmit} className="space-y-3">
      {nextPath ? <input type="hidden" name="next" value={nextPath} /> : null}

      {errorBanner ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
          <div className="space-y-2">
            <p>{errorBanner}</p>
            {canResendVerification ? (
              <button
                type="button"
                onClick={handleResendVerification}
                disabled={isResending}
                className="text-xs font-semibold text-red-950 underline underline-offset-2 hover:text-red-700 disabled:opacity-60 cursor-pointer"
              >
                {isResending
                  ? "Sending verification email..."
                  : "Resend verification email"}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {resendState.status === "error" && resendState.message ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
          <span>{resendState.message}</span>
        </div>
      ) : null}

      {resendState.status === "success" && resendState.message ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm text-emerald-900"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
          <span>{resendState.message}</span>
        </div>
      ) : null}

      {!errorBanner && successBanner ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm text-emerald-900"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
          <span>{successBanner}</span>
        </div>
      ) : null}

      <div>
        <label
          htmlFor="login-email"
          className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
        >
          Email Address
        </label>
        <input
          ref={emailRef}
          id="login-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="you@example.com"
          className="h-12 w-full rounded-xl border border-input bg-background px-3.5 text-base text-foreground placeholder:text-muted-foreground/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-11 sm:text-sm"
        />
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-end">
          <Link
            href="/forgot-password"
            className="text-xs font-semibold text-primary hover:underline"
          >
            Forgot password?
          </Link>
        </div>
        <AuthPasswordField
          id="login-password"
          name="password"
          label="Password"
          value={password}
          onChange={(value) => {
            setPassword(value);
            if (clientError) setClientError(null);
          }}
          inputRef={passwordRef}
        />
      </div>

      <CaptchaChallenge pending={isPending} />
      <Button type="submit" disabled={isPending} className="h-11 w-full">
        {isPending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Signing in...</span>
          </>
        ) : (
          <>
            <LogIn className="h-4 w-4" aria-hidden="true" />
            <span>Sign In</span>
          </>
        )}
      </Button>

      <p className="pt-2 text-center text-sm text-muted-foreground">
        New to HostelHelp?{" "}
        <Link
          href="/register"
          className="font-semibold text-primary hover:underline"
        >
          Create an account
        </Link>
      </p>
    </form>
  );
}
