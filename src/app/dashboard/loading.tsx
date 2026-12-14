export default function SeekerDashboardLoading() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* Header skeleton matching SeekerPortalHeader */}
      <div className="border-b border-border/80 bg-card">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6">
            <div className="h-7 w-32 animate-pulse rounded-lg bg-muted" />
            <div className="hidden items-center gap-1.5 md:flex">
              {Array.from({ length: 5 }).map((_, index) => (
                <div
                  key={index}
                  className="h-9 w-24 animate-pulse rounded-lg bg-muted"
                />
              ))}
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="hidden h-7 w-28 animate-pulse rounded-full bg-muted sm:block" />
            <div className="h-11 w-11 animate-pulse rounded-lg bg-muted sm:h-8 sm:w-24" />
            <div className="h-11 w-11 animate-pulse rounded-lg bg-muted sm:h-8 sm:w-20" />
          </div>
        </div>
        <div className="flex items-center gap-1.5 overflow-x-hidden border-t border-border/60 px-4 py-2 md:hidden">
          {Array.from({ length: 5 }).map((_, index) => (
            <div
              key={index}
              className="h-11 w-24 shrink-0 animate-pulse rounded-lg bg-muted"
            />
          ))}
        </div>
      </div>

      {/* Main content skeleton matching SeekerDashboardContent */}
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="h-56 animate-pulse rounded-2xl border border-border bg-card" />

        <div className="grid gap-4 md:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              key={index}
              className="h-44 animate-pulse rounded-2xl border border-border bg-card"
            />
          ))}
        </div>

        <div className="h-80 animate-pulse rounded-2xl border border-border bg-card" />
      </main>
    </div>
  );
}
