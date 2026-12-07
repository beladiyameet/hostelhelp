export default function AdminPropertyDetailLoading() {
  return (
    <div className="min-h-screen bg-background p-6 lg:pl-72">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="h-24 animate-pulse rounded-2xl border border-border bg-card" />
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="h-96 animate-pulse rounded-2xl border border-border bg-card lg:col-span-2" />
          <div className="h-80 animate-pulse rounded-2xl border border-border bg-card" />
        </div>
      </div>
    </div>
  );
}
