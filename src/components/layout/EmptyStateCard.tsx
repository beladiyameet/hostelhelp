import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface EmptyStateAction {
  label: string;
  href: string;
  variant?: "default" | "outline" | "secondary";
}

interface EmptyStateCardProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  primaryAction?: EmptyStateAction;
  secondaryAction?: EmptyStateAction;
  className?: string;
  "data-testid"?: string;
}

/**
 * Reusable HostelHelp empty state matching teal icon-well and dashed warm-neutral framing.
 */
export function EmptyStateCard({
  icon,
  title,
  description,
  primaryAction,
  secondaryAction,
  className,
  "data-testid": testId,
}: EmptyStateCardProps) {
  return (
    <Card
      data-testid={testId}
      className={cn("border-dashed border-border/90 bg-card", className)}
    >
      <CardContent className="flex flex-col items-center justify-center px-6 py-12 text-center sm:py-14">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary text-primary">
          {icon}
        </div>
        <h2 className="mt-4 text-lg font-bold text-foreground">{title}</h2>
        <p className="mt-1.5 max-w-md text-sm leading-relaxed text-muted-foreground">
          {description}
        </p>

        {primaryAction || secondaryAction ? (
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            {primaryAction ? (
              <Button asChild variant={primaryAction.variant ?? "default"}>
                <Link href={primaryAction.href}>{primaryAction.label}</Link>
              </Button>
            ) : null}
            {secondaryAction ? (
              <Button asChild variant={secondaryAction.variant ?? "outline"}>
                <Link href={secondaryAction.href}>{secondaryAction.label}</Link>
              </Button>
            ) : null}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
