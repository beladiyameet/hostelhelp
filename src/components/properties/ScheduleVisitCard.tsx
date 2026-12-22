"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { CalendarClock, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { requestPropertyVisitAction } from "@/lib/visits/actions";
import {
  generateVisitTimeSlots,
  getVisitDateBounds,
  VISIT_MAX_MESSAGE_LENGTH,
} from "@/lib/visits/validation";

interface ScheduleVisitCardProps {
  propertyId: string;
  viewerRole: "guest" | "seeker" | "owner" | "admin";
  visitsAvailable: boolean;
}

const TIME_SLOTS = generateVisitTimeSlots();

export function ScheduleVisitCard({
  propertyId,
  viewerRole,
  visitsAvailable,
}: ScheduleVisitCardProps) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("10:00");
  const [message, setMessage] = useState("");
  const [feedback, setFeedback] = useState<{ type: "status" | "error"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const bounds = getVisitDateBounds();

  if (viewerRole === "guest") {
    return (
      <div id="schedule-visit" className="rounded-xl border border-border bg-background p-3.5 text-xs">
        <p className="flex items-center gap-1.5 font-semibold text-foreground">
          <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />
          Schedule a visit
        </p>
        <p className="mt-1 text-muted-foreground">
          Sign in to request a 30-minute visit (9:00 AM–8:00 PM IST).
        </p>
        <Button asChild variant="outline" size="sm" className="mt-2.5 w-full">
          <Link href={`/login?next=${encodeURIComponent(`/properties/${propertyId}`)}`}>
            Sign in to schedule visit
          </Link>
        </Button>
      </div>
    );
  }

  if (viewerRole !== "seeker") {
    return null;
  }

  if (!visitsAvailable) {
    return (
      <div id="schedule-visit" className="rounded-xl border border-border bg-background p-3.5 text-xs text-muted-foreground">
        <p className="flex items-center gap-1.5 font-semibold text-foreground">
          <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />
          Schedule a visit
        </p>
        <p className="mt-1">Visit scheduling is pending database activation.</p>
      </div>
    );
  }

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await requestPropertyVisitAction({
        propertyId,
        date,
        time,
        message,
      });
      if (!res.ok) {
        setFeedback({ type: "error", text: res.message });
        return;
      }
      setFeedback({ type: "status", text: res.message });
      setMessage("");
      setOpen(false);
    });
  };

  return (
    <div id="schedule-visit" className="scroll-mt-24 space-y-2.5 rounded-xl border border-border bg-background p-4 transition-colors duration-150 motion-reduce:transition-none hover:border-primary/30">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
          <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />
          Schedule a visit
        </p>
        <Button
          type="button"
          variant={open ? "ghost" : "outline"}
          size="sm"
          onClick={() => {
            setFeedback(null);
            setOpen((v) => !v);
          }}
        >
          {open ? "Close" : "Pick time"}
        </Button>
      </div>

      {!open && (
        <p className="text-[11px] text-muted-foreground">
          30-minute slots · 9:00 AM–8:00 PM IST · Min 2h notice. Request only — owner confirms.
        </p>
      )}

      {open && (
        <form onSubmit={handleSubmit} className="space-y-2.5">
          <div className="grid gap-2 sm:grid-cols-2">
            <div>
              <label htmlFor="visit-date" className="block text-[11px] font-semibold text-foreground">
                Preferred date
              </label>
              <input
                id="visit-date"
                type="date"
                required
                min={bounds.minDate}
                max={bounds.maxDate}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-input bg-card px-2.5 text-xs text-foreground focus-visible:hh-keyboard-focus"
              />
            </div>
            <div>
              <label htmlFor="visit-time" className="block text-[11px] font-semibold text-foreground">
                Time (IST)
              </label>
              <select
                id="visit-time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-input bg-card px-2.5 text-xs text-foreground focus-visible:hh-keyboard-focus"
              >
                {TIME_SLOTS.map((slot) => (
                  <option key={slot.value} value={slot.value}>
                    {slot.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="visit-message" className="block text-[11px] font-semibold text-foreground">
              Optional note ({message.length}/{VISIT_MAX_MESSAGE_LENGTH})
            </label>
            <textarea
              id="visit-message"
              rows={2}
              maxLength={VISIT_MAX_MESSAGE_LENGTH}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Any specific room or timing note..."
              className="mt-1 w-full rounded-lg border border-input bg-card p-2 text-xs text-foreground focus-visible:hh-keyboard-focus"
            />
          </div>

          <Button type="submit" size="sm" disabled={isPending} className="w-full">
            {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            Request visit
          </Button>
        </form>
      )}

      {feedback && (
        <p
          role={feedback.type === "error" ? "alert" : "status"}
          className={`text-xs ${feedback.type === "error" ? "text-red-700" : "text-emerald-700"}`}
        >
          {feedback.text}
          {feedback.type === "status" && (
            <>
              {" "}
              <Link href="/dashboard/visits" className="font-semibold underline">
                View My Visits
              </Link>
            </>
          )}
        </p>
      )}
    </div>
  );
}
