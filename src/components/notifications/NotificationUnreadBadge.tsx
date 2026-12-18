import { getUnreadNotificationCount } from "@/lib/notifications/data";
import { cn } from "@/lib/utils";

interface NotificationUnreadBadgeProps {
  className?: string;
}

/**
 * Server Component rendering unread notification count pill for Seeker and Owner headers.
 * Uses request-cached DB count and must sit inside <Suspense fallback={null}>.
 */
export async function NotificationUnreadBadge({
  className,
}: NotificationUnreadBadgeProps) {
  const unreadCount = await getUnreadNotificationCount();

  if (unreadCount === null) return <span role="status" title="Unread count unavailable"><span aria-hidden>—</span><span className="sr-only">Unread count unavailable</span></span>;
  if (unreadCount <= 0) {
    return null;
  }

  return (
    <span
      data-testid="notifications-unread-badge"
      title={`${unreadCount} unread ${
        unreadCount === 1 ? "notification" : "notifications"
      }`}
      aria-label={`${unreadCount} unread notifications`}
      className={cn(
        "inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold leading-none text-primary-foreground tabular-nums",
        className
      )}
    >
      {unreadCount > 99 ? "99+" : unreadCount}
    </span>
  );
}
