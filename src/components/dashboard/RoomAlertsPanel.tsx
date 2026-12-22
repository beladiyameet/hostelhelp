"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Bell, BellOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { removeRoomAlertAction } from "@/lib/alerts/actions";
import type { RoomAlertAvailabilityStatus, RoomAlertItem } from "@/lib/alerts/data";
import { formatInr } from "@/lib/utils";

interface RoomAlertsPanelProps {
  status: RoomAlertAvailabilityStatus;
  initialItems: RoomAlertItem[];
}

export function RoomAlertsPanel({ status, initialItems }: RoomAlertsPanelProps) {
  const [items, setItems] = useState(initialItems);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");
  const [isPending, startTransition] = useTransition();

  const handleRemove = (roomOptionId: string) => {
    setFeedback("");
    setPendingId(roomOptionId);
    startTransition(async () => {
      const res = await removeRoomAlertAction(roomOptionId);
      setPendingId(null);
      if (!res.ok) {
        setFeedback(res.message);
        return;
      }
      setItems((prev) => prev.filter((item) => item.roomOptionId !== roomOptionId));
      setFeedback("Room alert removed.");
    });
  };

  return (
    <Card className="mb-6">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-bold text-foreground">
            <Bell className="h-4 w-4 text-primary" aria-hidden="true" />
            Watched Room Alerts
          </h2>
          {status === "ready" && (
            <span className="text-xs text-muted-foreground tabular-nums">
              {items.length} / 20 active
            </span>
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          In-app alerts only. Notifications do not reserve a room or bed.
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        {status === "unavailable" ? (
          <p className="text-sm text-muted-foreground">
            Room price-drop and availability alerts are pending database setup.
          </p>
        ) : status === "error" ? (
          <p role="alert" className="text-sm text-red-700">
            Could not load your room alerts right now. Please refresh to try again.
          </p>
        ) : items.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            You are not watching any room options yet. Select a room on any stay page to set alerts.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {items.map((item) => (
              <li
                key={item.id}
                className="flex flex-col gap-3 rounded-xl border border-border bg-background p-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {item.isPubliclyAvailable ? (
                      <Link
                        href={`/properties/${item.propertyId}`}
                        className="text-sm font-bold text-foreground hover:text-primary hover:underline"
                      >
                        {item.propertyTitle} — {item.roomLabel}
                      </Link>
                    ) : (
                      <span className="text-sm font-semibold text-muted-foreground">
                        {item.propertyTitle}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Baseline rent: {formatInr(item.baselineRentInr)}
                    {item.currentRentInr !== null
                      ? ` · Current: ${formatInr(item.currentRentInr)}`
                      : ""}
                    {item.currentAvailableBeds !== null
                      ? ` · Beds available: ${item.currentAvailableBeds}`
                      : ""}
                  </p>
                  <p className="text-[11px] font-medium text-primary">
                    {[
                      item.watchPriceDrop ? "Price drop" : null,
                      item.watchAvailability ? "Availability" : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isPending && pendingId === item.roomOptionId}
                  onClick={() => handleRemove(item.roomOptionId)}
                >
                  {isPending && pendingId === item.roomOptionId ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <BellOff className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        )}
        {feedback && (
          <p role="status" className="text-xs text-muted-foreground">
            {feedback}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
