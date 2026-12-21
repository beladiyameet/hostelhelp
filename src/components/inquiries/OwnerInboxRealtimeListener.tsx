"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

interface OwnerInboxRealtimeListenerProps {
  ownerId: string;
}

/**
 * Headless Realtime subscriber for /owner/* portals that triggers an authoritative
 * router.refresh() when inquiries or conversation unread counters change for this Owner.
 */
export function OwnerInboxRealtimeListener({
  ownerId,
}: OwnerInboxRealtimeListenerProps) {
  const router = useRouter();
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const supabase = createClient();
    let isDisposed = false;
    let subscribedOnce = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    const scheduleRefresh = () => {
      if (isDisposed) return;
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current);
      }
      refreshTimerRef.current = setTimeout(() => {
        if (!isDisposed) {
          router.refresh();
        }
      }, 200);
    };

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
        .channel(`owner-inbox-${ownerId}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "inquiries",
            filter: `owner_id=eq.${ownerId}`,
          },
          scheduleRefresh
        )
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "conversations",
            filter: `owner_id=eq.${ownerId}`,
          },
          scheduleRefresh
        )
        .subscribe((status) => {
          if (isDisposed || status !== "SUBSCRIBED") return;
          // Postgres Changes does not replay events missed while disconnected.
          if (subscribedOnce) scheduleRefresh();
          subscribedOnce = true;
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
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current);
      }
      authSubscription.unsubscribe();
      if (channel) {
        void supabase.removeChannel(channel);
      }
    };
  }, [ownerId, router]);

  return null;
}
