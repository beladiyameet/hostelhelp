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
    <div className={cn("space-y-3", className)}>
      {backHref && backLabel ? (
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 rounded-md text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{backLabel}</span>
        </Link>
      ) : null}

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="min-w-0 space-y-1">
          {eyebrow ? <p className="hh-page-eyebrow">{eyebrow}</p> : null}
          <h1 className="hh-page-title">{title}</h1>
          {description ? (
            <p className="hh-page-subtitle max-w-2xl">{description}</p>
          ) : null}
        </div>

        {actions ? (
          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            {actions}
          </div>
        ) : null}
      </div>
    </div>
  );
}
