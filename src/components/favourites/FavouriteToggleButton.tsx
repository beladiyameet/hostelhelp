"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Heart, Loader2, Trash2 } from "lucide-react";
import { toggleFavouriteAction } from "@/app/favourites/actions";
import { sanitizeFavouriteRedirectPath } from "@/lib/favourites/validation";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/types/accommodation";

interface FavouriteToggleButtonProps {
  propertyId: string;
  initialIsFavourited: boolean;
  viewerRole: UserRole | null;
  loginRedirectPath?: string;
  variant?: "icon" | "full";
  refreshOnToggle?: boolean;
  intentOverride?: "add" | "remove";
  labelOverride?: string;
}

/**
 * Interactive Seeker favourite button (or guest sign-in CTA) for listing cards,
 * detail pages, and saved-stays management.
 */
export function FavouriteToggleButton({
  propertyId,
  initialIsFavourited,
  viewerRole,
  loginRedirectPath,
  variant = "icon",
  refreshOnToggle = false,
  intentOverride,
  labelOverride,
}: FavouriteToggleButtonProps) {
  const router = useRouter();
  const [isFavourited, setIsFavourited] = useState(initialIsFavourited);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [isPending, startTransition] = useTransition();

  // Authenticated non-seekers (owners/admins) cannot save favourites.
  if (viewerRole !== null && viewerRole !== "seeker") {
    return null;
  }

  // Guests are routed cleanly through sign-in back to the current listing/search page.
  if (viewerRole === null) {
    const safeNext = sanitizeFavouriteRedirectPath(loginRedirectPath) ?? `/properties/${propertyId}`;
    const loginHref = `/login?next=${encodeURIComponent(safeNext)}`;

    if (variant === "full") {
      return (
        <Link
          href={loginHref}
          data-testid={`favourite-login-link-${propertyId}`}
          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 text-sm font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Heart className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          <span>Sign in to save stay</span>
        </Link>
      );
    }

    return (
      <Link
        href={loginHref}
        aria-label="Sign in to save stay to favourites"
        title="Sign in to save stay"
        data-testid={`favourite-login-link-${propertyId}`}
        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground transition-colors hover:border-primary/40 hover:bg-muted hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Heart className="h-4 w-4" aria-hidden="true" />
      </Link>
    );
  }

  const handleToggle = () => {
    if (isPending) return;
    setErrorMsg(null);
    setConfirmed(false);

    const previousState = isFavourited;
    const nextState = intentOverride === "remove" ? false : !previousState;
    setIsFavourited(nextState);

    startTransition(async () => {
      const result = await toggleFavouriteAction({
        propertyId,
        intent: intentOverride,
      });

      if (result.status === "error") {
        setIsFavourited(previousState);
        setErrorMsg(
          result.message ?? "Could not update favourites. Please try again."
        );
        return;
      }

      if (typeof result.isFavourited === "boolean") {
        setIsFavourited(result.isFavourited);
        setConfirmed(result.isFavourited !== previousState);
      }

      if (refreshOnToggle) {
        router.refresh();
      }
    });
  };

  if (variant === "full") {
    const activeLabel =
      labelOverride ??
      (intentOverride === "remove"
        ? "Remove from Favourites"
        : isFavourited
          ? "Saved to Favourites"
          : "Save to Favourites");

    return (
      <div className="space-y-1.5">
        <button
          type="button"
          onClick={handleToggle}
          disabled={isPending}
          aria-pressed={intentOverride === "remove" ? undefined : isFavourited}
          data-testid={`favourite-toggle-${propertyId}`}
          className={cn(
            "inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold motion-safe:transition-[color,background-color,border-color,transform,scale] motion-safe:active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
            intentOverride === "remove"
              ? "border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
              : isFavourited
                ? "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                : "border-border bg-background text-foreground hover:border-primary/40 hover:bg-muted"
          )}
        >
          {isPending ? (
            <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
          ) : intentOverride === "remove" ? (
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Heart
              className={cn(
                "h-4 w-4",
                confirmed && "hh-confirm-mark",
                isFavourited ? "fill-rose-600 text-rose-600" : "text-muted-foreground"
              )}
              aria-hidden="true"
            />
          )}
          <span>{isPending ? "Updating..." : activeLabel}</span>
        </button>

        {errorMsg ? (
          <p role="alert" className="text-xs font-medium text-red-700">
            {errorMsg}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={handleToggle}
        disabled={isPending}
        aria-pressed={isFavourited}
        aria-label={
          isFavourited ? "Remove stay from favourites" : "Save stay to favourites"
        }
        title={isFavourited ? "Remove from favourites" : "Save to favourites"}
        data-testid={`favourite-toggle-${propertyId}`}
        className={cn(
          "inline-flex h-10 w-10 items-center justify-center rounded-xl border motion-safe:transition-[color,background-color,border-color,transform,scale] motion-safe:active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
          isFavourited
            ? "border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100"
            : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:bg-muted hover:text-rose-600"
        )}
      >
        {isPending ? (
          <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
        ) : (
          <Heart
            className={cn("h-4 w-4", confirmed && "hh-confirm-mark", isFavourited && "fill-rose-600")}
            aria-hidden="true"
          />
        )}
      </button>

      {errorMsg ? (
        <p
          role="alert"
          className="mt-1 max-w-[140px] text-[11px] font-medium text-red-700"
        >
          {errorMsg}
        </p>
      ) : null}
    </div>
  );
}
