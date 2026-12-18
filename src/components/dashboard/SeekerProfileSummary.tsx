"use client";

import { ChevronDown, Pencil } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import type { SeekerEditableProfileData } from "@/lib/seeker/data";
import type { ProfileCompletionResult } from "@/lib/seeker/profile-completion";

export function SeekerProfileSummary({
  profile,
  profileCompletion,
  cityName,
  collegeName,
  open,
  onToggle,
  triggerRef,
}: {
  profile: SeekerEditableProfileData | null;
  profileCompletion: ProfileCompletionResult | null;
  cityName: string | null;
  collegeName: string | null;
  open: boolean;
  onToggle: () => void;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
}) {
  if (!profile) {
    return (
      <Card className="border-amber-200 bg-amber-50/70">
        <CardContent className="p-5 text-sm text-amber-900">
          Your profile could not be loaded. Please refresh and try again.
        </CardContent>
      </Card>
    );
  }
  const initials =
    profile.displayName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join("") || "H";

  return (
    <Card id="profile" className="min-w-0 border-primary/15 bg-gradient-to-br from-card to-violet-50/30">
      <CardContent className="flex min-w-0 flex-col gap-3 p-4 sm:p-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-primary">
          My profile
        </p>
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-sm font-bold text-primary-foreground shadow-sm" aria-hidden="true">
            {initials}
          </span>
          <div className="min-w-0">
            <p className="[overflow-wrap:anywhere] text-sm font-bold text-foreground">
              {profile.displayName}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {profile.userType === "student"
                ? "Student"
                : "Working Professional"}
            </p>
          </div>
        </div>
        {(cityName || collegeName) ? (
          <p className="flex min-w-0 flex-wrap gap-x-1.5 gap-y-1 text-xs text-muted-foreground [overflow-wrap:anywhere]">
            {cityName ? <span>{cityName}</span> : null}
            {cityName && collegeName ? <span>·</span> : null}
            {collegeName ? <span>{collegeName}</span> : null}
          </p>
        ) : null}
        {profileCompletion ? (
          <div className="w-full min-w-0 border-t border-border/70 pt-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-foreground">Profile completion</span>
              <span className="font-bold tabular-nums text-primary">{profileCompletion.score}%</span>
            </div>
            <progress
              value={profileCompletion.score}
              max={100}
              aria-label={`Profile completion ${profileCompletion.score}%`}
              className="mt-2 block h-2 w-full overflow-hidden rounded-full accent-primary"
            />
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              {profileCompletion.suggestion}
            </p>
          </div>
        ) : null}
        <button
          ref={triggerRef}
          type="button"
          aria-expanded={open}
          aria-controls="seeker-profile-editor"
          onClick={onToggle}
          className="inline-flex min-h-11 self-start scroll-mt-24 items-center gap-1.5 text-xs font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          {open ? "Close profile" : "Edit profile"}
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`}
            aria-hidden="true"
          />
        </button>
      </CardContent>
    </Card>
  );
}
