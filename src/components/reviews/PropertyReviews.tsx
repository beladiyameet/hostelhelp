import Link from "next/link";
import { Star } from "lucide-react";
import { getPropertyReviews, type RatingSummary } from "@/lib/reviews/data";
import { MAX_REVIEW_PAGE, REVIEW_PAGE_SIZE } from "@/lib/reviews/validation";
import { ReviewForm } from "./ReviewForm";

export function ListingRating({ summary }: { summary: RatingSummary | null | undefined }) {
  if (summary === undefined) return null;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
      <Star className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
      {summary ? <>{summary.average.toFixed(1)} / 5 ({summary.review_count} {summary.review_count === 1 ? "review" : "reviews"})</> : "No reviews yet"}
    </span>
  );
}

export async function PropertyReviews({ propertyId, page, returnPath, canReport }: {
  propertyId: string;
  page: number;
  returnPath: string;
  canReport: boolean;
}) {
  const result = await getPropertyReviews(propertyId, page);
  const href = (next: number) => "?reviewPage=" + next + "&from=" + encodeURIComponent(returnPath) + "#property-reviews";
  return (
    <section id="property-reviews" aria-labelledby="property-reviews-heading" className="hh-shell-container scroll-mt-24 pb-6">
      <div className="space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-6">
        <h2 id="property-reviews-heading" className="text-xl font-bold">Ratings &amp; reviews</h2>
        <p className="text-sm text-muted-foreground">Reviewers confirm they attended a scheduled visit. HostelHelp does not verify whether they stayed at the property.</p>
        {result.status !== "ready" ? (
          <p role="status" className="text-sm text-muted-foreground">{result.status === "unavailable" ? "Reviews are pending activation." : "Unable to load reviews right now."}</p>
        ) : result.data.summary === null ? (
          <ListingRating summary={null} />
        ) : (
          <>
            <ListingRating summary={result.data.summary} />
            <ul className="max-w-sm space-y-1.5 text-sm" aria-label="Rating distribution">
              {[5, 4, 3, 2, 1].map((stars) => {
                const count = result.data.summary!.distribution[stars - 1];
                return (
                  <li key={stars} className="grid grid-cols-[4rem_1fr_2rem] items-center gap-2">
                    <span>{stars} {stars === 1 ? "star" : "stars"}</span>
                    <progress className="h-2 w-full accent-primary" aria-label={stars + " star reviews"} max={result.data.summary!.review_count} value={count} />
                    <span className="text-end tabular-nums">{count}</span>
                  </li>
                );
              })}
            </ul>
            {result.data.items.length === 0 && <p className="text-sm text-muted-foreground">No reviews on this page.</p>}
            <ul className="divide-y divide-border">
              {result.data.items.map((review) => (
                <li key={review.id} className="space-y-2 py-4">
                  <p className="flex flex-wrap gap-x-3 gap-y-1 text-sm font-semibold">
                    <span>HostelHelp seeker</span><span>{review.rating} / 5 stars</span>
                    <span className="font-normal text-muted-foreground">Visit-based review</span>
                  </p>
                  <p className="whitespace-pre-wrap wrap-anywhere text-sm">{review.body}</p>
                  {review.reply && (
                    <div className="rounded-lg bg-muted p-3 text-sm">
                      <p className="font-semibold">Property owner reply</p>
                      <p className="mt-1 whitespace-pre-wrap wrap-anywhere">{review.reply}</p>
                    </div>
                  )}
                  {canReport && (
                    <details className="max-w-sm text-sm">
                      <summary className="cursor-pointer rounded-sm py-2 text-primary focus-visible:hh-keyboard-focus">Report review</summary>
                      <ReviewForm operation="report" target={review.id} />
                    </details>
                  )}
                </li>
              ))}
            </ul>
            <nav aria-label="Review pages" className="flex gap-4 text-sm font-semibold text-primary">
              {page > 1 && <Link className="rounded-sm py-2 focus-visible:hh-keyboard-focus" href={href(page - 1)}>Previous reviews</Link>}
              {page < MAX_REVIEW_PAGE && page * REVIEW_PAGE_SIZE < result.data.summary.review_count && (
                <Link className="rounded-sm py-2 focus-visible:hh-keyboard-focus" href={href(page + 1)}>More reviews</Link>
              )}
            </nav>
          </>
        )}
      </div>
    </section>
  );
}
