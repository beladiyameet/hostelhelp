import { Suspense } from "react";
import { OwnerPortalHeader } from "@/components/owner/OwnerPortalHeader";
import { PortalLoadingShell } from "@/components/layout/PortalLoadingShell";
import { PortalPageHeader } from "@/components/layout/PortalPageHeader";
import { PortalReviews } from "@/components/reviews/PortalReviews";
import { requireRole } from "@/lib/auth/session";
import { readReviewPage } from "@/lib/reviews/validation";

type Props = { searchParams: Promise<{ page?: string }> };

async function ReviewsContent({ searchParams }: Props) {
  const user = await requireRole(["owner"], "/owner/reviews");
  const { page } = await searchParams;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <OwnerPortalHeader user={user} activeTab="reviews" />
      <main className="hh-portal-main">
        <PortalPageHeader eyebrow="Visit-based reviews" title="Reviews" description="Read visit-based reviews for your properties and submit replies for moderation." />
        <PortalReviews role="owner" page={readReviewPage(page)} />
      </main>
    </div>
  );
}

export default function ReviewsPage(props: Props) {
  return <Suspense fallback={<PortalLoadingShell variant="list" />}><ReviewsContent {...props} /></Suspense>;
}
