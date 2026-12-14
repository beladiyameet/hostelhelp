export default function AdminPropertiesLoading() {
  return (
    <div className="min-h-screen bg-background">
      <div className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-border lg:bg-card lg:p-4">
        <div className="h-10 animate-pulse rounded-xl bg-muted" />
        <div className="mt-6 space-y-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={index}
              className="h-10 animate-pulse rounded-xl bg-muted/70"
            />
          ))}
        </div>
      </div>

      <div className="lg:pl-64">
        <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="h-20 animate-pulse rounded-2xl border border-border bg-card" />
          <div className="h-11 w-72 animate-pulse rounded-xl border border-border bg-card" />
          <div className="h-20 animate-pulse rounded-2xl border border-border bg-card" />
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="h-28 animate-pulse rounded-2xl border border-border bg-card"
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
