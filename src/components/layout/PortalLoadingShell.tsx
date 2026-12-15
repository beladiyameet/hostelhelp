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
      <p role="status" className="sr-only">Loading portal content…</p>

      {includeHeader ? (
        <header aria-hidden="true" className="border-b border-border bg-card">
          <div className="hh-shell-container flex h-16 items-center justify-between gap-4">
            <div className="flex items-center gap-6">
              <div className="h-7 w-32 hh-skeleton rounded-(--radius-control)" />
              <div className="hidden items-center gap-2 lg:flex">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div
                    key={index}
                    className="h-9 w-24 hh-skeleton rounded-(--radius-control)"
                  />
                ))}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-10 w-10 hh-skeleton rounded-(--radius-control)" />
              <div className="hidden h-10 w-36 hh-skeleton rounded-(--radius-control) lg:block" />
              <div className="h-11 w-11 hh-skeleton rounded-(--radius-control) lg:hidden" />
            </div>
          </div>
        </header>
      ) : null}

      <main
        aria-busy="true"
        className={cn(narrow ? "hh-portal-main-narrow" : "hh-portal-main")}
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:flex-wrap sm:items-end">
          <div className="min-w-0 space-y-2 sm:flex-[1_1_20rem]">
            <div className="h-4 w-28 hh-skeleton rounded-(--radius-control)" />
            <div className="h-9 w-56 max-w-full hh-skeleton rounded-(--radius-control)" />
            <div className="h-4 w-80 max-w-full hh-skeleton rounded-(--radius-control)" />
          </div>
          <div className="h-11 w-36 hh-skeleton rounded-(--radius-control)" />
        </div>

        {variant === "overview" ? (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {Array.from({ length: 5 }).map((_, index) => (
                <div
                  key={index}
                  className="h-28 rounded-(--radius-card) border border-border bg-card p-4"
                >
                  <div className="hh-skeleton h-3 w-20 rounded-(--radius-control)" />
                  <div className="hh-skeleton mt-4 h-6 w-12 rounded-(--radius-control)" />
                </div>
              ))}
            </div>
            <div className="h-44 rounded-(--radius-card) border border-border bg-card" />
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <div
                  key={index}
                  className="h-64 rounded-(--radius-card) border border-border bg-card"
                />
              ))}
            </div>
          </>
        ) : variant === "detail" ? (
          <>
            <div className="h-28 rounded-(--radius-card) border border-border bg-card" />
            <div className="h-96 rounded-(--radius-card) border border-border bg-card" />
          </>
        ) : variant === "form" ? (
          <div className="h-[460px] rounded-(--radius-card) border border-border bg-card" />
        ) : (
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, index) => (
              <div
                key={index}
                className="flex h-28 items-center gap-4 rounded-(--radius-card) border border-border bg-card p-4"
              >
                <div className="hh-skeleton h-12 w-12 shrink-0 rounded-(--radius-control)" />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="hh-skeleton h-4 w-48 max-w-full rounded-(--radius-control)" />
                  <div className="hh-skeleton h-3 w-32 max-w-full rounded-(--radius-control)" />
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
