"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  MessageSquare,
  Send,
} from "lucide-react";
import { createInquiryAction } from "@/app/inquiries/actions";
import { Button } from "@/components/ui/button";
import { ROOM_TYPE_LABELS } from "@/lib/discovery/constants";
import type { PublicRoomOptionSummary } from "@/lib/discovery/data";
import {
  MAX_OCCUPANT_COUNT,
  MIN_INITIAL_MESSAGE_LENGTH,
  MIN_OCCUPANT_COUNT,
} from "@/lib/inquiries/constants";
import {
  resolveEffectiveRoomOptionId,
  validateCreateInquiryInput,
} from "@/lib/inquiries/validation";
import { formatInr } from "@/lib/utils";
import { usePropertyRoomSelection } from "@/components/properties/PropertyRoomSelectionContext";

interface PropertyInquiryCardProps {
  propertyId: string;
  roomOptions: PublicRoomOptionSummary[];
}

export function PropertyInquiryCard({
  propertyId,
  roomOptions,
}: PropertyInquiryCardProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const roomSelection = usePropertyRoomSelection();

  const [roomOptionId, setRoomOptionId] = useState<string>(
    roomSelection?.selectedRoomId ?? ""
  );
  const effectiveRoomOptionId =
    resolveEffectiveRoomOptionId(
      roomSelection?.selectedRoomId,
      roomOptionId
    );
  const [occupantCount, setOccupantCount] = useState<string>("1");
  const [preferredMoveInDate, setPreferredMoveInDate] = useState<string>("");
  const [initialMessage, setInitialMessage] = useState<string>("");

  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isLocked, setIsLocked] = useState(false);

  const selectedRoom =
    roomOptions.find((room) => room.id === effectiveRoomOptionId) ?? null;
  const trimmedMsgLength = initialMessage.trim().length;
  const isBusy = isPending || isLocked;
  const occupantNumber = Number(occupantCount);
  const roomCompatibilityError =
    selectedRoom &&
    Number.isInteger(occupantNumber) &&
    occupantNumber >= 1 &&
    (occupantNumber > selectedRoom.availableBeds ||
      occupantNumber > selectedRoom.sharingCapacity)
      ? `${selectedRoom.label} can accommodate up to ${Math.min(
          selectedRoom.availableBeds,
          selectedRoom.sharingCapacity
        )} ${
          Math.min(
            selectedRoom.availableBeds,
            selectedRoom.sharingCapacity
          ) === 1
            ? "occupant"
            : "occupants"
        }.`
      : null;

  const questionSuggestions = [
    "Is this room currently available?",
    "Are electricity charges included?",
    "Are meals included in the rent?",
    "What are the deposit refund conditions?",
    "Can I arrange a property visit?",
  ];

  const insertSuggestion = (suggestion: string) => {
    setInitialMessage((current) => {
      if (current.includes(suggestion)) return current;
      const separator =
        current.trim().length > 0 && !current.trim().endsWith("\n") ? "\n" : "";
      return `${current}${separator}${suggestion}`;
    });
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isBusy) return;

    setFormError(null);
    setFieldErrors({});
    setSuccessMessage(null);

    const payload = {
      propertyId,
      roomOptionId: effectiveRoomOptionId || null,
      occupantCount,
      preferredMoveInDate: preferredMoveInDate || null,
      initialMessage,
    };

    const clientCheck = validateCreateInquiryInput(payload);
    if (!clientCheck.valid) {
      setFormError(clientCheck.message);
      setFieldErrors(clientCheck.fieldErrors);
      return;
    }

    if (
      selectedRoom &&
      (clientCheck.data.occupantCount > selectedRoom.availableBeds ||
        clientCheck.data.occupantCount > selectedRoom.sharingCapacity)
    ) {
      const msg = `${selectedRoom.label} can accommodate up to ${Math.min(
        selectedRoom.availableBeds,
        selectedRoom.sharingCapacity
      )} ${
        Math.min(selectedRoom.availableBeds, selectedRoom.sharingCapacity) === 1
          ? "occupant"
          : "occupants"
      }.`;
      setFormError(msg);
      setFieldErrors({ occupantCount: msg });
      return;
    }

    setIsLocked(true);

    startTransition(async () => {
      try {
        const result = await createInquiryAction(payload);

        if (!result.ok) {
          setIsLocked(false);
          setFormError(result.error.message);
          if (result.error.fieldErrors) {
            setFieldErrors(result.error.fieldErrors);
          }
          return;
        }

        setSuccessMessage(
          result.data.reusedExisting
            ? "Active inquiry found — opening your conversation..."
            : "Inquiry submitted! Opening your conversation..."
        );

        const targetUrl = `/dashboard/inquiries/${result.data.conversationId}`;
        router.push(targetUrl);
        router.refresh();
      } catch {
        setIsLocked(false);
        setFormError(
          "Unable to send your inquiry right now. Your details are preserved so you can try again."
        );
      }
    });
  };

  return (
    <div className="space-y-4 rounded-xl border border-border bg-secondary/50 p-4">
      <div className="flex items-start gap-2.5">
        <MessageSquare
          className="mt-0.5 h-4 w-4 shrink-0 text-primary"
          aria-hidden="true"
        />
        <div>
          <h2 className="text-sm font-bold text-foreground">
            Send an Inquiry
          </h2>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            Ask about room availability, mess facilities, or schedule a visit
            directly with the owner.
          </p>
        </div>
      </div>

      {formError && (
        <div
          role="alert"
          data-testid="inquiry-form-error"
          className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-medium text-red-800"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          data-testid="inquiry-form-success"
          className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-medium text-emerald-900"
        >
          <CheckCircle2
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700"
            aria-hidden="true"
          />
          <span>{successMessage}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3" noValidate>
        {roomOptions.length > 0 && (
          <div className="space-y-1">
            <label
              htmlFor="inquiry-room-option"
              className="block text-xs font-semibold text-foreground"
            >
              Room Preference <span className="font-normal text-muted-foreground">(Optional)</span>
            </label>
            <select
              id="inquiry-room-option"
              name="roomOptionId"
              value={effectiveRoomOptionId}
              onChange={(e) => {
                setRoomOptionId(e.target.value);
                roomSelection?.setSelectedRoomId(e.target.value);
              }}
              disabled={isBusy}
              className="w-full rounded-lg border border-border bg-card px-3 py-2 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
            >
              <option value="">Any available room (general inquiry)</option>
              {roomOptions.map((room) => (
                <option key={room.id} value={room.id}>
                  {room.label} ({ROOM_TYPE_LABELS[room.roomType]}) —{" "}
                  {formatInr(room.monthlyRentInr)}/mo ({room.availableBeds}{" "}
                  {room.availableBeds === 1 ? "bed" : "beds"} left)
                </option>
              ))}
            </select>
            {fieldErrors.roomOptionId && (
              <p className="text-[11px] font-medium text-red-700">
                {fieldErrors.roomOptionId}
              </p>
            )}
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label
              htmlFor="inquiry-occupant-count"
              className="block text-xs font-semibold text-foreground"
            >
              Occupants
            </label>
            <input
              id="inquiry-occupant-count"
              name="occupantCount"
              type="number"
              min={MIN_OCCUPANT_COUNT}
              max={MAX_OCCUPANT_COUNT}
              required
              value={occupantCount}
              onChange={(e) => setOccupantCount(e.target.value)}
              disabled={isBusy}
              className="w-full rounded-lg border border-border bg-card px-3 py-2 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
            />
            {fieldErrors.occupantCount && (
              <p className="text-[11px] font-medium text-red-700">
                {fieldErrors.occupantCount}
              </p>
            )}
            {roomCompatibilityError && (
              <p className="text-[11px] font-medium text-amber-700">
                {roomCompatibilityError}
              </p>
            )}
          </div>

          <div className="space-y-1">
            <label
              htmlFor="inquiry-move-in-date"
              className="block text-xs font-semibold text-foreground"
            >
              Move-in Date <span className="font-normal text-muted-foreground">(Optional)</span>
            </label>
            <input
              id="inquiry-move-in-date"
              name="preferredMoveInDate"
              type="date"
              value={preferredMoveInDate}
              onChange={(e) => setPreferredMoveInDate(e.target.value)}
              disabled={isBusy}
              className="w-full rounded-lg border border-border bg-card px-3 py-2 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
            />
            {fieldErrors.preferredMoveInDate && (
              <p className="text-[11px] font-medium text-red-700">
                {fieldErrors.preferredMoveInDate}
              </p>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold text-muted-foreground">
            Suggested questions
          </p>
          <div className="flex flex-wrap gap-1.5">
            {questionSuggestions.map((suggestion) => (
              <button
                type="button"
                key={suggestion}
                disabled={isBusy}
                onClick={() => insertSuggestion(suggestion)}
                className="rounded-full border border-border bg-card px-2.5 py-1.5 text-[11px] font-medium text-foreground hover:border-primary/40 hover:text-primary disabled:opacity-60 focus-visible:hh-keyboard-focus"
              >
                {suggestion}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="inquiry-initial-message"
              className="block text-xs font-semibold text-foreground"
            >
              Message to Owner
            </label>
            <span className="text-[11px] text-muted-foreground tabular-nums">
              {trimmedMsgLength}/{MIN_INITIAL_MESSAGE_LENGTH}+ chars
            </span>
          </div>
          <textarea
            id="inquiry-initial-message"
            name="initialMessage"
            rows={4}
            required
            placeholder="Introduce yourself and ask about bed availability, food timings, or a property visit..."
            value={initialMessage}
            onChange={(e) => setInitialMessage(e.target.value)}
            disabled={isBusy}
            className="w-full resize-y rounded-lg border border-border bg-card px-3 py-2 text-xs leading-relaxed text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
          />
          {fieldErrors.initialMessage && (
            <p className="text-[11px] font-medium text-red-700">
              {fieldErrors.initialMessage}
            </p>
          )}
        </div>

        <Button
          type="submit"
          className="w-full"
          disabled={isBusy}
          data-testid="submit-inquiry-button"
        >
          {isBusy ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Sending Inquiry...</span>
            </>
          ) : (
            <>
              <Send className="h-4 w-4" aria-hidden="true" />
              <span>Send Inquiry</span>
            </>
          )}
        </Button>
      </form>
    </div>
  );
}
