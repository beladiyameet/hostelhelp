"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/session";
import { UUID_PATTERN } from "@/lib/discovery/constants";
import { createClient } from "@/lib/supabase/server";
import {
  isReviewOperation, parseReviewRating, parseReviewRevision, REVIEW_REPORT_CATEGORIES,
  STALE_MODERATION_MESSAGE, validateReviewText,
  type ReviewOperation,
} from "@/lib/reviews/validation";

export interface ReviewActionState {
  status: "idle" | "error" | "success";
  message: string;
}

export async function manageReviewAction(
  operation: ReviewOperation, target: string, _: ReviewActionState, form: FormData,
): Promise<ReviewActionState> {
  if (!isReviewOperation(operation) || typeof target !== "string" || !UUID_PATTERN.test(target)) {
    return { status: "error", message: "The review action is invalid." };
  }

  const user = await getCurrentUser();
  if (!user?.isActive) return { status: "error", message: "Sign in with an active account to continue." };

  const reviewText = operation === "submit" || operation === "edit";
  const moderation = operation === "moderate_review" || operation === "moderate_reply" || operation === "resolve_report";
  const rating = reviewText ? parseReviewRating(form.get("rating")) : null;
  const attended = reviewText && form.get("attended") === "yes";
  const choice = form.get("choice");
  const body = form.get("body");

  if (
    (reviewText || operation === "withdraw") && user.role !== "seeker"
    || operation === "reply" && user.role !== "owner"
    || moderation && user.role !== "admin"
  ) return { status: "error", message: "This account cannot perform that action." };

  if (reviewText && (!rating || !attended || !validateReviewText(body, 20, 1000))) {
    return { status: "error", message: "Select 1–5 stars, confirm attendance, and write 20–1,000 characters." };
  }
  if (operation === "reply" && !validateReviewText(body, 1, 500)) {
    return { status: "error", message: "Enter a reply of 1–500 characters." };
  }
  if (moderation && !validateReviewText(body, 5, 500)) {
    return { status: "error", message: "Enter a moderation reason of 5–500 characters." };
  }
  if (operation === "report" && (typeof choice !== "string" || !Object.hasOwn(REVIEW_REPORT_CATEGORIES, choice))) {
    return { status: "error", message: "Select a report category." };
  }

  const client = await createClient();
  const isVersionedModeration = operation === "moderate_review" || operation === "moderate_reply";
  const expectedRevision = isVersionedModeration ? parseReviewRevision(form.get("expectedRevision")) : null;

  let error: { code?: string; message?: string } | null = null;
  if (isVersionedModeration) {
    if (!expectedRevision) {
      return { status: "error", message: STALE_MODERATION_MESSAGE };
    }
    const v2 = await client.rpc("manage_property_review_v2", {
      p_operation: operation,
      p_target: target,
      p_rating: rating,
      p_body: typeof body === "string" ? body : null,
      p_choice: typeof choice === "string" ? choice : null,
      p_attended: attended,
      p_expected_revision: expectedRevision,
    });
    error = v2.error;
  } else {
    const res = await client.rpc("manage_property_review", {
      p_operation: operation,
      p_target: target,
      p_rating: rating,
      p_body: typeof body === "string" ? body : null,
      p_choice: typeof choice === "string" ? choice : null,
      p_attended: attended,
    });
    error = res.error;
  }

  if (error) {
    const message = error.code === "40001"
      ? STALE_MODERATION_MESSAGE
      : error.code === "23505"
      ? operation === "report" ? "You already have an open report for this review." : "A review already exists for this property."
      : error.code === "42501" && moderation ? "Confirm your recent admin authentication, then try again."
        : error.code === "42501" ? "This review or action is no longer available to your account."
          : error.code === "P0001" && operation === "report" ? "You have reached the review report limit. Try again later."
            : error.code === "PGRST202" ? "Review actions are pending database activation."
              : "We could not complete the action. Refresh the page and try again.";
    return { status: "error", message };
  }

  revalidatePath("/properties/[id]", "page");
  for (const path of ["/", "/search", "/dashboard/reviews", "/owner/reviews", "/admin/reviews", "/dashboard/notifications", "/owner/notifications"]) revalidatePath(path);
  return {
    status: "success",
    message: reviewText || operation === "reply" ? "Saved for moderation." : operation === "report" ? "Report sent privately." : "Action completed.",
  };
}
