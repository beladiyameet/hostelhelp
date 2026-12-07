export default function SearchRouteLoading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="h-28 animate-pulse rounded-2xl border border-border bg-card" />
      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <div className="hidden h-[520px] animate-pulse rounded-2xl border border-border bg-card lg:col-span-4 lg:block xl:col-span-3" />
        <div className="space-y-6 lg:col-span-8 xl:col-span-9">
          <div className="h-20 animate-pulse rounded-2xl border border-border bg-card" />
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div
                key={index}
                className="h-96 animate-pulse rounded-2xl border border-border bg-card"
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
