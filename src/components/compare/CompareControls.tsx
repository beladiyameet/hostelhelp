"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, GraduationCap, Share2, SlidersHorizontal } from "lucide-react";
import { buildCanonicalCompareUrl, buildComparePath } from "@/lib/discovery/compare";

export interface CompareCollegeOption {
  slug: string;
  label: string;
}

export function CompareControls({
  ids,
  colleges,
  selectedCollege,
  diffOnly,
  shareOrigin,
}: {
  ids: string[];
  colleges: CompareCollegeOption[];
  selectedCollege: string | null;
  diffOnly: boolean;
  shareOrigin: string;
}) {
  const router = useRouter();
  const [shareState, setShareState] = useState<"idle" | "copied" | "shared" | "error">("idle");

  function navigate(next: { college?: string | null; diffOnly?: boolean }) {
    const href = buildComparePath(ids, {
      college: next.college === undefined ? selectedCollege : next.college,
      diffOnly: next.diffOnly === undefined ? diffOnly : next.diffOnly,
    });
    router.replace(href, { scroll: false });
  }

  async function handleShare() {
    const origin = shareOrigin || (typeof window !== "undefined" ? window.location.origin : "");
    const url = buildCanonicalCompareUrl(origin, ids, selectedCollege);
    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({
          title: "Compare stays on HostelHelp",
          text: "Compare shortlisted hostels and PGs on HostelHelp.",
          url,
        });
        setShareState("shared");
      } else if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        setShareState("copied");
      } else {
        setShareState("error");
      }
      window.setTimeout(() => setShareState("idle"), 2500);
    } catch {
      try {
        if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(url);
          setShareState("copied");
          window.setTimeout(() => setShareState("idle"), 2500);
          return;
        }
      } catch {
        // Fall through to error status
      }
      setShareState("error");
      window.setTimeout(() => setShareState("idle"), 2500);
    }
  }

  return (
    <div className="hh-compare-toolbar">
      <div className="flex flex-wrap items-center gap-2.5">
        {colleges.length > 0 ? (
          <label className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border bg-card px-3 text-sm text-foreground focus-within:ring-2 focus-within:ring-ring">
            <GraduationCap className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span className="sr-only">Compare distance from college</span>
            <select
              value={selectedCollege ?? ""}
              onChange={(e) => navigate({ college: e.target.value || null })}
              className="max-w-[220px] bg-transparent text-sm font-medium text-foreground outline-none"
            >
              <option value="">Distance from college (optional)</option>
              {colleges.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        <label className="inline-flex min-h-10 cursor-pointer select-none items-center gap-2 rounded-xl border border-border bg-card px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-within:ring-2 focus-within:ring-ring">
          <input
            type="checkbox"
            checked={diffOnly}
            onChange={(e) => navigate({ diffOnly: e.target.checked })}
            className="h-4 w-4 accent-primary"
          />
          <SlidersHorizontal className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          <span>Show differences only</span>
        </label>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleShare}
          className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {shareState === "copied" || shareState === "shared" ? (
            <>
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>{shareState === "copied" ? "Link copied" : "Shared"}</span>
            </>
          ) : (
            <>
              <Share2 className="h-4 w-4" aria-hidden="true" />
              <span>Share comparison</span>
            </>
          )}
        </button>
        <span className="sr-only" aria-live="polite">
          {shareState === "copied"
            ? "Comparison link copied to clipboard."
            : shareState === "shared"
              ? "Comparison link shared."
              : shareState === "error"
                ? "Could not copy link automatically. Copy the URL from your browser address bar."
                : ""}
        </span>
      </div>
    </div>
  );
}
