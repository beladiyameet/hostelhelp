"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Bell, BellRing, Loader2 } from "lucide-react";
import { usePropertyRoomSelection } from "@/components/properties/PropertyRoomSelectionContext";
import { Button } from "@/components/ui/button";
import { updateRoomAlertAction } from "@/lib/alerts/actions";

interface InitialAlertState {
  watchPriceDrop: boolean;
  watchAvailability: boolean;
}

interface RoomAlertControlsProps {
  propertyId: string;
  viewerRole: "guest" | "seeker" | "owner" | "admin";
  alertsAvailable: boolean;
  initialAlertsByRoomId: Record<string, InitialAlertState>;
}

export function RoomAlertControls({
  propertyId,
  viewerRole,
  alertsAvailable,
  initialAlertsByRoomId,
}: RoomAlertControlsProps) {
  const roomSelection = usePropertyRoomSelection();
  const selectedRoom = roomSelection?.selectedRoom ?? null;
  const [alerts, setAlerts] = useState<Record<string, InitialAlertState>>(
    initialAlertsByRoomId
  );
  const [feedback, setFeedback] = useState<{
    type: "status" | "error";
    message: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  if (!selectedRoom) {
    return (
      <div className="rounded-xl border border-border bg-background p-3 text-xs text-muted-foreground">
        <p className="flex items-center gap-1.5 font-semibold text-foreground">
          <Bell className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          Room alerts
        </p>
        <p className="mt-1">
          Select a room option above to watch for price drops or bed availability.
        </p>
      </div>
    );
  }

  const current = alerts[selectedRoom.id] ?? {
    watchPriceDrop: false,
    watchAvailability: false,
  };

  if (viewerRole === "guest") {
    return (
      <div className="rounded-xl border border-border bg-background p-3 text-xs">
        <p className="flex items-center gap-1.5 font-semibold text-foreground">
          <Bell className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          Watch {selectedRoom.label}
        </p>
        <p className="mt-1 text-muted-foreground">
          Sign in to receive in-app alerts when rent drops or beds open up.
        </p>
        <Link
          href={`/login?next=${encodeURIComponent(`/properties/${propertyId}`)}`}
          className="mt-2 inline-flex min-h-9 items-center font-semibold text-primary underline underline-offset-4"
        >
          Sign in to set alerts
        </Link>
      </div>
    );
  }

  if (viewerRole !== "seeker") {
    return (
      <div className="rounded-xl border border-border bg-background p-3 text-xs text-muted-foreground">
        Room price-drop and availability alerts are available for stay seeker accounts.
      </div>
    );
  }

  if (!alertsAvailable) {
    return (
      <div className="rounded-xl border border-border bg-background p-3 text-xs text-muted-foreground">
        <p className="flex items-center gap-1.5 font-semibold text-foreground">
          <Bell className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          Room alerts unavailable
        </p>
        <p className="mt-1">
          Room alert subscriptions are pending database setup and will be enabled once activated.
        </p>
      </div>
    );
  }

  const toggle = (field: "watchPriceDrop" | "watchAvailability") => {
    setFeedback(null);
    const next: InitialAlertState = {
      ...current,
      [field]: !current[field],
    };

    startTransition(async () => {
      const res = await updateRoomAlertAction({
        roomOptionId: selectedRoom.id,
        watchPriceDrop: next.watchPriceDrop,
        watchAvailability: next.watchAvailability,
      });
      if (!res.ok) {
        setFeedback({ type: "error", message: res.message });
        return;
      }
      setAlerts((prev) => ({
        ...prev,
        [selectedRoom.id]: {
          watchPriceDrop: res.state?.watchPriceDrop ?? false,
          watchAvailability: res.state?.watchAvailability ?? false,
        },
      }));
      setFeedback({ type: "status", message: res.message });
    });
  };

  return (
    <div className="space-y-2 rounded-xl border border-border bg-background p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
          {current.watchPriceDrop || current.watchAvailability ? (
            <BellRing className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          ) : (
            <Bell className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          )}
          Alerts for {selectedRoom.label}
        </p>
        {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" aria-hidden="true" />}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant={current.watchPriceDrop ? "default" : "outline"}
          aria-pressed={current.watchPriceDrop}
          disabled={isPending}
          onClick={() => toggle("watchPriceDrop")}
        >
          {current.watchPriceDrop ? "Watching price drop" : "Alert on price drop"}
        </Button>
        <Button
          type="button"
          size="sm"
          variant={current.watchAvailability ? "default" : "outline"}
          aria-pressed={current.watchAvailability}
          disabled={isPending}
          onClick={() => toggle("watchAvailability")}
        >
          {current.watchAvailability ? "Watching availability" : "Alert on availability"}
        </Button>
      </div>
      <p className="text-[11px] text-muted-foreground">
        In-app notifications only. Alerts do not reserve a bed.
      </p>
      {feedback && (
        <p
          role={feedback.type === "error" ? "alert" : "status"}
          className={`text-xs ${feedback.type === "error" ? "text-red-700" : "text-muted-foreground"}`}
        >
          {feedback.message}
        </p>
      )}
    </div>
  );
}
