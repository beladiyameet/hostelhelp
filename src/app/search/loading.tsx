import { SearchPageSkeleton } from "@/components/discovery/SearchPageSkeleton";

export default function SearchRouteLoading() {
  return (
    <main className="min-h-screen bg-background">
      <section className="border-b border-border/70 py-6 sm:py-7">
        <div className="mx-auto max-w-[1720px] px-4 sm:px-6 lg:px-8 2xl:px-10">
          <div className="h-3 w-24 animate-pulse rounded bg-muted" />
          <div className="mt-3 h-8 w-80 max-w-full animate-pulse rounded bg-muted" />
          <div className="mt-3 h-4 w-[34rem] max-w-full animate-pulse rounded bg-muted" />
        </div>
      </section>
      <section className="mx-auto max-w-[1720px] px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-8 2xl:px-10">
        <SearchPageSkeleton />
      </section>
    </main>
  );
}
