"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function CopySupportEmail({ email }: { email: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API may be unavailable; visible text remains selectable.
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-live="polite"
      className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5 text-success-foreground" aria-hidden="true" />
          <span className="text-success-foreground">Copied</span>
        </>
      ) : (
        <>
          <Copy className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          <span>Copy</span>
        </>
      )}
    </button>
  );
}
