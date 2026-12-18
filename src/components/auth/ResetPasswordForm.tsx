"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  KeyRound,
  Loader2,
} from "lucide-react";
import {
  updatePasswordAction,
  type AuthActionState,
} from "@/app/auth/actions";
import { validateNewPasswordInput } from "@/lib/auth/password-reset";
import { Button } from "@/components/ui/button";
import { AuthPasswordField } from "@/components/auth/AuthPasswordField";

const INITIAL_STATE: AuthActionState = { status: "idle" };

/**
 * Form for setting a new account password once a verified recovery session is active.
 */
export function ResetPasswordForm() {
  const [state, formAction, isPending] = useActionState(
    updatePasswordAction,
    INITIAL_STATE
  );
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [clientError, setClientError] = useState<string | null>(null);
  const [confirmTouched, setConfirmTouched] = useState(false);

  const errorBanner =
    clientError ?? (state.status === "error" ? state.message : undefined);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    const check = validateNewPasswordInput(password, confirmPassword);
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

      <AuthPasswordField
        id="reset-password-new"
        name="password"
        label="New Password"
        value={password}
        onChange={(value) => {
          setPassword(value);
          if (clientError) setClientError(null);
        }}
        autoComplete="new-password"
        maxLength={128}
        placeholder="Minimum 6 characters"
        guidance={<p className="text-xs text-muted-foreground">{password.length < 6 ? "6 minimum. Aim for 12+ unique characters." : password.length < 12 ? "Longer is stronger. Aim for 12+ characters." : "Use a unique passphrase you don’t reuse."}</p>}
      />

      <AuthPasswordField
        id="reset-password-confirm"
        name="confirmPassword"
        label="Confirm New Password"
        value={confirmPassword}
        onChange={(value) => {
          setConfirmPassword(value);
          setConfirmTouched(true);
          if (clientError) setClientError(null);
        }}
        onBlur={() => setConfirmTouched(true)}
        autoComplete="new-password"
        maxLength={128}
        placeholder="Re-enter your new password"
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

      <Button type="submit" disabled={isPending} className="h-11 w-full">
        {isPending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Updating password...</span>
          </>
        ) : (
          <>
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            <span>Update Password</span>
          </>
        )}
      </Button>

      <p className="pt-2 text-center text-sm text-muted-foreground">
        Need another reset email?{" "}
        <Link
          href="/forgot-password"
          className="font-semibold text-primary hover:underline"
        >
          Request a new link
        </Link>
      </p>
    </form>
  );
}
