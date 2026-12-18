"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { buildDashboardQuickSearchUrl } from "@/lib/seeker/dashboard";

export function DashboardQuickSearch() {
  const router = useRouter();
  const [query, setQuery] = useState("");

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    router.push(buildDashboardQuickSearchUrl(query));
  };

  return (
    <form onSubmit={submit} role="search" className="relative w-full">
      <label htmlFor="dashboard-quick-search" className="sr-only">
        Search stays, colleges or areas
      </label>
      <Search
        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <input
        id="dashboard-quick-search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        maxLength={80}
        placeholder="Search stays, colleges or areas"
        className="h-11 w-full rounded-xl border border-input bg-background pl-9 pr-10 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
      {query ? (
        <button
          type="button"
          onClick={() => setQuery("")}
          aria-label="Clear dashboard search"
          className="absolute right-1.5 top-1/2 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      ) : null}
    </form>
  );
}
