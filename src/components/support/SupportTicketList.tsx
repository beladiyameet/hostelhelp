import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  LifeBuoy,
  MessageSquare,
  PlusCircle,
} from "lucide-react";
import { FormattedTimestamp } from "@/components/inquiries/FormattedTimestamp";
import {
  SupportCategoryBadge,
  SupportStatusBadge,
} from "@/components/support/SupportStatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { UserSupportTicketListItem } from "@/lib/support/data";

interface SupportTicketListProps {
  items: UserSupportTicketListItem[];
  hasError: boolean;
  basePath: "/dashboard/support" | "/owner/support";
  roleLabel: "Stay Seeker" | "Property Owner";
}

export function SupportTicketList({
  items,
  hasError,
  basePath,
  roleLabel,
}: SupportTicketListProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            {roleLabel} Support
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
            My Support Requests
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track general questions, view replies from HostelHelp Support, and
            continue existing conversations.
          </p>
        </div>

        <Button asChild size="sm" className="shrink-0">
          <Link href="/contact">
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            <span>Create Support Request</span>
          </Link>
        </Button>
      </div>

      {hasError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-red-700"
            aria-hidden="true"
          />
          <span>
            Unable to load your support requests right now. Please refresh and
            try again.
          </span>
        </div>
      ) : null}

      {!hasError && items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary text-primary">
              <LifeBuoy className="h-6 w-6" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-lg font-bold text-foreground">
              No support requests yet
            </h2>
            <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
              Have a question about your account, listings, verification, or the
              platform? Submit a support request and our team will reply here.
            </p>
            <Button asChild className="mt-5" size="sm">
              <Link href="/contact">Create Support Request</Link>
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {items.length > 0 ? (
        <div className="space-y-3">
          {items.map((ticket) => (
            <Card
              key={ticket.id}
              className="transition-colors hover:border-primary/40"
            >
              <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <SupportStatusBadge status={ticket.status} />
                    <SupportCategoryBadge category={ticket.category} />
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {ticket.messageCount}{" "}
                        {ticket.messageCount === 1 ? "message" : "messages"}
                      </span>
                    </span>
                  </div>

                  <h2 className="truncate text-base font-bold text-foreground">
                    <Link
                      href={`${basePath}/${ticket.id}`}
                      className="hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
                    >
                      {ticket.subject}
                    </Link>
                  </h2>

                  {ticket.latestMessagePreview ? (
                    <p className="line-clamp-2 text-sm text-muted-foreground">
                      {ticket.latestMessagePreview}
                    </p>
                  ) : null}

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span>
                      Last activity:{" "}
                      <FormattedTimestamp value={ticket.lastMessageAt} />
                    </span>
                    <span>
                      Created: <FormattedTimestamp value={ticket.createdAt} />
                    </span>
                  </div>
                </div>

                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="shrink-0 self-start sm:self-center"
                >
                  <Link href={`${basePath}/${ticket.id}`}>
                    <span>Open Conversation</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : null}
    </div>
  );
}
