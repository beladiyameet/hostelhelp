"use client";

import { useActionState, useId } from "react";
import { Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { manageReviewAction, type ReviewActionState } from "@/lib/reviews/actions";
import { getModerationOptions, REVIEW_REPORT_CATEGORIES, type ReviewOperation, type ReviewStatus } from "@/lib/reviews/validation";

type ReviewFormProps = {
  target: string;
  operation: ReviewOperation;
  rating?: number;
  body?: string;
  status?: ReviewStatus;
  expectedRevision?: string;
};

const field = "min-h-11 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus-visible:hh-keyboard-focus";
const labels: Record<ReviewOperation, string> = {
  submit: "Submit review", edit: "Save changes", withdraw: "Withdraw review", reply: "Submit reply",
  report: "Send report", moderate_review: "Save review decision", moderate_reply: "Save reply decision",
  resolve_report: "Resolve report",
};

export function ReviewForm({ target, operation, rating, body, status, expectedRevision }: ReviewFormProps) {
  const id = useId();
  const [state, dispatch, pending] = useActionState<ReviewActionState, FormData>(
    manageReviewAction.bind(null, operation, target),
    { status: "idle", message: "" },
  );
  const review = operation === "submit" || operation === "edit";
  const moderation = operation === "moderate_review" || operation === "moderate_reply";
  const reason = moderation || operation === "resolve_report";
  const options = status ? Object.entries(getModerationOptions(status)) : [];

  if (moderation && !options.length) return null;

  return (
    <form action={dispatch} className="space-y-3">
      {expectedRevision && (
        <input type="hidden" name="expectedRevision" value={expectedRevision} />
      )}
      {review && (
        <fieldset>
          <legend className="mb-1 text-sm font-medium">Rating</legend>
          <div className="flex flex-wrap gap-1">
            {[1, 2, 3, 4, 5].map((value) => (
              <label key={value} className="cursor-pointer">
                <input className="peer sr-only" type="radio" name="rating" value={value} defaultChecked={rating === value} required />
                <span className="flex min-h-10 items-center gap-1 rounded-lg border border-input px-2 text-sm peer-checked:border-primary peer-checked:bg-secondary peer-checked:font-semibold peer-focus-visible:hh-keyboard-focus">
                  <Star className="size-4" aria-hidden="true" /> {value}<span className="sr-only">{value === 1 ? " star" : " stars"}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {(review || operation === "reply" || reason) && (
        <div>
          <label htmlFor={id + "-body"} className="mb-1 block text-sm font-medium">
            {review ? "Written review (20–1,000 characters)" : reason ? "Moderation reason (5–500 characters)" : "Owner reply (up to 500 characters)"}
          </label>
          <textarea id={id + "-body"} name="body" rows={3} defaultValue={body} className={field} required />
        </div>
      )}
      {review && (
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="attended" value="yes" required className="mt-0.5 size-4 shrink-0 accent-primary" />
          I confirm that I attended the property visit.
        </label>
      )}
      {(operation === "report" || moderation) && (
        <div>
          <label htmlFor={id + "-choice"} className="mb-1 block text-sm font-medium">{moderation ? "Decision" : "Report category"}</label>
          <select name="choice" id={id + "-choice"} defaultValue="" required className={field}>
            <option value="" disabled>Select an option</option>
            {(moderation ? options : Object.entries(REVIEW_REPORT_CATEGORIES)).map(([value, label]) => (
              <option value={value} key={value}>{label}</option>
            ))}
          </select>
        </div>
      )}
      {operation === "withdraw" && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" required className="size-4 accent-primary" />
          Confirm withdrawal
        </label>
      )}
      <Button size="sm" type="submit" variant={operation === "withdraw" || operation === "report" ? "outline" : "default"} disabled={pending}>
        {pending ? "Saving…" : labels[operation]}
      </Button>
      {state.message && (
        <p role={state.status === "error" ? "alert" : "status"} className={state.status === "error" ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>
          {state.message}
        </p>
      )}
    </form>
  );
}
