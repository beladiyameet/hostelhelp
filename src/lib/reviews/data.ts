import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { ReviewQueue, ReviewStatus } from "@/lib/reviews/validation";

export interface RatingSummary {
  property_id: string;
  average: number;
  review_count: number;
  distribution: [number, number, number, number, number];
}

export interface PublicReview {
  id: string;
  rating: number;
  body: string;
  published_at: string;
  reply: string | null;
}

export interface PortalReview {
  id: string;
  property_id: string;
  title: string;
  rating: number;
  body: string;
  status: ReviewStatus;
  revision?: string;
  is_public: boolean;
  reply: string | null;
  reply_status: ReviewStatus | null;
  reply_revision?: string | null;
  summary: RatingSummary | null;
  reports: { id: string; category: string; created_at: string }[] | null;
  history: { subject: string; decision: string; reason: string; created_at: string }[] | null;
}

type ReviewResult<T> =
  | { status: "ready"; data: T }
  | { status: "unavailable" | "error"; data?: never };

function reviewReadFailure(code?: string) {
  return code === "PGRST202" || code === "42883" ? "unavailable" : "error";
}

export async function getPropertyReviews(id: string, page: number): Promise<ReviewResult<{ summary: RatingSummary | null; items: PublicReview[] }>> {
  const client = await createClient();
  const { data, error } = await client.rpc("list_public_property_reviews", { p_property: id, p_page: page });
  if (error) return { status: reviewReadFailure(error.code) };
  return { status: "ready", data };
}

export async function getPortalReviews(queue: ReviewQueue, page: number): Promise<ReviewResult<{
  items: PortalReview[];
  eligible: { property_id: string; title: string }[];
}>> {
  const client = await createClient();
  const { data, error } = await client.rpc("list_portal_property_reviews", { p_queue: queue, p_page: page });
  if (error) return { status: reviewReadFailure(error.code) };
  return { status: "ready", data };
}

export async function getListingRatings(ids: string[]): Promise<Map<string, RatingSummary> | null> {
  if (ids.length === 0) return new Map();
  const client = await createClient();
  const { data, error } = await client.rpc("list_property_rating_summaries", { p_ids: ids });
  if (error || !Array.isArray(data)) return null;
  return new Map((data as RatingSummary[]).map((summary) => [summary.property_id, summary]));
}
