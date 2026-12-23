import { getUnreadInboxCounts } from "@/lib/inquiries/data";
import { cn } from "@/lib/utils";

interface InboxUnreadBadgeProps {
  className?: string;
  unreadOnly?: boolean;
}

/**
 * Server Component displaying unread message counts (for Seekers and Owners)
 * alongside distinct Owner inquiries awaiting a first response (status = open).
 * Intended to be rendered inside a <Suspense fallback={null}> boundary.
 */
export async function InboxUnreadBadge({ className, unreadOnly = false }: InboxUnreadBadgeProps) {
  const { totalUnread, pendingResponseCount } = await getUnreadInboxCounts();

  if (totalUnread <= 0 && (unreadOnly || pendingResponseCount <= 0)) {
    return null;
  }

  return (
    <span className={cn("inline-flex items-center gap-1", className)}>
      {!unreadOnly && pendingResponseCount > 0 && (
        <span
          data-testid="inbox-pending-badge"
          title={`${pendingResponseCount} ${
            pendingResponseCount === 1 ? "inquiry" : "inquiries"
          } awaiting your response`}
          aria-label={`${pendingResponseCount} awaiting response`}
          className="inline-flex items-center justify-center rounded-full border border-amber-300 bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold leading-none text-amber-900 tabular-nums"
        >
          {pendingResponseCount > 99 ? "99+" : pendingResponseCount} needs reply
        </span>
      )}
      {totalUnread > 0 && (
        <span
          data-testid="inbox-unread-badge"
          title={`${totalUnread} unread ${
            totalUnread === 1 ? "message" : "messages"
          }`}
          aria-label={`${totalUnread} unread messages`}
          className="inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold leading-none text-primary-foreground tabular-nums"
        >
          {totalUnread > 99 ? "99+" : totalUnread}
        </span>
      )}
    </span>
  );
}
