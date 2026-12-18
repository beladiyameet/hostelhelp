import Link from "next/link";
import { ArrowLeft, ShieldCheck, User } from "lucide-react";
import { FormattedTimestamp } from "@/components/inquiries/FormattedTimestamp";
import { SupportMessageComposer } from "@/components/support/SupportMessageComposer";
import {
  SupportCategoryBadge,
  SupportStatusBadge,
} from "@/components/support/SupportStatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import type { UserSupportTicketDetail } from "@/lib/support/data";
import { cn } from "@/lib/utils";

interface SupportThreadViewProps {
  ticket: UserSupportTicketDetail;
  backHref: "/dashboard/support" | "/owner/support";
}

export function SupportThreadView({
  ticket,
  backHref,
}: SupportThreadViewProps) {
  return (
    <div className="min-w-0 space-y-4 sm:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="ghost" size="sm">
          <Link href={backHref}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to My Support</span>
          </Link>
        </Button>

        <Button asChild variant="outline" size="sm">
          <Link href="/contact">New Support Request</Link>
        </Button>
      </div>

      <Card>
        <CardHeader className="border-b border-border/70 pb-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <SupportStatusBadge status={ticket.status} />
              <SupportCategoryBadge category={ticket.category} />
            </div>
            <h1 className="break-words text-xl font-extrabold tracking-tight text-foreground sm:text-2xl">
              {ticket.subject}
            </h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span>
                Submitted: <FormattedTimestamp value={ticket.createdAt} />
              </span>
              <span>
                Last activity:{" "}
                <FormattedTimestamp value={ticket.lastMessageAt} />
              </span>
              {ticket.resolvedAt ? (
                <span>
                  Resolved: <FormattedTimestamp value={ticket.resolvedAt} />
                </span>
              ) : null}
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-5 p-4 sm:p-6">
          <div className="space-y-4" aria-label="Support conversation history">
            {ticket.messages.map((msg) => {
              const isAdminReply = msg.senderRole === "admin";
              return (
                <div
                  key={msg.id}
                  className={cn(
                    "rounded-2xl border p-4",
                    isAdminReply
                      ? "border-primary/25 bg-secondary/40"
                      : "border-border bg-background"
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-foreground">
                      {isAdminReply ? (
                        <ShieldCheck
                          className="h-4 w-4 text-primary"
                          aria-hidden="true"
                        />
                      ) : (
                        <User
                          className="h-4 w-4 text-muted-foreground"
                          aria-hidden="true"
                        />
                      )}
                      <span>
                        {isAdminReply ? "HostelHelp Support (Admin)" : "You"}
                      </span>
                    </span>
                    <span className="text-xs text-muted-foreground">
                      <FormattedTimestamp value={msg.createdAt} />
                    </span>
                  </div>
                  <p className="mt-2.5 whitespace-pre-wrap [overflow-wrap:anywhere] text-sm leading-relaxed text-foreground">
                    {msg.body}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="border-t border-border/70 pt-5">
            <SupportMessageComposer
              ticketId={ticket.id}
              ticketStatus={ticket.status}
              viewerRole={ticket.senderRole}
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
