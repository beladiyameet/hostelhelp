"use client";

import { CaptchaChallenge } from "./CaptchaChallenge";
import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  GraduationCap,
  Loader2,
  UserPlus,
} from "lucide-react";
import {
  registerAction,
  resendVerificationEmailAction,
  type AuthActionState,
} from "@/app/auth/actions";
import { Button } from "@/components/ui/button";
import { validateRegistrationInput } from "@/lib/auth/registration";
import { cn } from "@/lib/utils";
import { AuthPasswordField } from "@/components/auth/AuthPasswordField";

const INITIAL_STATE: AuthActionState = { status: "idle" };

/**
 * Seeker and Property Owner registration form enforcing schema-aligned role
 * and user_type options while excluding privileged Admin registration.
 */
export function RegisterForm() {
  const [state, formAction, isPending] = useActionState(
    registerAction,
    INITIAL_STATE
  );
  const [resendState, resendFormAction, isResending] = useActionState(
    resendVerificationEmailAction,
    INITIAL_STATE
  );
  const [role, setRole] = useState<"seeker" | "owner">("seeker");
  const [userType, setUserType] = useState<"student" | "working_professional">(
    "student"
  );
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [hostDisplayName, setHostDisplayName] = useState("");
  const [clientError, setClientError] = useState<string | null>(null);
  const [confirmTouched, setConfirmTouched] = useState(false);

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("hostelhelp-auth-role", {
        detail: { role },
      })
    );
  }, [role]);

  const errorBanner =
    clientError ?? (state.status === "error" ? state.message : undefined);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    const check = validateRegistrationInput({
      fullName,
      email,
      phone,
      password,
      confirmPassword,
      role,
      userType,
      hostDisplayName,
    });

    if (!check.valid) {
      event.preventDefault();
      setClientError(check.message);
      return;
    }

    setClientError(null);
  };

  if (state.status === "success") {
    const verificationEmail = state.submittedEmail ?? email;
    const verificationRole = state.submittedRole ?? role;

    return (
      <div className="space-y-4">
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm text-emerald-950"
        >
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
            aria-hidden="true"
          />
          <span>{state.message}</span>
        </div>

        {resendState.status === "error" && resendState.message ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-900"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-red-600"
              aria-hidden="true"
            />
            <span>{resendState.message}</span>
          </div>
        ) : null}

        {resendState.status === "success" && resendState.message ? (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm text-emerald-900"
          >
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
              aria-hidden="true"
            />
            <span>{resendState.message}</span>
          </div>
        ) : null}

        <div className="flex flex-col gap-2.5">
          <Button asChild className="h-11 w-full">
            <Link href="/login">Continue to Sign In</Link>
          </Button>
          {verificationEmail ? (
            <form action={resendFormAction}>
              <input type="hidden" name="email" value={verificationEmail} />
              <input type="hidden" name="role" value={verificationRole} />
              <Button
                type="submit"
                variant="outline"
                disabled={isResending}
                className="h-10 w-full"
              >
                {isResending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Sending verification link...</span>
                  </>
                ) : (
                  <span>Resend verification email</span>
                )}
              </Button>
            </form>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <form
      action={formAction}
      onSubmit={handleSubmit}
      className="space-y-2 [@media(min-width:64rem)_and_(max-height:720px)]:space-y-1.5 [@media(min-width:64rem)_and_(max-height:720px)]:[&_label[for]]:mb-1"
    >
      <input type="hidden" name="role" value={role} />
      {role === "seeker" ? (
        <input type="hidden" name="userType" value={userType} />
      ) : null}

      {errorBanner ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-900"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-red-600"
            aria-hidden="true"
          />
          <span>{errorBanner}</span>
        </div>
      ) : null}

      <fieldset>
        <legend className="mb-2 block text-xs font-semibold uppercase tracking-wide text-muted-foreground [@media(min-width:64rem)_and_(max-height:720px)]:mb-1">
          I want to register as
        </legend>
        <div className="grid grid-cols-1 gap-2.5 min-[380px]:grid-cols-2">
          {([
            {
              value: "seeker",
              label: "Stay Seeker",
              description: "Student or professional",
              Icon: GraduationCap,
            },
            {
              value: "owner",
              label: "Property Owner",
              description: "Hostel, PG or room host",
              Icon: Building2,
            },
          ] as const).map(({ value, label, description, Icon }) => (
            <label
              key={value}
              className={cn(
                "relative flex min-h-12 cursor-pointer items-start gap-2.5 rounded-xl border p-2 transition-colors focus-within:ring-2 focus-within:ring-ring [@media(min-width:64rem)_and_(max-height:720px)]:min-h-11 [@media(min-width:64rem)_and_(max-height:720px)]:items-center",
                role === value
                  ? "border-primary bg-secondary text-secondary-foreground"
                  : "border-border bg-background text-muted-foreground hover:bg-muted"
              )}
            >
              <input
                type="radio"
                name="roleSelector"
                value={value}
                checked={role === value}
                onChange={() => {
                  setRole(value);
                  if (clientError) setClientError(null);
                }}
                className="sr-only"
              />
              <Icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                  {label}
                  {role === value ? (
                    <CheckCircle2 className="h-4 w-4 text-primary" aria-hidden="true" />
                  ) : null}
                </span>
                <span className="mt-1 block break-words text-[11px] leading-tight [@media(min-width:64rem)_and_(max-height:720px)]:sr-only">
                  {description}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {role === "seeker" ? (
        <fieldset>
          <legend className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            I am a
          </legend>
          <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-2">
            {(
              [
                { value: "student", label: "Student" },
                {
                  value: "working_professional",
                  label: "Working Professional",
                },
              ] as const
            ).map((opt) => (
              <label
                key={opt.value}
                className={cn(
                  "flex min-h-9 cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 text-xs font-semibold transition-colors focus-within:ring-2 focus-within:ring-ring",
                  userType === opt.value
                    ? "border-primary bg-secondary text-secondary-foreground"
                    : "border-border bg-background text-muted-foreground hover:bg-muted"
                )}
              >
                <input
                  type="radio"
                  name="statusSelector"
                  value={opt.value}
                  checked={userType === opt.value}
                  onChange={() => setUserType(opt.value)}
                  className="sr-only"
                />
                {userType === opt.value ? (
                  <CheckCircle2 className="h-4 w-4 text-primary" aria-hidden="true" />
                ) : null}
                {opt.label}
              </label>
            ))}
          </div>
        </fieldset>
      ) : (
        <div>
          <label
            htmlFor="register-host-name"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
          >
            Host / Residency Brand Name (Optional)
          </label>
          <input
            id="register-host-name"
            name="hostDisplayName"
            type="text"
            minLength={2}
            value={hostDisplayName}
            onChange={(event) => setHostDisplayName(event.target.value)}
            placeholder="e.g. Scholars Residency Group"
            className="h-12 w-full rounded-xl border border-input bg-background px-3.5 text-base text-foreground placeholder:text-muted-foreground/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-11 sm:text-sm"
          />
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label
            htmlFor="register-full-name"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
          >
            Full Name
          </label>
          <input
            id="register-full-name"
            name="fullName"
            type="text"
            autoComplete="name"
            required
            minLength={2}
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            placeholder="Your full name"
            className="h-12 w-full rounded-xl border border-input bg-background px-3.5 text-base text-foreground placeholder:text-muted-foreground/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-11 sm:text-sm"
          />
        </div>
        <div>
          <label
            htmlFor="register-phone"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
          >
            Phone Number
          </label>
          <input
            id="register-phone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            required
            value={phone}
            onChange={(event) => {
              setPhone(event.target.value);
              if (clientError) setClientError(null);
            }}
            aria-describedby="register-phone-guidance"
            placeholder="e.g. +919876543210"
            className="h-12 w-full rounded-xl border border-input bg-background px-3.5 text-base text-foreground placeholder:text-muted-foreground/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-11 sm:text-sm"
          />
          <p id="register-phone-guidance" className="mt-1 text-[11px] text-muted-foreground">
            10–15 digits, optional leading +.
          </p>
        </div>
      </div>

      <div>
        <label
          htmlFor="register-email"
          className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
        >
          Email Address
        </label>
        <input
          id="register-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            if (clientError) setClientError(null);
          }}
          placeholder="you@example.com"
          className="h-12 w-full rounded-xl border border-input bg-background px-3.5 text-base text-foreground placeholder:text-muted-foreground/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-11 sm:text-sm"
        />
      </div>


      <div className="grid gap-3 sm:grid-cols-2">
        <AuthPasswordField
          id="register-password"
          name="password"
          label="Password"
          value={password}
          onChange={(value) => {
            setPassword(value);
            if (clientError) setClientError(null);
          }}
          autoComplete="new-password"
          placeholder="Minimum 6 characters"
          guidance={<p className="text-xs text-muted-foreground">{password.length < 6 ? "6 minimum. Aim for 12+ unique characters." : password.length < 12 ? "Longer is stronger. Aim for 12+ characters." : "Use a unique passphrase you don’t reuse."}</p>}
        />

        <AuthPasswordField
          id="register-confirm-password"
          name="confirmPassword"
          label="Confirm Password"
          value={confirmPassword}
          onChange={(value) => {
            setConfirmPassword(value);
            setConfirmTouched(true);
            if (clientError) setClientError(null);
          }}
          onBlur={() => setConfirmTouched(true)}
          autoComplete="new-password"
          placeholder="Re-enter password"
          guidance={
            confirmTouched && confirmPassword.length > 0 ? (
              <p
                role="status"
                className={
                  password === confirmPassword
                    ? "text-[11px] font-medium text-emerald-700"
                    : "text-[11px] font-medium text-red-700"
                }
              >
                {password === confirmPassword
                  ? "Passwords match"
                  : "Passwords do not match"}
              </p>
            ) : null
          }
        />
      </div>

      <p className="text-xs leading-relaxed text-muted-foreground [@media(min-width:64rem)_and_(max-height:720px)]:leading-normal">
        View the{" "}
        <Link href="/terms" className="font-semibold text-primary hover:underline">
          Terms
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="font-semibold text-primary hover:underline">
          Privacy Policy
        </Link>
        .
      </p>

      <CaptchaChallenge pending={isPending} />
      <Button type="submit" disabled={isPending} className="h-11 w-full">
        {isPending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Creating account...</span>
          </>
        ) : (
          <>
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            <span>
              {role === "owner"
                ? "Create owner account"
                : "Create seeker account"}
            </span>
          </>
        )}
      </Button>

      <p className="pt-2 text-center text-sm text-muted-foreground [@media(min-width:64rem)_and_(max-height:720px)]:pt-1">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-semibold text-primary hover:underline"
        >
          Sign in
        </Link>
      </p>
    </form>
  );
}
