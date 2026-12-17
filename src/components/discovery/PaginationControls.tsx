import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import {
  buildDiscoverySearchUrl,
  type DiscoverySearchFilters,
} from "@/lib/discovery/search-params";
import { cn } from "@/lib/utils";

interface PaginationControlsProps {
  filters: DiscoverySearchFilters;
  currentPage: number;
  totalPages: number;
  totalCount: number;
  pageSize: number;
}

function getVisiblePages(current: number, total: number): number[] {
  const start = Math.max(1, current - 2);
  const end = Math.min(total, current + 2);
  const pages: number[] = [];
  for (let page = start; page <= end; page += 1) pages.push(page);
  return pages;
}

function pageHref(filters: DiscoverySearchFilters, page: number): string {
  return `${buildDiscoverySearchUrl({ ...filters, page })}#search-results-heading`;
}

export function PaginationControls({
  filters,
  currentPage,
  totalPages,
  totalCount,
  pageSize,
}: PaginationControlsProps) {
  if (totalPages <= 1) return null;

  const startItem = Math.min(totalCount, (currentPage - 1) * pageSize + 1);
  const endItem = Math.min(totalCount, currentPage * pageSize);
  const visiblePages = getVisiblePages(currentPage, totalPages);

  return (
    <nav
      aria-label="Search results pages"
      className="mt-5 flex flex-col items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3 sm:flex-row"
    >
      <p className="text-center text-xs font-medium text-muted-foreground sm:text-left">
        Showing{" "}
        <span className="font-semibold text-foreground">
          {startItem}–{endItem}
        </span>{" "}
        of <span className="font-semibold text-foreground">{totalCount}</span>
        <span className="hidden sm:inline"> stays</span>
        <span className="sr-only sm:hidden"> stays</span>
      </p>

      <div className="flex items-center gap-1">
        {currentPage > 1 ? (
          <Link
            href={pageHref(filters, currentPage - 1)}
            aria-label="Go to previous results page"
            className="inline-flex h-11 items-center gap-1 rounded-xl border border-border bg-background px-3 text-xs font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Previous</span>
            <span className="sr-only sm:hidden">Previous</span>
          </Link>
        ) : (
          <span
            aria-disabled="true"
            className="inline-flex h-11 items-center gap-1 rounded-xl border border-border/60 bg-muted/40 px-3 text-xs font-semibold text-muted-foreground opacity-60"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Previous</span>
            <span className="sr-only sm:hidden">Previous</span>
          </span>
        )}

        <div className="flex items-center gap-1" aria-label="Page numbers">
          {visiblePages.map((page) => {
            const isCurrent = page === currentPage;
            const hideOnSmallScreens = Math.abs(page - currentPage) > 1;
            return isCurrent ? (
              <span
                key={page}
                aria-current="page"
                aria-label={`Current page, ${page}`}
                className="inline-flex h-11 w-10 items-center justify-center rounded-xl bg-primary text-xs font-semibold text-primary-foreground shadow-2xs"
              >
                {page}
              </span>
            ) : (
              <Link
                key={page}
                href={pageHref(filters, page)}
                aria-label={`Go to page ${page}`}
                className={cn(
                  "inline-flex h-11 w-10 items-center justify-center rounded-xl border border-border bg-background text-xs font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  hideOnSmallScreens && "hidden sm:inline-flex"
                )}
              >
                {page}
              </Link>
            );
          })}
        </div>

        {currentPage < totalPages ? (
          <Link
            href={pageHref(filters, currentPage + 1)}
            aria-label="Go to next results page"
            className="inline-flex h-11 items-center gap-1 rounded-xl border border-border bg-background px-3 text-xs font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="hidden sm:inline">Next</span>
            <span className="sr-only sm:hidden">Next</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        ) : (
          <span
            aria-disabled="true"
            className="inline-flex h-11 items-center gap-1 rounded-xl border border-border/60 bg-muted/40 px-3 text-xs font-semibold text-muted-foreground opacity-60"
          >
            <span className="hidden sm:inline">Next</span>
            <span className="sr-only sm:hidden">Next</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </span>
        )}
      </div>
    </nav>
  );
}
