import Link from "next/link";
import { Flag } from "lucide-react";
import { PropertyReportCard } from "@/components/reports/PropertyReportCard";
import { getCurrentUser } from "@/lib/auth/session";
import { getActiveReportForPropertyAndSeeker } from "@/lib/reports/data";

interface PropertyReportSectionProps {
  propertyId: string;
}

/**
 * Server Component displaying Seeker listing-report controls or active report
 * status while preserving guest login redirect and role boundaries.
 */
export async function PropertyReportSection({
  propertyId,
}: PropertyReportSectionProps) {
  const user = await getCurrentUser();
  const returnTo = `/properties/${propertyId}`;

  if (!user) {
    return (
      <div className="border-t border-border pt-3 text-center">
        <Link
          href={`/login?next=${encodeURIComponent(returnTo)}`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:underline"
        >
          <Flag className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Spot an issue? Sign in to report this listing</span>
        </Link>
      </div>
    );
  }

  if (user.role !== "seeker") {
    return null;
  }

  const activeReport = await getActiveReportForPropertyAndSeeker(
    propertyId,
    user.id
  );

  return (
    <PropertyReportCard
      propertyId={propertyId}
      initialActiveReport={activeReport}
    />
  );
}
