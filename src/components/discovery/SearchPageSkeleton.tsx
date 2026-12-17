function SearchCardSkeleton() {
  return (
    <div className="flex w-full min-w-0 max-w-[390px] flex-[1_1_300px] flex-col overflow-hidden rounded-2xl border border-border bg-card">
      <div className="aspect-[16/10] max-h-[210px] animate-pulse bg-muted" />
      <div className="space-y-3 p-4">
        <div className="h-5 w-3/4 animate-pulse rounded bg-muted" />
        <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
        <div className="h-7 w-2/3 animate-pulse rounded bg-muted" />
        <div className="flex gap-2">
          <div className="h-6 w-20 animate-pulse rounded bg-muted" />
          <div className="h-6 w-24 animate-pulse rounded bg-muted" />
        </div>
        <div className="h-10 animate-pulse rounded-lg bg-muted" />
      </div>
    </div>
  );
}

export function SearchPageSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      className="space-y-5"
    >
      <span className="sr-only">Loading search results</span>
      <div className="grid animate-pulse gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.7fr_auto]">
        <div className="h-11 rounded-lg bg-muted" />
        <div className="h-11 rounded-lg bg-muted" />
        <div className="h-11 rounded-lg bg-muted" />
        <div className="h-11 rounded-lg bg-muted" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="hidden space-y-4 rounded-2xl border border-border bg-card p-5 lg:block">
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="h-12 animate-pulse rounded-lg bg-muted" />
          ))}
        </aside>
        <div className="space-y-4">
          <div className="h-20 animate-pulse rounded-2xl border border-border bg-card" />
          <div className="flex flex-wrap items-stretch justify-center gap-4">
            {Array.from({ length: 6 }, (_, index) => (
              <SearchCardSkeleton key={index} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
