"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { LOGIN_PASSWORD_MIN_LENGTH } from "@/lib/auth/password-policy";

interface AuthPasswordFieldProps {
  id: string;
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoComplete?: "current-password" | "new-password";
  required?: boolean;
  onBlur?: () => void;
  guidance?: React.ReactNode;
  errorId?: string;
  invalid?: boolean;
  inputRef?: React.RefObject<HTMLInputElement | null>;
}

export function AuthPasswordField({
  id,
  name,
  label,
  value,
  onChange,
  placeholder = "Enter your password",
  autoComplete = "current-password",
  required = true,
  onBlur,
  guidance,
  errorId,
  invalid = false,
  inputRef,
}: AuthPasswordFieldProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);

  const handleKeyModifier = (
    event: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (typeof event.getModifierState === "function") {
      setCapsLockOn(event.getModifierState("CapsLock"));
    }
  };

  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
      >
        {label}
      </label>
      <div className="relative">
        <input
          ref={inputRef}
          id={id}
          name={name}
          type={showPassword ? "text" : "password"}
          autoComplete={autoComplete}
          required={required}
          minLength={autoComplete === "current-password" ? LOGIN_PASSWORD_MIN_LENGTH : undefined}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={handleKeyModifier}
          onKeyUp={handleKeyModifier}
          onBlur={() => {
            setCapsLockOn(false);
            onBlur?.();
          }}
          aria-invalid={invalid || undefined}
          aria-describedby={
            [guidance ? `${id}-guidance` : null, errorId]
              .filter(Boolean)
              .join(" ") || undefined
          }
          placeholder={placeholder}
          className="h-12 w-full rounded-xl border border-input bg-background pl-3.5 pr-12 text-base text-foreground placeholder:text-muted-foreground/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-11 sm:text-sm"
        />
        <button
          type="button"
          onClick={() => setShowPassword((current) => !current)}
          aria-label={showPassword ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          className="absolute right-2.5 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {showPassword ? (
            <EyeOff className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Eye className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>
      {guidance ? (
        <div id={`${id}-guidance`} className="mt-1.5">
          {guidance}
        </div>
      ) : null}
      {capsLockOn ? (
        <p
          role="status"
          aria-live="polite"
          className="mt-1.5 text-xs font-medium text-amber-700"
        >
          Caps Lock is on
        </p>
      ) : null}
    </div>
  );
}
