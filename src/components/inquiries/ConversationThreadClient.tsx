"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Calendar,
  Check,
  CheckCheck,
  ChevronUp,
  ExternalLink,
  Loader2,
  MapPin,
  Reply,
  Send,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import {
  loadOlderMessagesAction,
  markConversationReadAction,
  sendMessageAction,
  updateInquiryStatusAction,
} from "@/app/inquiries/actions";
import { PropertyImageWithFallback } from "@/components/discovery/PropertyImageWithFallback";
import { FormattedTimestamp } from "@/components/inquiries/FormattedTimestamp";
import { InquiryStatusBadge } from "@/components/inquiries/InquiryStatusBadge";
import { OwnerQuickRepliesBar } from "@/components/inquiries/OwnerQuickRepliesBar";
import {
  clearMessageDraft,
  formatReplyExcerpt,
  loadMessageDraft,
  saveMessageDraft,
} from "@/lib/inquiries/drafts";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  INQUIRY_STATUS_META,
  MAX_MESSAGE_BODY_LENGTH,
  type InquiryStatus,
} from "@/lib/inquiries/constants";
import type {
  ConversationDetail,
  ConversationMessageCursor,
  ConversationMessageItem,
  ConversationMessagesPage,
} from "@/lib/inquiries/data";
import {
  getAllowedStatusTransitionsForRole,
  isActiveInquiryStatus,
  validateSendMessageInput,
} from "@/lib/inquiries/validation";
import { createClient } from "@/lib/supabase/client";
import { cn, formatInr } from "@/lib/utils";

interface ConversationThreadClientProps {
  initialDetail: ConversationDetail;
  initialMessagesPage: ConversationMessagesPage;
  currentUserId: string;
  backHref: string;
}

type RealtimeConnectionState = "connecting" | "live" | "reconnecting" | "error";

const TRANSITION_BUTTON_LABELS: Record<InquiryStatus, string> = {
  open: "Reopen",
  responded: "Mark Responded",
  visit_scheduled: "Schedule Visit",
  closed: "Close Inquiry",
  withdrawn: "Withdraw Inquiry",
};

function compareMessagesChronologically(
  a: ConversationMessageItem,
  b: ConversationMessageItem
): number {
  const timeDiff =
    new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  if (timeDiff !== 0) return timeDiff;
  return a.id.localeCompare(b.id);
}

function mergeMessageIntoTimeline(
  existing: ConversationMessageItem[],
  incoming: ConversationMessageItem
): ConversationMessageItem[] {
  const index = existing.findIndex((item) => item.id === incoming.id);
  if (index !== -1) {
    const updated = [...existing];
    updated[index] = incoming;
    return updated;
  }
  return [...existing, incoming].sort(compareMessagesChronologically);
}

function mergeOlderPagePrepend(
  existing: ConversationMessageItem[],
  older: ConversationMessageItem[]
): ConversationMessageItem[] {
  const byId = new Map<string, ConversationMessageItem>();
  for (const item of older) {
    byId.set(item.id, item);
  }
  for (const item of existing) {
    byId.set(item.id, item);
  }
  return Array.from(byId.values()).sort(compareMessagesChronologically);
}

export function ConversationThreadClient({
  initialDetail,
  initialMessagesPage,
  currentUserId,
  backHref,
}: ConversationThreadClientProps) {
  const router = useRouter();

  const [detail, setDetail] = useState<ConversationDetail>(initialDetail);
  const [messages, setMessages] = useState<ConversationMessageItem[]>(
    initialMessagesPage.messages
  );
  const [hasMore, setHasMore] = useState<boolean>(initialMessagesPage.hasMore);
  const [nextCursor, setNextCursor] =
    useState<ConversationMessageCursor | null>(initialMessagesPage.nextCursor);

  const [realtimeState, setRealtimeState] =
    useState<RealtimeConnectionState>("connecting");

  const [composerBody, setComposerBody] = useState<string>("");
  const [replyTarget, setReplyTarget] = useState<ConversationMessageItem | null>(null);
  const draftLoadedRef = useRef(false);
  const [sendError, setSendError] = useState<string | null>(null);

  // Restore device-local unsent draft scoped to (currentUserId, conversationId) after hydration.
  useEffect(() => {
    if (draftLoadedRef.current) return;
    draftLoadedRef.current = true;
    const saved = loadMessageDraft(currentUserId, detail.id);
    if (!saved) return;
    let active = true;
    queueMicrotask(() => {
      if (active) setComposerBody(saved);
    });
    return () => {
      active = false;
    };
  }, [currentUserId, detail.id]);

  // Persist unsent draft text on change (cleared only after successful send).
  useEffect(() => {
    if (!draftLoadedRef.current) return;
    saveMessageDraft(currentUserId, detail.id, composerBody);
  }, [currentUserId, detail.id, composerBody]);
  const sending = useRef(false);
  const [isSending, startSendingTransition] = useTransition();

  const [olderError, setOlderError] = useState<string | null>(null);
  const [isLoadingOlder, startLoadingOlderTransition] = useTransition();

  const [statusError, setStatusError] = useState<string | null>(null);
  const [pendingStatusConfirm, setPendingStatusConfirm] =
    useState<InquiryStatus | null>(null);
  const [isUpdatingStatus, startStatusTransition] = useTransition();

  const isMarkingReadRef = useRef(false);
  const lastMarkedSignatureRef = useRef<string | null>(null);
  const lastMarkedMessageIdRef = useRef<string | null>(null);
  const bottomAnchorRef = useRef<HTMLDivElement | null>(null);
  const hasConnectedOnceRef = useRef(false);

  const markIncomingAsReadIfNeeded = useCallback(
    async (unreadSignature: string, messageId?: string) => {
      if (detail.viewerRole !== "seeker" && detail.viewerRole !== "owner") {
        return;
      }
      if (typeof document !== "undefined" && document.visibilityState !== "visible") {
        return;
      }
      if (isMarkingReadRef.current) return;
      if (lastMarkedSignatureRef.current === unreadSignature) return;
      if (messageId && lastMarkedMessageIdRef.current === messageId) return;

      isMarkingReadRef.current = true;
      try {
        const res = await markConversationReadAction({
          conversationId: detail.id,
        });
        if (res.ok) {
          lastMarkedSignatureRef.current = unreadSignature;
          if (messageId) {
            lastMarkedMessageIdRef.current = messageId;
          }
          setDetail((prev) => ({
            ...prev,
            unreadCountForViewer: res.data.unreadCountForUser,
            seekerUnreadCount:
              prev.viewerRole === "seeker"
                ? res.data.unreadCountForUser
                : prev.seekerUnreadCount,
            ownerUnreadCount:
              prev.viewerRole === "owner"
                ? res.data.unreadCountForUser
                : prev.ownerUnreadCount,
          }));
          setMessages((prev) =>
            prev.map((msg) =>
              msg.senderId !== currentUserId && !msg.isRead
                ? { ...msg, isRead: true, readAt: msg.readAt ?? new Date().toISOString() }
                : msg
            )
          );
          router.refresh();
        }
      } finally {
        isMarkingReadRef.current = false;
      }
    },
    [currentUserId, detail.id, detail.viewerRole, router]
  );

  // Mark initial unread incoming messages on active view & when tab becomes visible
  useEffect(() => {
    if (detail.unreadCountForViewer <= 0) return;

    const latestIncoming = [...messages]
      .reverse()
      .find((m) => m.senderId !== currentUserId);
    const sig = `${detail.id}:${detail.unreadCountForViewer}:${latestIncoming?.id ?? "none"}`;

    void markIncomingAsReadIfNeeded(sig, latestIncoming?.id);

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible" && detail.unreadCountForViewer > 0) {
        void markIncomingAsReadIfNeeded(sig, latestIncoming?.id);
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [
    currentUserId,
    detail.id,
    detail.unreadCountForViewer,
    markIncomingAsReadIfNeeded,
    messages,
  ]);

  // Supabase Realtime subscriptions for messages, conversations, and inquiries
  useEffect(() => {
    const supabase = createClient();
    let isDisposed = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    async function setupRealtime() {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (isDisposed) return;
      if (session?.access_token) {
        await supabase.realtime.setAuth(session.access_token);
      }
      if (isDisposed) return;

      channel = supabase
        .channel(`inquiry-thread-${detail.id}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "messages",
            filter: `conversation_id=eq.${detail.id}`,
          },
          (payload) => {
            const row = payload.new as {
              id?: string;
              conversation_id?: string;
              sender_id?: string;
              body?: string;
              is_read?: boolean;
              read_at?: string | null;
              created_at?: string;
            };
            if (!row.id || !row.conversation_id || !row.sender_id || !row.body || !row.created_at) {
              return;
            }

            const incoming: ConversationMessageItem = {
              id: row.id,
              conversationId: row.conversation_id,
              senderId: row.sender_id,
              body: row.body,
              isRead: Boolean(row.is_read),
              readAt: row.read_at ?? null,
              createdAt: row.created_at,
            };

            setMessages((prev) => mergeMessageIntoTimeline(prev, incoming));

            if (incoming.senderId !== currentUserId) {
              if (
                typeof document !== "undefined" &&
                document.visibilityState === "visible"
              ) {
                void markIncomingAsReadIfNeeded(
                  `${detail.id}:msg:${incoming.id}`,
                  incoming.id
                );
              }
            }
          }
        )
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "messages",
            filter: `conversation_id=eq.${detail.id}`,
          },
          (payload) => {
            const row = payload.new as {
              id?: string;
              is_read?: boolean;
              read_at?: string | null;
            };
            if (!row.id) return;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === row.id
                  ? {
                      ...m,
                      isRead: Boolean(row.is_read),
                      readAt: row.read_at ?? m.readAt,
                    }
                  : m
              )
            );
          }
        )
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "conversations",
            filter: `id=eq.${detail.id}`,
          },
          (payload) => {
            const row = payload.new as {
              last_message_at?: string;
              seeker_unread_count?: number;
              owner_unread_count?: number;
            };

            setDetail((prev) => {
              const nextSeekerUnread =
                typeof row.seeker_unread_count === "number"
                  ? row.seeker_unread_count
                  : prev.seekerUnreadCount;
              const nextOwnerUnread =
                typeof row.owner_unread_count === "number"
                  ? row.owner_unread_count
                  : prev.ownerUnreadCount;
              const nextViewerUnread =
                prev.viewerRole === "seeker"
                  ? nextSeekerUnread
                  : prev.viewerRole === "owner"
                    ? nextOwnerUnread
                    : 0;

              return {
                ...prev,
                lastMessageAt: row.last_message_at ?? prev.lastMessageAt,
                seekerUnreadCount: nextSeekerUnread,
                ownerUnreadCount: nextOwnerUnread,
                unreadCountForViewer: nextViewerUnread,
              };
            });

            // Reflect counterparty read receipts immediately when recipient unread counter drops to 0
            if (
              (detail.viewerRole === "seeker" && row.owner_unread_count === 0) ||
              (detail.viewerRole === "owner" && row.seeker_unread_count === 0)
            ) {
              setMessages((prev) =>
                prev.map((msg) =>
                  msg.senderId === currentUserId && !msg.isRead
                    ? { ...msg, isRead: true }
                    : msg
                )
              );
            }
          }
        )
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "inquiries",
            filter: `id=eq.${detail.inquiryId}`,
          },
          (payload) => {
            const row = payload.new as {
              status?: InquiryStatus;
              updated_at?: string;
            };
            if (!row.status) return;
            const nextStatus = row.status;
            setDetail((prev) => {
              const nextActive = isActiveInquiryStatus(nextStatus);
              return {
                ...prev,
                status: nextStatus,
                isActive: nextActive,
                canSendMessages:
                  (prev.viewerRole === "seeker" || prev.viewerRole === "owner") &&
                  nextActive,
                allowedStatusTransitions:
                  prev.viewerRole === "seeker" || prev.viewerRole === "owner"
                    ? getAllowedStatusTransitionsForRole(prev.viewerRole, nextStatus)
                    : [],
                inquiry: {
                  ...prev.inquiry,
                  status: nextStatus,
                  updatedAt: row.updated_at ?? prev.inquiry.updatedAt,
                },
              };
            });
            router.refresh();
          }
        )
        .subscribe((status) => {
          if (isDisposed) return;
          if (status === "SUBSCRIBED") {
            setRealtimeState("live");
            if (hasConnectedOnceRef.current) {
              router.refresh();
            }
            hasConnectedOnceRef.current = true;
          } else if (status === "TIMED_OUT") {
            setRealtimeState("reconnecting");
          } else if (status === "CHANNEL_ERROR" || status === "CLOSED") {
            setRealtimeState("error");
          }
        });
    }

    void setupRealtime();

    const {
      data: { subscription: authSubscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (nextSession?.access_token) {
        void supabase.realtime.setAuth(nextSession.access_token);
      }
    });

    return () => {
      isDisposed = true;
      authSubscription.unsubscribe();
      if (channel) {
        void supabase.removeChannel(channel);
      }
    };
  }, [
    currentUserId,
    detail.id,
    detail.inquiryId,
    detail.viewerRole,
    markIncomingAsReadIfNeeded,
    router,
  ]);

  const counterpartyName = useMemo(() => {
    if (detail.viewerRole === "seeker") {
      return (
        detail.ownerProfile?.hostDisplayName ??
        detail.ownerProfile?.displayName ??
        "Property Owner"
      );
    }
    if (detail.viewerRole === "owner") {
      return detail.seekerProfile?.displayName ?? "Stay Seeker";
    }
    return detail.ownerProfile?.displayName ?? "Participant";
  }, [detail.ownerProfile, detail.seekerProfile, detail.viewerRole]);

  const handleLoadOlder = () => {
    if (!hasMore || !nextCursor || isLoadingOlder) return;
    setOlderError(null);

    const cursorSnapshot = nextCursor;
    startLoadingOlderTransition(async () => {
      const res = await loadOlderMessagesAction({
        conversationId: detail.id,
        cursor: cursorSnapshot,
      });

      if (!res.ok) {
        setOlderError(res.error.message);
        return;
      }

      setMessages((prev) => mergeOlderPagePrepend(prev, res.data.messages));
      setHasMore(res.data.hasMore);
      setNextCursor(res.data.nextCursor);
    });
  };

  const handleSendMessage = (event?: React.FormEvent<HTMLFormElement>) => {
    event?.preventDefault();
    if (!detail.canSendMessages || isSending || sending.current) return;

    setSendError(null);
    const check = validateSendMessageInput({
      conversationId: detail.id,
      body: composerBody,
    });
    if (!check.valid) {
      setSendError(check.message);
      return;
    }

    const bodyToSend = check.data.body;
    const replyIdToSend = replyTarget?.id ?? null;
    sending.current = true;
    startSendingTransition(async () => {
      try {
        const res = await sendMessageAction({
          conversationId: detail.id,
          body: bodyToSend,
          replyToMessageId: replyIdToSend,
        });

        if (!res.ok) {
          setSendError(res.error.message);
          return;
        }

        setComposerBody((prev) => (prev === bodyToSend ? "" : prev));
        setReplyTarget((prev) => (prev?.id === replyIdToSend ? null : prev));
        clearMessageDraft(currentUserId, detail.id);
        setMessages((prev) => mergeMessageIntoTimeline(prev, res.data.message));

        setDetail((prev) => {
          const nextStatus = res.data.inquiryStatus;
          const nextActive = isActiveInquiryStatus(nextStatus);
          return {
            ...prev,
            status: nextStatus,
            isActive: nextActive,
            canSendMessages:
              (prev.viewerRole === "seeker" || prev.viewerRole === "owner") &&
              nextActive,
            allowedStatusTransitions:
              prev.viewerRole === "seeker" || prev.viewerRole === "owner"
                ? getAllowedStatusTransitionsForRole(prev.viewerRole, nextStatus)
                : [],
            lastMessageAt: res.data.message.createdAt,
            inquiry: {
              ...prev.inquiry,
              status: nextStatus,
            },
          };
        });

        bottomAnchorRef.current?.scrollIntoView({ behavior: "smooth" });
        router.refresh();
      } catch {
        setSendError(
          "Unable to send your message right now. Your draft is preserved so you can try again."
        );
      } finally {
        sending.current = false;
      }
    });
  };

  const handleStatusChange = (targetStatus: InquiryStatus) => {
    if (isUpdatingStatus) return;
    setStatusError(null);

    startStatusTransition(async () => {
      const res = await updateInquiryStatusAction({
        inquiryId: detail.inquiryId,
        status: targetStatus,
      });

      if (!res.ok) {
        setStatusError(res.error.message);
        setPendingStatusConfirm(null);
        return;
      }

      const nextStatus = res.data.status;
      setPendingStatusConfirm(null);
      setDetail((prev) => {
        const nextActive = isActiveInquiryStatus(nextStatus);
        return {
          ...prev,
          status: nextStatus,
          isActive: nextActive,
          canSendMessages:
            (prev.viewerRole === "seeker" || prev.viewerRole === "owner") &&
            nextActive,
          allowedStatusTransitions:
            prev.viewerRole === "seeker" || prev.viewerRole === "owner"
              ? getAllowedStatusTransitionsForRole(prev.viewerRole, nextStatus)
              : [],
          inquiry: {
            ...prev.inquiry,
            status: nextStatus,
            updatedAt: res.data.updatedAt,
          },
        };
      });
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="outline" size="sm">
          <Link href={backHref}>
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Inbox</span>
          </Link>
        </Button>

        <div className="flex items-center gap-2.5">
          <span
            data-testid="realtime-connection-indicator"
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold",
              realtimeState === "live"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : realtimeState === "error"
                  ? "border-amber-200 bg-amber-50 text-amber-800"
                  : "border-border bg-card text-muted-foreground"
            )}
          >
            <span
              className={cn(
                "h-2 w-2 rounded-full",
                realtimeState === "live"
                  ? "bg-emerald-500"
                  : realtimeState === "error"
                    ? "bg-amber-500"
                    : "bg-muted-foreground animate-pulse"
              )}
              aria-hidden="true"
            />
            <span>
              {realtimeState === "live"
                ? "Live Chat"
                : realtimeState === "error"
                  ? "Offline Sync"
                  : "Connecting..."}
            </span>
          </span>

          <InquiryStatusBadge status={detail.status} />
        </div>
      </div>

      {/* Property + Participant + Status Controls Card */}
      <Card>
        <CardContent className="p-4 sm:p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex min-w-0 items-start gap-4">
              <div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-xl border border-border bg-secondary/60 sm:h-20 sm:w-24">
                {detail.property?.coverImageUrl ? (
                  <PropertyImageWithFallback
                    src={detail.property.coverImageUrl}
                    alt={
                      detail.property.coverImageAlt ??
                      detail.property.title
                    }
                    sizes="96px"
                    className="object-cover"
                    fallback={
                      <div className="flex h-full w-full items-center justify-center text-primary/70">
                        <Building2 className="h-5 w-5" aria-hidden="true" />
                      </div>
                    }
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-primary/70">
                    <Building2 className="h-5 w-5" aria-hidden="true" />
                  </div>
                )}
              </div>

              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="truncate text-lg font-bold text-foreground sm:text-xl">
                    {detail.property?.title ?? "Accommodation Inquiry"}
                  </h1>
                  {detail.property?.isPubliclyVisible && (
                    <Link
                      href={`/properties/${detail.property.id}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                    >
                      <span>View Listing</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  {detail.property?.locality && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin
                        className="h-3.5 w-3.5 text-primary"
                        aria-hidden="true"
                      />
                      <span>{detail.property.locality}</span>
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/15 text-[11px] font-bold text-primary">
                      {counterpartyName.slice(0, 1).toUpperCase()}
                    </span>
                    <span>
                      {detail.viewerRole === "seeker" ? "Host: " : "Seeker: "}
                      {counterpartyName}
                    </span>
                    {detail.viewerRole === "seeker" &&
                      detail.ownerProfile?.isVerifiedOwner && (
                        <ShieldCheck
                          className="h-3.5 w-3.5 text-emerald-700"
                          aria-label="Verified Owner"
                        />
                      )}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs text-muted-foreground">
                  {detail.roomOption && (
                    <span className="rounded-md bg-secondary px-2 py-0.5 font-medium text-secondary-foreground">
                      {detail.roomOption.label} (
                      {formatInr(detail.roomOption.monthlyRentInr)}/mo)
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <Users
                      className="h-3.5 w-3.5 text-primary"
                      aria-hidden="true"
                    />
                    <span>
                      {detail.inquiry.occupantCount}{" "}
                      {detail.inquiry.occupantCount === 1
                        ? "occupant"
                        : "occupants"}
                    </span>
                  </span>
                  {detail.inquiry.preferredMoveInDate && (
                    <span className="inline-flex items-center gap-1">
                      <Calendar
                        className="h-3.5 w-3.5 text-primary"
                        aria-hidden="true"
                      />
                      <span>
                        Move-in:{" "}
                        <FormattedTimestamp
                          value={`${detail.inquiry.preferredMoveInDate}T00:00:00Z`}
                          mode="date"
                        />
                      </span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Allowed Status Actions */}
            {detail.allowedStatusTransitions.length > 0 && (
              <div className="flex flex-col items-start gap-2 border-t border-border/70 pt-3 lg:items-end lg:border-t-0 lg:pt-0">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Inquiry Actions
                </span>
                <div className="flex flex-wrap gap-2">
                  {detail.allowedStatusTransitions.map((targetStatus) => {
                    const needsConfirm =
                      targetStatus === "closed" || targetStatus === "withdrawn";
                    if (needsConfirm && pendingStatusConfirm === targetStatus) {
                      return (
                        <div
                          key={targetStatus}
                          className="flex items-center gap-1.5"
                        >
                          <Button
                            type="button"
                            size="sm"
                            variant="accent"
                            disabled={isUpdatingStatus}
                            data-testid={`confirm-status-${targetStatus}`}
                            onClick={() => handleStatusChange(targetStatus)}
                          >
                            {isUpdatingStatus ? (
                              <Loader2
                                className="h-3.5 w-3.5 animate-spin"
                                aria-hidden="true"
                              />
                            ) : null}
                            <span>
                              Confirm{" "}
                              {targetStatus === "withdrawn"
                                ? "Withdraw"
                                : "Close"}
                            </span>
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            disabled={isUpdatingStatus}
                            onClick={() => setPendingStatusConfirm(null)}
                          >
                            Cancel
                          </Button>
                        </div>
                      );
                    }

                    return (
                      <Button
                        key={targetStatus}
                        type="button"
                        size="sm"
                        variant={needsConfirm ? "outline" : "secondary"}
                        disabled={isUpdatingStatus}
                        data-testid={`status-action-${targetStatus}`}
                        onClick={() => {
                          if (needsConfirm) {
                            setPendingStatusConfirm(targetStatus);
                          } else {
                            handleStatusChange(targetStatus);
                          }
                        }}
                      >
                        {isUpdatingStatus && !needsConfirm ? (
                          <Loader2
                            className="h-3.5 w-3.5 animate-spin"
                            aria-hidden="true"
                          />
                        ) : null}
                        <span>{TRANSITION_BUTTON_LABELS[targetStatus]}</span>
                      </Button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {statusError && (
            <div
              role="alert"
              className="mt-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{statusError}</span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Conversation Timeline */}
      <Card className="overflow-hidden">
        <div className="space-y-4 bg-muted/20 p-4 sm:p-6">
          {/* Initial Inquiry Entry (distinct from public.messages) */}
          <div
            data-testid="initial-inquiry-entry"
            className="rounded-xl border border-border bg-secondary/50 p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-primary px-2.5 py-0.5 text-[11px] font-bold text-primary-foreground">
                  Initial Inquiry
                </span>
                <span className="text-xs font-semibold text-foreground">
                  {detail.initialTimelineEntry.senderDisplayName}
                </span>
              </div>
              <FormattedTimestamp
                value={detail.initialTimelineEntry.createdAt}
                className="text-[11px] font-medium text-muted-foreground tabular-nums"
              />
            </div>

            <p className="mt-2.5 whitespace-pre-wrap text-sm leading-relaxed text-foreground">
              {detail.initialTimelineEntry.body}
            </p>
          </div>

          {/* Load Older Messages Pagination Control */}
          {hasMore && nextCursor && (
            <div className="flex flex-col items-center gap-2 py-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isLoadingOlder}
                onClick={handleLoadOlder}
                data-testid="load-older-messages-btn"
              >
                {isLoadingOlder ? (
                  <>
                    <Loader2
                      className="h-3.5 w-3.5 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Loading older messages...</span>
                  </>
                ) : (
                  <>
                    <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Load older messages</span>
                  </>
                )}
              </Button>
              {olderError && (
                <p className="text-xs font-medium text-red-700">{olderError}</p>
              )}
            </div>
          )}

          {/* Chronological Message Bubbles */}
          {messages.length === 0 ? (
            <div
              data-testid="no-replies-yet"
              className="rounded-xl border border-dashed border-border bg-card/70 px-4 py-8 text-center text-xs text-muted-foreground"
            >
              No replies yet.{" "}
              {detail.canSendMessages
                ? "Send a message below to continue this conversation."
                : ""}
            </div>
          ) : (
            <div className="space-y-3" data-testid="messages-timeline">
              {messages.map((msg) => {
                const isOwn = msg.senderId === currentUserId;
                const senderLabel = isOwn
                  ? "You"
                  : msg.senderId === detail.ownerId
                    ? detail.ownerProfile?.hostDisplayName ??
                      detail.ownerProfile?.displayName ??
                      "Owner"
                    : detail.seekerProfile?.displayName ?? "Seeker";

                const quotedMsg = msg.replyToMessageId
                  ? messages.find((m) => m.id === msg.replyToMessageId) ?? null
                  : null;

                return (
                  <div
                    key={msg.id}
                    data-testid={`message-item-${msg.id}`}
                    data-own={isOwn ? "true" : "false"}
                    className={cn(
                      "flex flex-col",
                      isOwn ? "items-end" : "items-start"
                    )}
                  >
                    <div
                      className={cn(
                        "max-w-[88%] rounded-2xl px-4 py-2.5 shadow-2xs sm:max-w-[75%]",
                        isOwn
                          ? "rounded-br-sm bg-primary text-primary-foreground"
                          : "rounded-bl-sm border border-border bg-card text-foreground"
                      )}
                    >
                      <div className="mb-1 flex items-center justify-between gap-2 text-[11px] font-semibold opacity-85">
                        <span>{senderLabel}</span>
                        {detail.canSendMessages ? (
                          <button
                            type="button"
                            onClick={() => setReplyTarget(msg)}
                            aria-label={`Reply to ${senderLabel}`}
                            className="inline-flex items-center gap-1 rounded px-1 py-0.5 text-[10px] opacity-80 hover:opacity-100 cursor-pointer"
                          >
                            <Reply className="h-3 w-3" aria-hidden="true" />
                            <span>Reply</span>
                          </button>
                        ) : null}
                      </div>
                      {msg.replyToMessageId ? (
                        <div
                          className={cn(
                            "mb-1.5 rounded-lg border-l-2 px-2.5 py-1 text-[11px]",
                            isOwn
                              ? "border-primary-foreground/60 bg-primary-foreground/10 text-primary-foreground/90"
                              : "border-primary/50 bg-muted/60 text-muted-foreground"
                          )}
                        >
                          {quotedMsg
                            ? formatReplyExcerpt(quotedMsg.body)
                            : "Quoted message unavailable"}
                        </div>
                      ) : null}
                      <p className="whitespace-pre-wrap wrap-anywhere text-sm leading-relaxed">
                        {msg.body}
                      </p>
                      <div
                        className={cn(
                          "mt-1.5 flex items-center justify-end gap-1.5 text-[10px] tabular-nums",
                          isOwn
                            ? "text-primary-foreground/80"
                            : "text-muted-foreground"
                        )}
                      >
                        <FormattedTimestamp value={msg.createdAt} />
                        {isOwn && (
                          <span
                            data-testid="message-read-receipt"
                            data-read={msg.isRead ? "true" : "false"}
                            className="inline-flex items-center gap-0.5 font-semibold"
                          >
                            {msg.isRead ? (
                              <>
                                <CheckCheck
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />
                                <span>Read</span>
                              </>
                            ) : (
                              <>
                                <Check className="h-3 w-3" aria-hidden="true" />
                                <span>Sent</span>
                              </>
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div ref={bottomAnchorRef} />
        </div>

        {/* Message Composer or Closed/Withdrawn Notice */}
        <div className="border-t border-border bg-card p-4 sm:p-5">
          {!detail.canSendMessages ? (
            <div
              data-testid="conversation-closed-banner"
              className="rounded-xl border border-border bg-muted/50 px-4 py-3 text-center text-xs font-medium text-muted-foreground"
            >
              This inquiry is{" "}
              <span className="font-semibold text-foreground">
                {INQUIRY_STATUS_META[detail.status].label.toLowerCase()}
              </span>
              . New messages cannot be sent.
            </div>
          ) : (
            <form onSubmit={handleSendMessage} className="space-y-2.5" noValidate>
              {sendError && (
                <div
                  role="alert"
                  data-testid="message-send-error"
                  className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
                >
                  <AlertCircle
                    className="h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{sendError}</span>
                </div>
              )}

              {replyTarget ? (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-primary/25 bg-primary/5 px-3 py-1.5 text-xs">
                  <div className="min-w-0">
                    <span className="font-semibold text-primary">
                      Replying to{" "}
                      {replyTarget.senderId === currentUserId
                        ? "yourself"
                        : replyTarget.senderId === detail.ownerId
                          ? detail.ownerProfile?.hostDisplayName ??
                            detail.ownerProfile?.displayName ??
                            "Owner"
                          : detail.seekerProfile?.displayName ?? "Seeker"}
                      :
                    </span>{" "}
                    <span className="text-muted-foreground">
                      {formatReplyExcerpt(replyTarget.body)}
                    </span>
                  </div>
                  <button
                    type="button"
                    aria-label="Cancel reply"
                    onClick={() => setReplyTarget(null)}
                    className="shrink-0 rounded p-0.5 text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ) : null}

              {detail.viewerRole === "owner" ? (
                <OwnerQuickRepliesBar
                  onInsert={(tplBody) => {
                    if (
                      composerBody.trim().length > 0 &&
                      !window.confirm("Replace your current draft with this quick reply?")
                    ) {
                      return;
                    }
                    setComposerBody(tplBody);
                  }}
                />
              ) : null}

              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
                <div className="min-w-0 flex-1 space-y-1">
                  <label htmlFor="message-composer-input" className="sr-only">
                    Write a reply
                  </label>
                  <textarea
                    id="message-composer-input"
                    data-testid="message-composer-input"
                    rows={2}
                    maxLength={MAX_MESSAGE_BODY_LENGTH}
                    placeholder="Write a message... (Ctrl+Enter or Send)"
                    value={composerBody}
                    onChange={(e) => setComposerBody(e.target.value)}
                    onKeyDown={(e) => {
                      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                        e.preventDefault();
                        handleSendMessage();
                      }
                    }}
                    disabled={isSending}
                    className="w-full resize-y rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
                  />
                </div>

                <Button
                  type="submit"
                  disabled={isSending || composerBody.trim().length === 0}
                  data-testid="send-message-button"
                  className="w-full shrink-0 sm:w-auto"
                >
                  {isSending ? (
                    <>
                      <Loader2
                        className="h-4 w-4 animate-spin"
                        aria-hidden="true"
                      />
                      <span>Sending...</span>
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4" aria-hidden="true" />
                      <span>Send</span>
                    </>
                  )}
                </Button>
              </div>
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span>
                  {detail.viewerRole === "owner" && detail.status === "open"
                    ? "Your first reply automatically marks this inquiry as Responded."
                    : "Messages appear instantly for both participants."}
                </span>
                <span className="tabular-nums">
                  {composerBody.trim().length}/{MAX_MESSAGE_BODY_LENGTH}
                </span>
              </div>
            </form>
          )}
        </div>
      </Card>
    </div>
  );
}
