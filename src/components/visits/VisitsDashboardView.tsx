"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";
import { CalendarClock, CheckCircle2, ClipboardCheck, Loader2, MapPin, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { respondPropertyVisitAction } from "@/lib/visits/actions";
import type { PropertyVisitItem, VisitAvailabilityStatus } from "@/lib/visits/data";
import {
  formatIstSlot,
  generateVisitTimeSlots,
  getVisitDateBounds,
  VISIT_STATUS_LABELS,
  type VisitAction,
} from "@/lib/visits/validation";

interface VisitsDashboardViewProps {
  role: "seeker" | "owner";
  currentUserId: string;
  status: VisitAvailabilityStatus;
  initialItems: PropertyVisitItem[];
}

const TIME_SLOTS = generateVisitTimeSlots();

type FilterTab = "all" | "pending" | "confirmed" | "history";

const STATUS_BADGE_CLASSES: Record<PropertyVisitItem["status"], string> = {
  requested: "border-amber-200 bg-amber-50 text-amber-800",
  alternative_proposed: "border-blue-200 bg-blue-50 text-blue-800",
  confirmed: "border-emerald-200 bg-emerald-50 text-emerald-800",
  declined: "border-red-200 bg-red-50 text-red-800",
  cancelled: "border-border bg-muted text-muted-foreground",
  expired: "border-border bg-muted text-muted-foreground",
  completed: "border-emerald-200 bg-emerald-50 text-emerald-800",
};

export function VisitsDashboardView({
  role,
  currentUserId,
  status,
  initialItems,
}: VisitsDashboardViewProps) {
  const [filter, setFilter] = useState<FilterTab>("all");
  const [feedback, setFeedback] = useState<{ type: "status" | "error"; text: string } | null>(null);
  const [proposeId, setProposeId] = useState<string | null>(null);
  const [propDate, setPropDate] = useState("");
  const [propTime, setPropTime] = useState("10:00");
  const [propNote, setPropNote] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(0);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    const t = window.setTimeout(() => setNowMs(Date.now()), 0);
    return () => window.clearTimeout(t);
  }, []);

  const bounds = getVisitDateBounds();

  const filtered = useMemo(() => {
    return initialItems.filter((item) => {
      if (filter === "pending") return item.status === "requested" || item.status === "alternative_proposed";
      if (filter === "confirmed") return item.status === "confirmed";
      if (filter === "history") return ["declined", "cancelled", "expired", "completed"].includes(item.status);
      return true;
    });
  }, [filter, initialItems]);

  const runAction = (visitId: string, action: VisitAction, extra?: { proposedDate?: string; proposedTime?: string; note?: string }) => {
    setFeedback(null);
    setActiveId(visitId);
    startTransition(async () => {
      const res = await respondPropertyVisitAction({
        visitId,
        action,
        ...extra,
      });
      setActiveId(null);
      if (!res.ok) {
        setFeedback({ type: "error", text: res.message });
        return;
      }
      setFeedback({ type: "status", text: res.message });
      setProposeId(null);
      setPropNote("");
    });
  };

  if (status === "unavailable") {
    return (
      <Card>
        <CardContent className="p-6 text-sm text-muted-foreground">
          <p className="font-semibold text-foreground">Visit scheduling pending database activation</p>
          <p className="mt-1">
            Property visit scheduling will appear here once Migration 27 is applied to the database.
          </p>
        </CardContent>
      </Card>
    );
  }

  if (status === "error") {
    return (
      <Card className="border-red-200 bg-red-50/70">
        <CardContent className="p-5 text-sm text-red-900">
          Could not load visits right now. Please refresh to try again.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {([
            ["all", "All"],
            ["pending", "Pending & Proposals"],
            ["confirmed", "Confirmed"],
            ["history", "History"],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={filter === key}
              onClick={() => setFilter(key)}
              className={`min-h-9 rounded-lg px-3 text-xs font-semibold transition-colors focus-visible:hh-keyboard-focus ${
                filter === key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          Reminders run in-app when you open Visits or Notifications.
        </p>
      </div>

      {feedback && (
        <p
          role={feedback.type === "error" ? "alert" : "status"}
          className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${
            feedback.type === "error"
              ? "border-red-200 bg-red-50 text-red-800"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          {feedback.text}
        </p>
      )}

      {filtered.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center p-10 text-center">
            <CalendarClock className="h-8 w-8 text-primary" aria-hidden="true" />
            <h2 className="mt-3 text-base font-bold text-foreground">No visits in this view</h2>
            <p className="mt-1 max-w-md text-xs text-muted-foreground">
              {role === "seeker"
                ? "Schedule a 30-minute visit directly from any approved property details page."
                : "Visit requests from stay seekers will appear here for confirmation."}
            </p>
            {role === "seeker" && (
              <Button asChild variant="outline" size="sm" className="mt-4">
                <Link href="/search">Explore Stays</Link>
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <ul className="space-y-3">
          {filtered.map((visit) => {
            const busy = isPending && activeId === visit.id;
            const hasPendingProposal = Boolean(visit.proposedStart && visit.proposedBy);
            const canAcceptProposal = hasPendingProposal && visit.proposedBy !== currentUserId;
            const canAcceptInitial = visit.status === "requested" && role === "owner";
            const canDecline =
              (visit.status === "requested" && role === "owner") ||
              ((visit.status === "alternative_proposed" || (visit.status === "confirmed" && hasPendingProposal)) &&
                visit.proposedBy !== currentUserId);
            const canPropose = ["requested", "alternative_proposed", "confirmed"].includes(visit.status);
            const canCancel = ["requested", "alternative_proposed", "confirmed"].includes(visit.status);
            const ended = nowMs > 0 && new Date(visit.scheduledEnd).getTime() <= nowMs;
            const canComplete = role === "owner" && visit.status === "confirmed" && ended;

            return (
              <li key={visit.id}>
                <Card>
                  <CardContent className="space-y-3 p-4 sm:p-5">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="outline" className={STATUS_BADGE_CLASSES[visit.status]}>
                            {VISIT_STATUS_LABELS[visit.status]}
                          </Badge>
                          <span className="text-xs font-medium text-muted-foreground tabular-nums">
                            {formatIstSlot(visit.scheduledStart)}
                          </span>
                        </div>
                        <Link
                          href={role === "owner" ? `/owner/properties/${visit.propertyId}` : `/properties/${visit.propertyId}`}
                          className="block text-base font-bold text-foreground hover:text-primary hover:underline"
                        >
                          {visit.propertyTitle}
                        </Link>
                        <p className="flex items-center gap-1 text-xs text-muted-foreground">
                          <MapPin className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                          {visit.propertyLocality}, {visit.cityName}
                        </p>
                      </div>

                      <div className="flex shrink-0 flex-wrap gap-2">
                        {role === "seeker" && (
                          <Button asChild variant="outline" size="sm">
                            <Link href={`/properties/${visit.propertyId}#visit-checklist`}>
                              <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
                              Checklist
                            </Link>
                          </Button>
                        )}
                      </div>
                    </div>

                    {visit.seekerMessage && (
                      <p className="rounded-lg bg-muted/50 px-3 py-2 text-xs text-foreground">
                        <span className="font-semibold">Seeker note:</span> {visit.seekerMessage}
                      </p>
                    )}

                    {hasPendingProposal && visit.proposedStart && (
                      <p className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-900">
                        <span className="font-semibold">
                          {visit.proposedBy === currentUserId ? "Your proposed time: " : "Proposed time: "}
                        </span>
                        {formatIstSlot(visit.proposedStart)}
                        {visit.proposedNote ? ` — ${visit.proposedNote}` : ""}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-2">
                      {(canAcceptInitial || canAcceptProposal) && (
                        <Button
                          type="button"
                          size="sm"
                          disabled={busy}
                          onClick={() => runAction(visit.id, "accept")}
                        >
                          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
                          {canAcceptProposal ? "Accept proposed time" : "Confirm visit"}
                        </Button>
                      )}
                      {canPropose && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={() => setProposeId(proposeId === visit.id ? null : visit.id)}
                        >
                          Propose new time
                        </Button>
                      )}
                      {canComplete && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={() => runAction(visit.id, "complete")}
                        >
                          Mark completed
                        </Button>
                      )}
                      {canDecline && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={() => runAction(visit.id, "decline")}
                        >
                          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          Decline
                        </Button>
                      )}
                      {canCancel && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={busy}
                          onClick={() => runAction(visit.id, "cancel")}
                        >
                          Cancel visit
                        </Button>
                      )}
                    </div>

                    {proposeId === visit.id && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          runAction(visit.id, "propose_alternative", {
                            proposedDate: propDate,
                            proposedTime: propTime,
                            note: propNote,
                          });
                        }}
                        className="grid gap-2 rounded-xl border border-border bg-background p-3 sm:grid-cols-4"
                      >
                        <input
                          type="date"
                          required
                          min={bounds.minDate}
                          max={bounds.maxDate}
                          value={propDate}
                          onChange={(e) => setPropDate(e.target.value)}
                          aria-label="Alternative date"
                          className="h-9 rounded-lg border border-input bg-card px-2 text-xs"
                        />
                        <select
                          value={propTime}
                          onChange={(e) => setPropTime(e.target.value)}
                          aria-label="Alternative time in IST"
                          className="h-9 rounded-lg border border-input bg-card px-2 text-xs"
                        >
                          {TIME_SLOTS.map((slot) => (
                            <option key={slot.value} value={slot.value}>
                              {slot.label}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          maxLength={500}
                          value={propNote}
                          onChange={(e) => setPropNote(e.target.value)}
                          placeholder="Optional note"
                          aria-label="Optional note"
                          className="h-9 rounded-lg border border-input bg-card px-2 text-xs"
                        />
                        <Button type="submit" size="sm" disabled={busy}>
                          Send proposal
                        </Button>
                      </form>
                    )}
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
