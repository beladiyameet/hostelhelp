import { cn } from "@/lib/utils";

interface PortalLoadingShellProps {
  variant?: "overview" | "list" | "detail" | "form";
  narrow?: boolean;
  includeHeader?: boolean;
}

/**
 * Unified loading skeleton matching the single-row portal header (4 primary desktop
 * links + notification bell + account menu, compact mobile header) and aligned main widths.
 */
export function PortalLoadingShell({
  variant = "list",
  narrow = false,
  includeHeader = true,
}: PortalLoadingShellProps) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      {includeHeader ? (
        <header className="border-b border-border/80 bg-card">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-6">
              <div className="h-7 w-32 animate-pulse rounded-lg bg-muted" />
              <div className="hidden items-center gap-2 lg:flex">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div
                    key={index}
                    className="h-9 w-24 animate-pulse rounded-lg bg-muted"
                  />
                ))}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-10 w-10 animate-pulse rounded-xl bg-muted" />
              <div className="hidden h-10 w-36 animate-pulse rounded-xl bg-muted lg:block" />
              <div className="h-11 w-11 animate-pulse rounded-xl bg-muted lg:hidden" />
            </div>
          </div>
        </header>
      ) : null}

      <main
        className={cn(
          narrow ? "hh-portal-main-narrow" : "hh-portal-main"
        )}
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="space-y-2">
            <div className="h-4 w-28 animate-pulse rounded bg-muted" />
            <div className="h-8 w-56 animate-pulse rounded-xl bg-muted" />
            <div className="h-4 w-80 max-w-full animate-pulse rounded bg-muted" />
          </div>
          <div className="h-10 w-36 animate-pulse rounded-xl bg-muted" />
        </div>

        {variant === "overview" ? (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {Array.from({ length: 5 }).map((_, index) => (
                <div
                  key={index}
                  className="h-28 animate-pulse rounded-2xl border border-border bg-card"
                />
              ))}
            </div>
            <div className="h-44 animate-pulse rounded-2xl border border-border bg-card" />
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <div
                  key={index}
                  className="h-64 animate-pulse rounded-2xl border border-border bg-card"
                />
              ))}
            </div>
          </>
        ) : variant === "detail" ? (
          <>
            <div className="h-28 animate-pulse rounded-2xl border border-border bg-card" />
            <div className="h-96 animate-pulse rounded-2xl border border-border bg-card" />
          </>
        ) : variant === "form" ? (
          <div className="h-[460px] animate-pulse rounded-2xl border border-border bg-card" />
        ) : (
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, index) => (
              <div
                key={index}
                className="h-28 animate-pulse rounded-2xl border border-border bg-card"
              />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
