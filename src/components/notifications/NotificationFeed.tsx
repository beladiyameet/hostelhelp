"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Bell,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Loader2,
} from "lucide-react";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/app/notifications/actions";
import { FormattedTimestamp } from "@/components/inquiries/FormattedTimestamp";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { NotificationFeedItem } from "@/lib/notifications/data";
import { cn } from "@/lib/utils";

interface NotificationFeedProps {
  items: NotificationFeedItem[];
  unreadCount: number | null;
  totalCount: number;
  page: number;
  totalPages: number;
  hasError: boolean;
  basePath: "/dashboard/notifications" | "/owner/notifications";
  emptyCtaHref: string;
  emptyCtaLabel: string;
}

/**
 * Interactive notification list supporting single-item mark-as-read,
 * mark-all-as-read, role-safe navigation links, and pagination.
 */
export function NotificationFeed({
  items: initialItems,
  unreadCount: initialUnreadCount,
  totalCount,
  page,
  totalPages,
  hasError,
  basePath,
  emptyCtaHref,
  emptyCtaLabel,
}: NotificationFeedProps) {
  const router = useRouter();
  const writing = useRef(false);
  const [source, setSource] = useState({ initialItems, initialUnreadCount });
  const [items, setItems] = useState(initialItems);
  const [unreadCount, setUnreadCount] = useState(initialUnreadCount);
  // Reconcile refreshed server data without remounting the active filter.
  if (source.initialItems !== initialItems || source.initialUnreadCount !== initialUnreadCount) {
    setSource({ initialItems, initialUnreadCount });
    setItems(initialItems);
    setUnreadCount(initialUnreadCount);
  }
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [isPendingAll, startAllTransition] = useTransition();
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const visibleItems = useMemo(
    () =>
      filter === "unread" ? items.filter((item) => !item.isRead) : items,
    [filter, items]
  );

  const handleMarkOneRead = (notificationId: string) => {
    if (writing.current || pendingId || isPendingAll) return;
    writing.current = true;
    setFeedback(null);
    setPendingId(notificationId);

    void (async () => {
      try {
        const res = await markNotificationReadAction({ notificationId });
        if (!res.ok) {
          setFeedback({
            type: "error",
            message: res.message ?? "Could not mark notification as read.",
          });
          return;
        }

        const readAt = res.data?.readAt ?? new Date().toISOString();
        setItems((prev) =>
          prev.map((item) =>
            item.id === notificationId && !item.isRead
              ? { ...item, isRead: true, readAt }
              : item
          )
        );
        setUnreadCount((prev) => prev === null ? null : Math.max(0, prev - 1));
        setFeedback({
          type: "success",
          message: res.message ?? "Notification marked as read.",
        });
        router.refresh();
      } catch {
        setFeedback({
          type: "error",
          message: "Unable to mark notification as read right now.",
        });
      } finally {
        writing.current = false;
        setPendingId(null);
      }
    })();
  };

  const handleMarkAllRead = () => {
    if ((unreadCount === 0 || (unreadCount === null && !items.some(item=>!item.isRead))) || isPendingAll || pendingId || writing.current) return;
    writing.current = true;
    setFeedback(null);

    startAllTransition(async () => {
      try {
        const res = await markAllNotificationsReadAction();
        if (!res.ok) {
          setFeedback({
            type: "error",
            message: res.message ?? "Could not mark notifications as read.",
          });
          return;
        }

        const nowIso = new Date().toISOString();
        setItems((prev) =>
          prev.map((item) =>
            item.isRead ? item : { ...item, isRead: true, readAt: nowIso }
          )
        );
        setUnreadCount(0);
        setFeedback({
          type: "success",
          message: res.message ?? "All notifications marked as read.",
        });
        router.refresh();
      } catch {
        setFeedback({
          type: "error",
          message: "Unable to mark notifications as read right now.",
        });
      } finally {
        writing.current = false;
      }
    });
  };

  if (hasError) {
    return (
      <Card className="border-red-200 bg-red-50/70">
        <CardContent className="flex items-start gap-3 p-5 text-sm text-red-900">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">
              Unable to load your notifications right now
            </p>
            <p className="mt-1 text-xs text-red-800">
              Please refresh this page in a moment to try again.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Toolbar: unread summary + Mark all as read */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-5 py-3.5 shadow-xs">
        <div className="flex flex-wrap items-center gap-2.5 text-sm">
          <span
            className={cn(
              "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums",
              unreadCount !== null && unreadCount > 0
                ? "bg-primary text-primary-foreground"
                : "bg-secondary text-secondary-foreground"
            )}
          >
            {unreadCount !== null && unreadCount > 0 ? `${unreadCount} unread` : unreadCount === null ? "Unread count unavailable" : "All caught up"}
          </span>
          {totalCount > 0 && (
            <span className="text-xs text-muted-foreground">
              Showing {items.length} of {totalCount}{" "}
              {totalCount === 1 ? "notification" : "notifications"}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-border p-1">
          {(["all", "unread"] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
              className={cn(
                "min-h-9 rounded-md px-3 text-xs font-semibold",
                filter === value
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted"
              )}
            >
              {value === "all" ? "All" : "Unread"}
            </button>
          ))}
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleMarkAllRead}
          disabled={(unreadCount === 0 || (unreadCount === null && !items.some(item=>!item.isRead))) || isPendingAll || Boolean(pendingId)}
          data-testid="mark-all-notifications-read"
        >
          {isPendingAll ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              <span>Updating...</span>
            </>
          ) : (
            <>
              <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Mark all as read</span>
            </>
          )}
        </Button>
      </div>

      {feedback ? (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={cn(
            "flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-medium",
            feedback.type === "error"
              ? "border-red-200 bg-red-50 text-red-800"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          )}
        >
          {feedback.type === "error" ? (
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span className="min-w-0 wrap-anywhere">{feedback.message}</span>
        </div>
      ) : null}

      {visibleItems.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary text-primary">
              <Bell className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-lg font-bold text-foreground">
              {filter === "unread" ? "No unread notifications on this page" : "No notifications yet"}
            </h2>
            <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
              {filter === "unread"
                ? "Choose All to see notifications you’ve already read."
                : "New messages and account updates will appear here."}
            </p>
            <Button asChild className="mt-5" variant="outline">
              <Link href={emptyCtaHref}>{emptyCtaLabel}</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <ul className="space-y-3" aria-label="Notifications feed">
          {visibleItems.map((item) => {
            const isItemPending = pendingId === item.id;

            return (
              <li key={item.id}>
                <Card
                  data-testid={`notification-item-${item.id}`}
                  className={cn(
                    "transition-colors",
                    !item.isRead
                      ? "border-primary/35 bg-secondary/25 shadow-xs"
                      : "border-border bg-card"
                  )}
                >
                  <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {!item.isRead ? (
                          <span
                            className="inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary-foreground"
                            aria-label="Unread notification"
                          >
                            Unread
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full border border-border bg-muted/50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                            Read
                          </span>
                        )}

                        <span className="rounded-full border border-border bg-background px-2.5 py-0.5 text-[11px] font-semibold text-foreground">
                          {item.typeLabel}
                        </span>

                        <FormattedTimestamp
                          value={item.createdAt}
                          className="text-xs text-muted-foreground"
                        />
                      </div>

                      <h2 className="text-base font-bold text-foreground">
                        {item.title}
                      </h2>

                      <p className="text-sm leading-relaxed text-muted-foreground">
                        {item.body}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-end">
                      {item.href ? (
                        <Button asChild variant="outline" size="sm">
                          <Link href={item.href}>
                            <span>Open</span>
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        </Button>
                      ) : null}

                      {!item.isRead ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => handleMarkOneRead(item.id)}
                          disabled={isItemPending || isPendingAll}
                          aria-label={`Mark "${item.title}" as read`}
                          data-testid={`mark-read-${item.id}`}
                        >
                          {isItemPending ? (
                            <>
                              <Loader2
                                className="h-3.5 w-3.5 animate-spin"
                                aria-hidden="true"
                              />
                              <span>Saving...</span>
                            </>
                          ) : (
                            <>
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Mark as read</span>
                            </>
                          )}
                        </Button>
                      ) : null}
                    </div>
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      {totalPages > 1 ? (
        <nav
          aria-label="Notifications pagination"
          className="flex items-center justify-between rounded-2xl border border-border bg-card px-5 py-3"
        >
          <span className="text-xs font-medium text-muted-foreground">
            Page {page} of {totalPages}
          </span>

          <div className="flex items-center gap-2">
            {page > 1 ? (
              <Button asChild variant="outline" size="sm">
                <Link href={`${basePath}?page=${page - 1}`}>
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Previous</span>
                </Link>
              </Button>
            ) : (
              <Button variant="outline" size="sm" disabled>
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                <span>Previous</span>
              </Button>
            )}

            {page < totalPages ? (
              <Button asChild variant="outline" size="sm">
                <Link href={`${basePath}?page=${page + 1}`}>
                  <span>Next</span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            ) : (
              <Button variant="outline" size="sm" disabled>
                <span>Next</span>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            )}
          </div>
        </nav>
      ) : null}
    </div>
  );
}
