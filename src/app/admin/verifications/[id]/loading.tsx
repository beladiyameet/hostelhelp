export default function VerificationDetailLoading() {
  return (
    <div className="min-h-screen bg-background lg:pl-64">
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <div className="h-20 animate-pulse rounded-2xl border border-border bg-card" />
        <div className="h-16 animate-pulse rounded-2xl border border-border bg-card" />
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <div className="h-64 animate-pulse rounded-2xl border border-border bg-card" />
            <div className="h-72 animate-pulse rounded-2xl border border-border bg-card" />
          </div>
          <div className="space-y-6 lg:col-span-5">
            <div className="h-48 animate-pulse rounded-2xl border border-border bg-card" />
            <div className="h-96 animate-pulse rounded-2xl border border-border bg-card" />
          </div>
        </div>
      </div>
    </div>
  );
}
