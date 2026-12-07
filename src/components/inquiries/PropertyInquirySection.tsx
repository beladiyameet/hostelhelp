import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  Info,
  LogIn,
  MessageSquare,
  Users,
} from "lucide-react";
import { FormattedTimestamp } from "@/components/inquiries/FormattedTimestamp";
import { InquiryStatusBadge } from "@/components/inquiries/InquiryStatusBadge";
import { PropertyInquiryCard } from "@/components/inquiries/PropertyInquiryCard";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth/session";
import type { PublicRoomOptionSummary } from "@/lib/discovery/data";
import { getActiveInquiryForPropertyAndSeeker } from "@/lib/inquiries/data";

interface PropertyInquirySectionProps {
  propertyId: string;
  citySlug: string;
  cityName: string;
  roomOptions: PublicRoomOptionSummary[];
}

/**
 * Server Component selecting the appropriate inquiry CTA/form based on
 * server-verified session role and any existing active inquiry.
 */
export async function PropertyInquirySection({
  propertyId,
  citySlug,
  cityName,
  roomOptions,
}: PropertyInquirySectionProps) {
  const user = await getCurrentUser();
  const returnTo = `/properties/${propertyId}`;

  if (!user) {
    return (
      <div className="space-y-3 rounded-xl border border-emerald-200 bg-secondary/50 p-4">
        <div className="flex items-start gap-2.5">
          <MessageSquare
            className="mt-0.5 h-4 w-4 shrink-0 text-primary"
            aria-hidden="true"
          />
          <div>
            <h2 className="text-sm font-bold text-foreground">
              Interested in this stay?
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Sign in with your Seeker account to ask questions, check room
              availability, or schedule a visit directly with the owner.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2 pt-1">
          <Button asChild className="w-full" data-testid="property-signin-cta">
            <Link href={`/login?next=${encodeURIComponent(returnTo)}`}>
              <LogIn className="h-4 w-4" aria-hidden="true" />
              <span>Sign in to Inquire</span>
            </Link>
          </Button>
          <Button asChild variant="outline" className="w-full">
            <Link href={`/search?city=${encodeURIComponent(citySlug)}`}>
              Explore More in {cityName}
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  if (user.role !== "seeker") {
    return (
      <div
        data-testid="inquiry-role-restricted"
        className="space-y-3 rounded-xl border border-border bg-muted/40 p-4"
      >
        <div className="flex items-start gap-2.5">
          <Info
            className="mt-0.5 h-4 w-4 shrink-0 text-primary"
            aria-hidden="true"
          />
          <div>
            <h2 className="text-sm font-bold text-foreground">
              Seeker Inquiry Form
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              You are signed in as{" "}
              <span className="font-semibold text-foreground">
                {user.role === "owner" ? "an Owner" : "an Admin"}
              </span>
              . Only Seeker accounts can submit new property inquiries.
            </p>
          </div>
        </div>

        {user.role === "owner" ? (
          <Button asChild variant="outline" className="w-full">
            <Link href="/owner/inquiries">Open Owner Inquiries Inbox</Link>
          </Button>
        ) : (
          <Button asChild variant="outline" className="w-full">
            <Link href="/admin">Open Admin Console</Link>
          </Button>
        )}
      </div>
    );
  }

  const activeInquiry = await getActiveInquiryForPropertyAndSeeker(propertyId);

  if (activeInquiry) {
    return (
      <div
        data-testid="existing-active-inquiry-card"
        className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-foreground">
            Active Inquiry Open
          </h2>
          <InquiryStatusBadge status={activeInquiry.status} />
        </div>

        <p className="text-xs leading-relaxed text-muted-foreground">
          You already have an active conversation with this property owner.
          Continue messaging in your existing thread.
        </p>

        <div className="space-y-1.5 rounded-lg border border-emerald-200/80 bg-card px-3 py-2 text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>
              {activeInquiry.occupantCount}{" "}
              {activeInquiry.occupantCount === 1 ? "occupant" : "occupants"}
            </span>
          </div>
          {activeInquiry.preferredMoveInDate && (
            <div className="flex items-center gap-1.5">
              <Calendar
                className="h-3.5 w-3.5 text-primary"
                aria-hidden="true"
              />
              <span>
                Move-in:{" "}
                <FormattedTimestamp
                  value={`${activeInquiry.preferredMoveInDate}T00:00:00Z`}
                  mode="date"
                />
              </span>
            </div>
          )}
        </div>

        <Button asChild className="w-full" data-testid="open-existing-conversation-btn">
          <Link href={`/dashboard/inquiries/${activeInquiry.conversationId}`}>
            <span>Open Conversation</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <PropertyInquiryCard propertyId={propertyId} roomOptions={roomOptions} />
  );
}
