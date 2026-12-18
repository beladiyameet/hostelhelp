"use client";

import { useState } from "react";
import { Copy } from "lucide-react";
import { Button } from "@/components/ui/button";

export function CopyRecordIdButton({
  recordId,
  label = "Copy record ID",
}: {
  recordId: string;
  label?: string;
}) {
  const [feedback, setFeedback] = useState("");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(recordId);
      setFeedback("ID copied");
    } catch {
      setFeedback("Copy unavailable");
    }
    window.setTimeout(() => setFeedback(""), 1800);
  };

  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      onClick={() => void copy()}
      aria-live="polite"
    >
      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{feedback || label}</span>
    </Button>
  );
}
