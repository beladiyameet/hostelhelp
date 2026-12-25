import Link from "next/link";
import { getPortalReviews, type PortalReview } from "@/lib/reviews/data";
import { MAX_REVIEW_PAGE, REVIEW_PORTAL_PAGE_SIZE, REVIEW_QUEUES, REVIEW_REPORT_CATEGORIES, type ReviewQueue } from "@/lib/reviews/validation";
import { ListingRating } from "./PropertyReviews";
import { ReviewForm } from "./ReviewForm";

const panel = "space-y-3 rounded-xl border border-border bg-card p-4 sm:p-5";
const summaryClass = "cursor-pointer rounded-sm py-2 text-sm font-semibold text-primary focus-visible:hh-keyboard-focus";

function ModerationForms({ review }: { review: PortalReview }) {
  return (
    <>
      <ReviewForm operation="moderate_review" target={review.id} status={review.status} expectedRevision={review.revision} />
      {review.reply_status && (
        <details>
          <summary className={summaryClass}>Moderate reply</summary>
          <ReviewForm operation="moderate_reply" target={review.id} status={review.reply_status} expectedRevision={review.reply_revision ?? undefined} />
        </details>
      )}
      {review.reports?.map((report) => (
        <details key={report.id} className="border-t border-border">
          <summary className={summaryClass}>Report · {REVIEW_REPORT_CATEGORIES[report.category as keyof typeof REVIEW_REPORT_CATEGORIES] ?? report.category}</summary>
          <ReviewForm operation="resolve_report" target={report.id} />
        </details>
      ))}
    </>
  );
}

export async function PortalReviews({ role, page, queue = "all" }: {
  role: "seeker" | "owner" | "admin";
  page: number;
  queue?: ReviewQueue;
}) {
  const result = await getPortalReviews(queue, page);
  if (result.status !== "ready") {
    return <p role="status" className={panel}>{result.status === "unavailable" ? "Reviews haven’t been enabled on this deployment yet." : "Unable to load reviews right now."}</p>;
  }

  const { items, eligible } = result.data;
  const root = role === "seeker" ? "/dashboard/reviews" : role === "owner" ? "/owner/reviews" : "/admin/reviews";
  const href = (next: number) => root + "?page=" + next + (role === "admin" ? "&queue=" + queue : "");

  return (
    <div className="space-y-4">
      {role === "admin" && (
        <nav aria-label="Review moderation queues" className="flex flex-wrap gap-2">
          {Object.entries(REVIEW_QUEUES).map(([key, label]) => (
            <Link key={key} href={root + "?queue=" + key} aria-current={queue === key ? "page" : undefined}
              className={"rounded-lg px-3 py-2 text-sm font-semibold focus-visible:hh-keyboard-focus " + (queue === key ? "bg-secondary text-primary" : "bg-card hover:bg-muted")}>
              {label}
            </Link>
          ))}
        </nav>
      )}
      {role === "seeker" && eligible.length > 0 && (
        <section className={panel} aria-labelledby="eligible-visits-heading">
          <h2 className="font-semibold" id="eligible-visits-heading">Properties you can review</h2>
          {eligible.slice(0, REVIEW_PORTAL_PAGE_SIZE).map((property) => (
            <details key={property.property_id} className="border-t border-border">
              <summary className={summaryClass}>Write a review for {property.title}</summary>
              <ReviewForm operation="submit" target={property.property_id} />
            </details>
          ))}
        </section>
      )}
      {items.length === 0 && (
        <p className={panel}>
          {role === "seeker" ? "No reviews on this page. You can submit one review per property after an eligible confirmed or completed visit." :
            role === "owner" ? "No published reviews for your listings on this page." : "No reviews in this queue on this page."}
        </p>
      )}
      {items.slice(0, REVIEW_PORTAL_PAGE_SIZE).map((review) => (
        <article key={review.id} className={panel}>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="font-semibold wrap-anywhere">{review.title}</h2>
            <span className="text-sm text-muted-foreground">{review.rating} / 5 · {review.status}</span>
          </div>
          {role === "owner" && <ListingRating summary={review.summary} />}
          <p className="whitespace-pre-wrap wrap-anywhere text-sm">{review.body}</p>
          {review.reply && (
            <div className="rounded-lg bg-muted p-3 text-sm">
              <p className="font-medium">Owner reply{review.reply_status && " · " + review.reply_status}</p>
              <p className="mt-1 whitespace-pre-wrap wrap-anywhere">{review.reply}</p>
            </div>
          )}
          {role === "owner" && review.is_public && review.reply_status !== "hidden" && (
            <details>
              <summary className={summaryClass}>{review.reply ? "Edit reply" : "Write a reply"}</summary>
              <ReviewForm operation="reply" target={review.id} body={review.reply ?? undefined} />
            </details>
          )}
          {role === "seeker" && review.status !== "withdrawn" && (
            <>
              {review.status !== "hidden" && (
                <details>
                  <summary className={summaryClass}>Edit review</summary>
                  <ReviewForm operation="edit" target={review.id} rating={review.rating} body={review.body} />
                </details>
              )}
              <details>
                <summary className={summaryClass}>Withdraw review</summary>
                <ReviewForm operation="withdraw" target={review.id} />
              </details>
            </>
          )}
          {role === "admin" && <ModerationForms review={review} />}
          {review.history && review.history.length > 0 && (
            <details>
              <summary className={summaryClass}>Moderation history</summary>
              <ul className="space-y-2 text-sm">
                {review.history.map((entry, index) => (
                  <li key={entry.created_at + "-" + index}>
                    <p className="font-medium">{entry.subject} · {entry.decision}</p>
                    <p className="whitespace-pre-wrap wrap-anywhere">{entry.reason}</p>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </article>
      ))}
      <nav aria-label="Review pages" className="flex gap-4 text-sm font-semibold text-primary">
        {page > 1 && <Link href={href(page - 1)} className="rounded-sm py-2 focus-visible:hh-keyboard-focus">Previous page</Link>}
        {page < MAX_REVIEW_PAGE && (items.length > REVIEW_PORTAL_PAGE_SIZE || eligible.length > REVIEW_PORTAL_PAGE_SIZE) && (
          <Link href={href(page + 1)} className="rounded-sm py-2 focus-visible:hh-keyboard-focus">Next page</Link>
        )}
      </nav>
    </div>
  );
}
