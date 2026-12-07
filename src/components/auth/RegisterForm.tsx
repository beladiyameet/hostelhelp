"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  Loader2,
  UserPlus,
} from "lucide-react";
import { registerAction, type AuthActionState } from "@/app/auth/actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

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
  const [role, setRole] = useState<"seeker" | "owner">("seeker");
  const [userType, setUserType] = useState<"student" | "working_professional">(
    "student"
  );
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [hostDisplayName, setHostDisplayName] = useState("");
  const [clientError, setClientError] = useState<string | null>(null);

  const errorBanner =
    clientError ?? (state.status === "error" ? state.message : undefined);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    const trimmedFullName = fullName.trim();
    const trimmedEmail = email.trim();
    const trimmedHostName = hostDisplayName.trim();

    if (trimmedFullName.length < 2) {
      event.preventDefault();
      setClientError("Full name must be at least 2 characters.");
      return;
    }
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      event.preventDefault();
      setClientError("Please enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      event.preventDefault();
      setClientError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      event.preventDefault();
      setClientError("Passwords do not match.");
      return;
    }
    if (
      role === "owner" &&
      trimmedHostName.length > 0 &&
      trimmedHostName.length < 2
    ) {
      event.preventDefault();
      setClientError(
        "Host display name must be at least 2 characters when provided."
      );
      return;
    }
    setClientError(null);
  };

  if (state.status === "success") {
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
        <Button asChild className="h-11 w-full">
          <Link href="/login">Continue to Sign In</Link>
        </Button>
      </div>
    );
  }

  return (
    <form action={formAction} onSubmit={handleSubmit} className="space-y-4">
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

      <div>
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          I want to register as
        </span>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              setRole("seeker");
              if (clientError) setClientError(null);
            }}
            className={cn(
              "flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-colors cursor-pointer",
              role === "seeker"
                ? "border-primary bg-secondary text-secondary-foreground"
                : "border-border bg-background text-muted-foreground hover:bg-muted"
            )}
          >
            <GraduationCap className="h-4 w-4 text-primary" aria-hidden="true" />
            <span className="text-sm font-semibold text-foreground">
              Stay Seeker
            </span>
            <span className="text-[11px] leading-tight">
              Student or professional
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setRole("owner");
              if (clientError) setClientError(null);
            }}
            className={cn(
              "flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-colors cursor-pointer",
              role === "owner"
                ? "border-primary bg-secondary text-secondary-foreground"
                : "border-border bg-background text-muted-foreground hover:bg-muted"
            )}
          >
            <Building2 className="h-4 w-4 text-primary" aria-hidden="true" />
            <span className="text-sm font-semibold text-foreground">
              Property Owner
            </span>
            <span className="text-[11px] leading-tight">
              Hostel, PG, or room host
            </span>
          </button>
        </div>
      </div>

      {role === "seeker" ? (
        <div>
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Current Status
          </span>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { value: "student", label: "Student" },
                {
                  value: "working_professional",
                  label: "Working Professional",
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setUserType(opt.value)}
                className={cn(
                  "h-10 rounded-xl border px-3 text-xs font-semibold transition-colors cursor-pointer",
                  userType === opt.value
                    ? "border-primary bg-secondary text-secondary-foreground"
                    : "border-border bg-background text-muted-foreground hover:bg-muted"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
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
            className="h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
      )}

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
          className="h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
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
          onChange={(event) => setEmail(event.target.value)}
          placeholder="you@example.com"
          className="h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label
            htmlFor="register-password"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
          >
            Password
          </label>
          <div className="relative">
            <input
              id="register-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={6}
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                if (clientError) setClientError(null);
              }}
              placeholder="Min. 6 characters"
              className="h-11 w-full rounded-xl border border-input bg-background pl-3.5 pr-10 text-sm text-foreground placeholder:text-muted-foreground/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:text-foreground cursor-pointer"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <div>
          <label
            htmlFor="register-confirm-password"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
          >
            Confirm Password
          </label>
          <input
            id="register-confirm-password"
            name="confirmPassword"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            minLength={6}
            value={confirmPassword}
            onChange={(event) => {
              setConfirmPassword(event.target.value);
              if (clientError) setClientError(null);
            }}
            placeholder="Re-enter password"
            className="h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
      </div>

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
              Create {role === "owner" ? "Owner" : "Seeker"} Account
            </span>
          </>
        )}
      </Button>

      <p className="pt-2 text-center text-sm text-muted-foreground">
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
