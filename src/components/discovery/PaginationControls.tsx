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
  for (let p = start; p <= end; p += 1) {
    pages.push(p);
  }
  return pages;
}

/**
 * URL-preserving pagination controls for /search results.
 */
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
      aria-label="Search Results Pagination"
      className="mt-8 flex flex-col items-center justify-between gap-4 rounded-2xl border border-border bg-card px-4 py-3 sm:flex-row"
    >
      <p className="text-xs font-medium text-muted-foreground">
        Showing <span className="font-semibold text-foreground">{startItem}</span>
        –<span className="font-semibold text-foreground">{endItem}</span> of{" "}
        <span className="font-semibold text-foreground">{totalCount}</span>{" "}
        stays (Page {currentPage} of {totalPages})
      </p>

      <div className="flex items-center gap-1.5">
        {currentPage > 1 ? (
          <Link
            href={buildDiscoverySearchUrl({ ...filters, page: currentPage - 1 })}
            className="inline-flex h-9 items-center gap-1 rounded-xl border border-border bg-background px-3 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            <span>Previous</span>
          </Link>
        ) : (
          <span className="inline-flex h-9 items-center gap-1 rounded-xl border border-border/60 bg-muted/40 px-3 text-xs font-semibold text-muted-foreground opacity-60">
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            <span>Previous</span>
          </span>
        )}

        <div className="flex items-center gap-1">
          {visiblePages.map((pageNumber) => {
            const isCurrent = pageNumber === currentPage;
            return (
              <Link
                key={pageNumber}
                href={buildDiscoverySearchUrl({ ...filters, page: pageNumber })}
                aria-current={isCurrent ? "page" : undefined}
                className={cn(
                  "inline-flex h-9 w-9 items-center justify-center rounded-xl text-xs font-semibold transition-colors",
                  isCurrent
                    ? "bg-primary text-primary-foreground shadow-2xs"
                    : "border border-border bg-background text-foreground hover:bg-muted"
                )}
              >
                {pageNumber}
              </Link>
            );
          })}
        </div>

        {currentPage < totalPages ? (
          <Link
            href={buildDiscoverySearchUrl({ ...filters, page: currentPage + 1 })}
            className="inline-flex h-9 items-center gap-1 rounded-xl border border-border bg-background px-3 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
          >
            <span>Next</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        ) : (
          <span className="inline-flex h-9 items-center gap-1 rounded-xl border border-border/60 bg-muted/40 px-3 text-xs font-semibold text-muted-foreground opacity-60">
            <span>Next</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </span>
        )}
      </div>
    </nav>
  );
}
