export default function PropertyDetailRouteLoading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="h-6 w-48 animate-pulse rounded bg-muted" />
      <div className="mt-6 h-28 animate-pulse rounded-2xl border border-border bg-card" />
      <div className="mt-6 h-10 animate-pulse rounded-xl border border-border bg-card" />
      <div className="mt-6 grid gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <div className="aspect-[16/9] animate-pulse rounded-2xl border border-border bg-card" />
          <div className="h-24 animate-pulse rounded-2xl border border-border bg-card" />
          <div className="h-64 animate-pulse rounded-2xl border border-border bg-card" />
        </div>
        <div className="h-96 animate-pulse rounded-2xl border border-border bg-card lg:col-span-4" />
      </div>
    </div>
  );
}
