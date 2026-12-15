import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";

interface PortalPageHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  backHref?: string;
  backLabel?: string;
  actions?: React.ReactNode;
  className?: string;
}

/**
 * Shared responsive header block aligning eyebrow, H1 title, subtitle, back link,
 * and action controls consistently across Seeker, Owner, and Support portals.
 */
export function PortalPageHeader({
  eyebrow,
  title,
  description,
  backHref,
  backLabel,
  actions,
  className,
}: PortalPageHeaderProps) {
  return (
    <div className={cn("space-y-4", className)}>
      {backHref && backLabel ? (
        <Link
          href={backHref}
          className="inline-flex min-h-9 max-w-full items-center gap-2 rounded-(--radius-control) text-operational font-medium text-muted-foreground hover:text-foreground hover:underline focus-visible:hh-keyboard-focus"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="wrap-break-word">{backLabel}</span>
        </Link>
      ) : null}

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:flex-wrap sm:items-end">
        <div className="min-w-0 space-y-2 sm:flex-[1_1_20rem]">
          {eyebrow ? <p className="hh-page-eyebrow">{eyebrow}</p> : null}
          <h1 className="hh-page-title wrap-break-word">{title}</h1>
          {description ? (
            <p className="hh-page-subtitle max-w-2xl wrap-break-word">{description}</p>
          ) : null}
        </div>

        {actions ? (
          <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
            {actions}
          </div>
        ) : null}
      </div>
    </div>
  );
}
