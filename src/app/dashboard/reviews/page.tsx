import { Suspense } from "react";
import { SeekerPortalHeader } from "@/components/dashboard/SeekerPortalHeader";
import { PortalLoadingShell } from "@/components/layout/PortalLoadingShell";
import { PortalPageHeader } from "@/components/layout/PortalPageHeader";
import { PortalReviews } from "@/components/reviews/PortalReviews";
import { requireRole } from "@/lib/auth/session";
import { readReviewPage } from "@/lib/reviews/validation";

type Props = { searchParams: Promise<{ page?: string }> };

async function ReviewsContent({ searchParams }: Props) {
  const user = await requireRole(["seeker"], "/dashboard/reviews");
  const { page } = await searchParams;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SeekerPortalHeader user={user} activeTab="reviews" />
      <main className="hh-portal-main">
        <PortalPageHeader eyebrow="Visit-based reviews" title="My Reviews" description="Review a property after an eligible scheduled visit and manage the reviews you’ve submitted." />
        <PortalReviews role="seeker" page={readReviewPage(page)} />
      </main>
    </div>
  );
}

export default function ReviewsPage(props: Props) {
  return <Suspense fallback={<PortalLoadingShell variant="list" />}><ReviewsContent {...props} /></Suspense>;
}
