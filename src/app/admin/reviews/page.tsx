import { Suspense } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { AdminShell } from "@/components/admin/AdminShell";
import { PortalLoadingShell } from "@/components/layout/PortalLoadingShell";
import { PortalReviews } from "@/components/reviews/PortalReviews";
import { requireRole } from "@/lib/auth/session";
import { readReviewPage, readReviewQueue } from "@/lib/reviews/validation";

type Props = { searchParams: Promise<{ page?: string; queue?: string }> };

async function ReviewAlerts({ userId }: { userId: string }) {
  const client = await createClient();
  const { data } = await client.from("notifications")
    .select("id,title,body")
    .eq("user_id", userId)
    .eq("type", "review_pending")
    .order("created_at", { ascending: false })
    .limit(5);
  if (!data?.length) return null;
  return (
    <details className="mb-4 rounded-xl border border-border bg-card p-4">
      <summary className="cursor-pointer rounded-sm text-sm font-semibold focus-visible:hh-keyboard-focus">Recent review notifications</summary>
      <ul className="mt-2 space-y-2">
        {data.map((notice) => (
          <li key={notice.id}>
            <Link className="rounded-sm text-sm text-primary focus-visible:hh-keyboard-focus" href="/admin/reviews?queue=all">
              {notice.title} · {notice.body}
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}

async function ReviewsContent({ searchParams }: Props) {
  const user = await requireRole(["admin"], "/admin/reviews");
  const params = await searchParams;
  return (
    <AdminShell user={user} activeNav="reviews" title="Reviews & Trust"
      description="Moderate visit-based reviews, owner replies and private reports. A negative rating alone is not a violation.">
      <ReviewAlerts userId={user.id} />
      <PortalReviews role="admin" queue={readReviewQueue(params.queue)} page={readReviewPage(params.page)} />
    </AdminShell>
  );
}

export default function AdminReviewsPage(props: Props) {
  return <Suspense fallback={<PortalLoadingShell variant="list" />}><ReviewsContent {...props} /></Suspense>;
}
