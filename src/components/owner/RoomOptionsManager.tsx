"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import {
  AlertCircle,
  BedDouble,
  CheckCircle2,
  Edit3,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import {
  deleteRoomOptionAction,
  saveRoomOptionAction,
  updateRoomBedInventoryAction,
  type OwnerActionState,
} from "@/app/owner/actions";
import { Button } from "@/components/ui/button";
import { formatInr } from "@/lib/utils";
import type { OwnerRoomOption } from "@/lib/owner/data";
import {
  computeAdjustedAvailableBeds,
  evaluateBedInventoryChange,
  MAX_ROOM_TOTAL_BEDS,
} from "@/lib/owner/inventory";
import {
  getRoomTypeLabel,
  ROOM_TYPE_OPTIONS,
  type DbPropertyStatus,
  type DbRoomType,
} from "@/lib/owner/validation";

const INITIAL_STATE: OwnerActionState = { status: "idle" };

interface RoomOptionsManagerProps {
  propertyId: string;
  propertyStatus: DbPropertyStatus;
  hasPendingVerification: boolean;
  isArchived: boolean;
  rooms: OwnerRoomOption[];
  canAddRooms: boolean;
}

/**
 * Interactive room-option manager backed by public.room_options and DB triggers.
 */
export function RoomOptionsManager({
  propertyId,
  propertyStatus,
  hasPendingVerification,
  isArchived,
  rooms,
  canAddRooms,
}: RoomOptionsManagerProps) {
  const [editingRoom, setEditingRoom] = useState<OwnerRoomOption | null>(null);
  const [showAddForm, setShowAddForm] = useState(rooms.length === 0 && canAddRooms);
  const submitting = useRef(false);
  const [state, formAction, isSaving] = useActionState(
    async (previous:OwnerActionState,form:FormData)=>{
      const result = await saveRoomOptionAction(previous,form).finally(() => { submitting.current = false; });
      if (result.status === "success") {
        setShowAddForm(false);
        setEditingRoom(null);
        notify(result.message || "Room saved");
      }
      return result;
    },
    INITIAL_STATE
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [inventoryRoom, setInventoryRoom] = useState<OwnerRoomOption | null>(null);
  const [invTotal, setInvTotal] = useState("2");
  const [invAvailable, setInvAvailable] = useState("2");
  const [invIsAvailable, setInvIsAvailable] = useState(true);
  const [makeAddedAvailable, setMakeAddedAvailable] = useState(true);
  const [invState, invFormAction, isSavingInventory] = useActionState(
    async (previous: OwnerActionState, form: FormData) => {
      const result = await updateRoomBedInventoryAction(previous, form);
      if (result.status === "success") {
        setInventoryRoom(null);
        notify(result.message || "Bed inventory updated");
      }
      return result;
    },
    INITIAL_STATE
  );
  const [deleteFeedback, setDeleteFeedback] = useState<OwnerActionState>({
    status: "idle",
  });
  const [isDeleting, startDeleteTransition] = useTransition();

  // Controlled form state so editing/switching room preserves fields cleanly
  const [label, setLabel] = useState("");
  const [roomType, setRoomType] = useState<DbRoomType>("twin_sharing");
  const [sharingCapacity, setSharingCapacity] = useState("2");
  const [isAc, setIsAc] = useState(false);
  const [hasAttachedBath, setHasAttachedBath] = useState(false);
  const [monthlyRentInr, setMonthlyRentInr] = useState("");
  const [securityDepositInr, setSecurityDepositInr] = useState("0");
  const [totalBeds, setTotalBeds] = useState("2");
  const [availableBeds, setAvailableBeds] = useState("2");
  const [isAvailable, setIsAvailable] = useState(true);
  const [sortOrder, setSortOrder] = useState("0");
  const hasUnsavedRoomInput =
    showAddForm &&
    (label !== (editingRoom?.label ?? "") ||
      monthlyRentInr !== String(editingRoom?.monthly_rent_inr ?? "") ||
      securityDepositInr !== String(editingRoom?.security_deposit_inr ?? 0) ||
      availableBeds !== String(editingRoom?.available_beds ?? 2) ||
      totalBeds !== String(editingRoom?.total_beds ?? 2) ||
      sharingCapacity !== String(editingRoom?.sharing_capacity ?? 2) ||
      roomType !== (editingRoom?.room_type ?? "twin_sharing") ||
      isAc !== (editingRoom?.is_ac ?? false) ||
      hasAttachedBath !== (editingRoom?.has_attached_bath ?? false) ||
      isAvailable !== (editingRoom?.is_available ?? true) ||
      sortOrder !== String(editingRoom?.sort_order ?? rooms.length));
  useDirtyLinks(hasUnsavedRoomInput);

  useEffect(() => {
    if (!hasUnsavedRoomInput) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasUnsavedRoomInput]);

  const materialLocked =
    hasPendingVerification ||
    propertyStatus === "approved" ||
    propertyStatus === "suspended" ||
    isArchived;
  const activeCount = rooms.filter((r) => r.archived_at === null).length;

  const openAddForm = () => {
    if (submitting.current || isSaving) return;
    if (hasUnsavedRoomInput && !confirm("Discard current room changes?")) return;
    setEditingRoom(null);
    setLabel("");
    setRoomType("twin_sharing");
    setSharingCapacity("2");
    setIsAc(false);
    setHasAttachedBath(false);
    setMonthlyRentInr("");
    setSecurityDepositInr("0");
    setTotalBeds("2");
    setAvailableBeds("2");
    setIsAvailable(true);
    setSortOrder(String(rooms.length));
    setShowAddForm(true);
  };

  const openEditForm = (room: OwnerRoomOption) => {
    if (submitting.current || isSaving) return;
    if (hasUnsavedRoomInput && !confirm("Discard current room changes?")) return;
    setEditingRoom(room);
    setLabel(room.label);
    setRoomType(room.room_type);
    setSharingCapacity(String(room.sharing_capacity));
    setIsAc(room.is_ac);
    setHasAttachedBath(room.has_attached_bath);
    setMonthlyRentInr(String(room.monthly_rent_inr));
    setSecurityDepositInr(String(room.security_deposit_inr));
    setTotalBeds(String(room.total_beds));
    setAvailableBeds(String(room.available_beds));
    setIsAvailable(room.is_available);
    setSortOrder(String(room.sort_order));
    setShowAddForm(true);
  };

  const handleRoomTypeChange = (nextType: DbRoomType) => {
    setRoomType(nextType);
    if (!editingRoom) {
      const match = ROOM_TYPE_OPTIONS.find((r) => r.value === nextType);
      if (match) setSharingCapacity(String(match.defaultCapacity));
    }
  };

  const openInventoryForm = (room: OwnerRoomOption) => {
    if (submitting.current || isSaving || isSavingInventory) return;
    setShowAddForm(false);
    setEditingRoom(null);
    setInventoryRoom(room);
    setInvTotal(String(room.total_beds));
    setInvAvailable(String(room.available_beds));
    setInvIsAvailable(room.is_available);
    setMakeAddedAvailable(true);
  };

  const handleInvTotalChange = (nextRaw: string) => {
    setInvTotal(nextRaw);
    if (!inventoryRoom) return;
    const parsed = Number.parseInt(nextRaw, 10);
    if (Number.isInteger(parsed) && parsed >= 1 && parsed <= MAX_ROOM_TOTAL_BEDS) {
      const suggested = computeAdjustedAvailableBeds(
        {
          totalBeds: inventoryRoom.total_beds,
          availableBeds: inventoryRoom.available_beds,
          isAvailable: inventoryRoom.is_available,
        },
        parsed,
        makeAddedAvailable
      );
      setInvAvailable(String(suggested));
      setInvIsAvailable(suggested > 0);
    }
  };

  const handleToggleAddedAvailable = (checked: boolean) => {
    setMakeAddedAvailable(checked);
    if (!inventoryRoom) return;
    const parsed = Number.parseInt(invTotal, 10);
    if (Number.isInteger(parsed) && parsed > inventoryRoom.total_beds) {
      const suggested = computeAdjustedAvailableBeds(
        {
          totalBeds: inventoryRoom.total_beds,
          availableBeds: inventoryRoom.available_beds,
          isAvailable: inventoryRoom.is_available,
        },
        parsed,
        checked
      );
      setInvAvailable(String(suggested));
      setInvIsAvailable(suggested > 0);
    }
  };

  const invPreview = inventoryRoom
    ? evaluateBedInventoryChange(
        {
          totalBeds: inventoryRoom.total_beds,
          availableBeds: inventoryRoom.available_beds,
          isAvailable: inventoryRoom.is_available,
        },
        {
          newTotalBeds: Number.parseInt(invTotal, 10),
          newAvailableBeds: Number.parseInt(invAvailable, 10),
          newIsAvailable: invIsAvailable,
        }
      )
    : null;

  const handleConfirmDelete = (roomId: string) => {
    startDeleteTransition(async () => {
      const res = await deleteRoomOptionAction(propertyId, roomId);
      setDeleteFeedback(res);
      setConfirmDeleteId(null);
      if (editingRoom?.id === roomId && res.status === "success") {
        setShowAddForm(false);
        setEditingRoom(null);
      }
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-5 shadow-xs">
        <div>
          <h3 className="text-base font-bold text-foreground">
            Room Options & Bed Inventory
          </h3>
          <p className="text-xs text-muted-foreground">
            Add room types, monthly rent, deposits, and live available beds. At
            least one available room option is required before submission.
          </p>
        </div>
        {canAddRooms ? (
          <Button type="button" size="sm" onClick={openAddForm}>
            <Plus className="h-4 w-4" />
            <span>Add Room Option</span>
          </Button>
        ) : null}
      </div>

      {hasPendingVerification ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950">
          Pending verification: new rooms and material room changes (including{" "}
          <strong>total beds</strong>) are locked, but you may still adjust{" "}
          <strong>available beds</strong> and <strong>availability</strong>.
        </div>
      ) : propertyStatus === "approved" ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-950">
          Approved listing: manage <strong>total and available bed inventory</strong>{" "}
          live without losing approval. Adding new rooms or changing rent,
          deposit, room type, or sharing capacity still requires moving the
          listing back to Draft.
        </div>
      ) : null}

      {inventoryRoom ? (
        <form
          action={invFormAction}
          className="space-y-4 rounded-2xl border border-primary/35 bg-card p-5 shadow-xs"
        >
          <input type="hidden" name="propertyId" value={propertyId} />
          <input type="hidden" name="roomId" value={inventoryRoom.id} />
          <input
            type="hidden"
            name="expectedTotalBeds"
            value={String(inventoryRoom.total_beds)}
          />
          <input
            type="hidden"
            name="expectedAvailableBeds"
            value={String(inventoryRoom.available_beds)}
          />
          <input
            type="hidden"
            name="expectedIsAvailable"
            value={inventoryRoom.is_available ? "true" : "false"}
          />
          <input
            type="hidden"
            name="newIsAvailable"
            value={invIsAvailable ? "true" : "false"}
          />

          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h4 className="text-sm font-bold text-foreground">
                Manage Bed Inventory · {inventoryRoom.label}
              </h4>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Sharing capacity ({inventoryRoom.sharing_capacity} bed/room) and
                verified room specs remain locked. Unavailable beds are not
                necessarily proven occupied.
              </p>
            </div>
            <button
              type="button"
              disabled={isSavingInventory}
              onClick={() => setInventoryRoom(null)}
              className="text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
            >
              Cancel
            </button>
          </div>

          <dl className="grid grid-cols-3 gap-2 rounded-xl bg-muted/40 p-3 text-center text-xs">
            <div>
              <dt className="text-muted-foreground">Current total</dt>
              <dd className="mt-0.5 text-base font-bold tabular-nums">
                {inventoryRoom.total_beds}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Current available</dt>
              <dd className="mt-0.5 text-base font-bold tabular-nums text-[#286050]">
                {inventoryRoom.available_beds}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Marked unavailable</dt>
              <dd className="mt-0.5 text-base font-bold tabular-nums">
                {Math.max(0, inventoryRoom.total_beds - inventoryRoom.available_beds)}
              </dd>
            </div>
          </dl>

          {invState.status === "error" && invState.message ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-900"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{invState.message}</span>
            </div>
          ) : null}

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="inv-total-beds"
                className="mb-1 block text-xs font-semibold uppercase text-muted-foreground"
              >
                New Total Beds (1–{MAX_ROOM_TOTAL_BEDS}) *
              </label>
              <input
                id="inv-total-beds"
                name="newTotalBeds"
                type="number"
                min={1}
                max={MAX_ROOM_TOTAL_BEDS}
                required
                value={invTotal}
                onChange={(e) => handleInvTotalChange(e.target.value)}
                className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="inv-available-beds"
                className="mb-1 block text-xs font-semibold uppercase text-muted-foreground"
              >
                New Available Beds *
              </label>
              <input
                id="inv-available-beds"
                name="newAvailableBeds"
                type="number"
                min={0}
                max={Number.parseInt(invTotal, 10) || undefined}
                required
                value={invAvailable}
                onChange={(e) => setInvAvailable(e.target.value)}
                className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm tabular-nums"
              />
            </div>
          </div>

          {Number.parseInt(invTotal, 10) > inventoryRoom.total_beds ? (
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-foreground">
              <input
                type="checkbox"
                checked={makeAddedAvailable}
                onChange={(e) => handleToggleAddedAvailable(e.target.checked)}
                className="h-4 w-4 accent-primary"
              />
              <span>Make newly added beds available immediately</span>
            </label>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                checked={invIsAvailable}
                onChange={(e) => setInvIsAvailable(e.target.checked)}
                className="h-4 w-4 accent-primary"
              />
              <span>Available for Booking</span>
            </label>

            {invPreview && invPreview.valid ? (
              <p className="text-xs font-semibold text-foreground tabular-nums">
                Preview: {invPreview.newAvailableBeds}/{invPreview.newTotalBeds} available ·{" "}
                {invPreview.newUnavailableBeds} unavailable
              </p>
            ) : invPreview && !invPreview.valid ? (
              <p className="text-xs font-medium text-red-700">
                {invPreview.message}
              </p>
            ) : null}
          </div>

          <div className="flex justify-end gap-2 border-t border-border pt-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSavingInventory}
              onClick={() => setInventoryRoom(null)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isSavingInventory || Boolean(invPreview && !invPreview.valid)}
            >
              {isSavingInventory ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>Save Inventory</span>
              )}
            </Button>
          </div>
        </form>
      ) : null}

      {deleteFeedback.status === "error" && deleteFeedback.message ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{deleteFeedback.message}</span>
        </div>
      ) : null}

      {deleteFeedback.status === "success" && deleteFeedback.message ? (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{deleteFeedback.message}</span>
        </div>
      ) : null}

      {showAddForm && (editingRoom !== null || canAddRooms) ? (
        <form
          action={formAction}
          onSubmit={event => {
            if (submitting.current || isSaving) event.preventDefault();
            else submitting.current = true;
          }}
          className="space-y-4 rounded-2xl border border-primary/30 bg-card p-5 shadow-xs"
        >
          <input type="hidden" name="propertyId" value={propertyId} />
          {editingRoom ? (
            <input type="hidden" name="roomId" value={editingRoom.id} />
          ) : null}
          <input type="hidden" name="isAc" value={isAc ? "true" : "false"} />
          <input
            type="hidden"
            name="hasAttachedBath"
            value={hasAttachedBath ? "true" : "false"}
          />
          <input
            type="hidden"
            name="isAvailable"
            value={isAvailable ? "true" : "false"}
          />

          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-foreground">
              {editingRoom
                ? `Edit Room: ${editingRoom.label}`
                : "New Room Option"}
            </h4>
            <button
              type="button"
              disabled={isSaving}
              onClick={() => {
                if (submitting.current || isSaving) return;
                if (hasUnsavedRoomInput && !confirm("Discard current room changes?")) return;
                setShowAddForm(false);
                setEditingRoom(null);
              }}
              className="min-h-11 px-2 text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
            >
              Close
            </button>
          </div>

          {state.status === "error" && state.message ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-900"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{state.message}</span>
            </div>
          ) : null}

          {state.status === "success" && state.message ? (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{state.message}</span>
            </div>
          ) : null}

          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label
                htmlFor="room-label"
                className="mb-1 block text-xs font-semibold uppercase text-muted-foreground"
              >
                Room Label *
              </label>
              <input
                id="room-label"
                name="label"
                type="text"
                required
                minLength={2}
                disabled={materialLocked}
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g. Twin Sharing AC"
                className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm disabled:opacity-65"
              />
            </div>

            <div>
              <label
                htmlFor="room-type"
                className="mb-1 block text-xs font-semibold uppercase text-muted-foreground"
              >
                Room Type *
              </label>
              <select
                id="room-type"
                name="roomType"
                disabled={materialLocked}
                value={roomType}
                onChange={(e) =>
                  handleRoomTypeChange(e.target.value as DbRoomType)
                }
                className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm disabled:opacity-65"
              >
                {ROOM_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="room-sharing"
                className="mb-1 block text-xs font-semibold uppercase text-muted-foreground"
              >
                Sharing Capacity (1–12) *
              </label>
              <input
                id="room-sharing"
                name="sharingCapacity"
                type="number"
                min={1}
                max={12}
                required
                disabled={materialLocked}
                value={sharingCapacity}
                onChange={(e) => setSharingCapacity(e.target.value)}
                className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm disabled:opacity-65"
              />
            </div>

            <div>
              <label
                htmlFor="room-rent"
                className="mb-1 block text-xs font-semibold uppercase text-muted-foreground"
              >
                Monthly Rent (INR) *
              </label>
              <input
                id="room-rent"
                name="monthlyRentInr"
                type="number"
                min={1}
                required
                disabled={materialLocked}
                value={monthlyRentInr}
                onChange={(e) => setMonthlyRentInr(e.target.value)}
                placeholder="e.g. 7500"
                className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm disabled:opacity-65"
              />
            </div>

            <div>
              <label
                htmlFor="room-deposit"
                className="mb-1 block text-xs font-semibold uppercase text-muted-foreground"
              >
                Security Deposit (INR)
              </label>
              <input
                id="room-deposit"
                name="securityDepositInr"
                type="number"
                min={0}
                required
                disabled={materialLocked}
                value={securityDepositInr}
                onChange={(e) => setSecurityDepositInr(e.target.value)}
                className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm disabled:opacity-65"
              />
            </div>

            <div>
              <label
                htmlFor="room-total-beds"
                className="mb-1 block text-xs font-semibold uppercase text-muted-foreground"
              >
                Total Beds *
              </label>
              <input
                id="room-total-beds"
                name="totalBeds"
                type="number"
                min={1}
                required
                disabled={materialLocked}
                value={totalBeds}
                onChange={(e) => setTotalBeds(e.target.value)}
                className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm disabled:opacity-65"
              />
            </div>

            <div>
              <label
                htmlFor="room-avail-beds"
                className="mb-1 block text-xs font-semibold uppercase text-muted-foreground"
              >
                Available Beds *
              </label>
              <input
                id="room-avail-beds"
                name="availableBeds"
                type="number"
                min={0}
                max={Number(totalBeds) || undefined}
                required
                disabled={isArchived || propertyStatus === "suspended"}
                value={availableBeds}
                onChange={(e) => setAvailableBeds(e.target.value)}
                className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="room-sort"
                className="mb-1 block text-xs font-semibold uppercase text-muted-foreground"
              >
                Sort Order
              </label>
              <input
                id="room-sort"
                name="sortOrder"
                type="number"
                min={0}
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-4 pt-1">
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                disabled={materialLocked}
                checked={isAc}
                onChange={(e) => setIsAc(e.target.checked)}
                className="h-4 w-4 accent-primary"
              />
              <span>Air Conditioned (AC)</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                disabled={materialLocked}
                checked={hasAttachedBath}
                onChange={(e) => setHasAttachedBath(e.target.checked)}
                className="h-4 w-4 accent-primary"
              />
              <span>Attached Bathroom</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                disabled={isArchived || propertyStatus === "suspended"}
                checked={isAvailable}
                onChange={(e) => setIsAvailable(e.target.checked)}
                className="h-4 w-4 accent-primary"
              />
              <span>Available for Booking</span>
            </label>
          </div>

          <div className="flex justify-end gap-2 border-t border-border pt-3">
            <Button type="submit" size="sm" disabled={isSaving}>
              {isSaving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Saving Room...</span>
                </>
              ) : (
                <span>
                  {editingRoom ? "Save Room Changes" : "Add Room Option"}
                </span>
              )}
            </Button>
          </div>
        </form>
      ) : null}

      {rooms.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center">
          <BedDouble className="mx-auto h-7 w-7 text-primary" />
          <p className="mt-2 text-sm font-semibold text-foreground">
            No room options added yet
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Add at least one room type (Single, Twin Sharing, Triple Sharing,
            etc.) with rent and bed availability.
          </p>
        </div>
      ) : (
        <div className="grid gap-3">
          {rooms.map((room) => {
            const canDeleteThisRoom =
              !hasPendingVerification &&
              !isArchived &&
              propertyStatus !== "suspended" &&
              !(
                (propertyStatus === "approved" ||
                  propertyStatus === "pending") &&
                activeCount <= 1
              );

            return (
              <div
                key={room.id}
                className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-foreground">
                      {room.label}
                    </span>
                    <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-secondary-foreground">
                      {getRoomTypeLabel(room.room_type)}
                    </span>
                    {room.is_ac ? (
                      <span className="rounded-full border border-border px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                        AC
                      </span>
                    ) : null}
                    {room.has_attached_bath ? (
                      <span className="rounded-full border border-border px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                        Attached Bath
                      </span>
                    ) : null}
                    <span
                      className={
                        room.archived_at !== null
                          ? "rounded-full border border-slate-300 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                          : room.is_available && room.available_beds > 0
                            ? room.available_beds <= 2
                              ? "rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900"
                              : "rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-900"
                            : room.is_available
                              ? "rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-900"
                              : "rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                      }
                    >
                      {room.archived_at !== null
                        ? "Archived inventory"
                        : room.is_available && room.available_beds > 0
                          ? room.available_beds <= 2
                            ? `Low availability · ${room.available_beds}/${room.total_beds} beds`
                            : `${room.available_beds}/${room.total_beds} beds available`
                          : room.is_available
                            ? "Full · 0 beds available"
                            : "Paused · availability disabled"}
                    </span>
                  </div>

                  <p className="text-xs text-muted-foreground">
                    Rent:{" "}
                    <strong className="text-foreground">
                      {formatInr(room.monthly_rent_inr)}/mo
                    </strong>{" "}
                    · Deposit:{" "}
                    <strong className="text-foreground">
                      {formatInr(room.security_deposit_inr)}
                    </strong>{" "}
                    · Sharing: {room.sharing_capacity} bed(s)
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!isArchived && propertyStatus !== "suspended" ? (
                    <>
                      {propertyStatus === "approved" && !hasPendingVerification && !isArchived && room.archived_at === null ? (
                        <Button
                          type="button"
                          variant="default"
                          size="sm"
                          onClick={() => openInventoryForm(room)}
                        >
                          <BedDouble className="h-3.5 w-3.5" />
                          <span>Manage Bed Inventory</span>
                        </Button>
                      ) : null}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openEditForm(room)}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>
                          {materialLocked ? "Update Beds" : "Edit Room"}
                        </span>
                      </Button>
                    </>
                  ) : null}

                  {canDeleteThisRoom ? (
                    confirmDeleteId === room.id ? (
                      <div className="flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2 py-1">
                        <span className="text-xs font-medium text-red-900">
                          Remove?
                        </span>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={isDeleting}
                          onClick={() => handleConfirmDelete(room.id)}
                          className="h-7 border-red-300 text-red-700 hover:bg-red-100"
                        >
                          {isDeleting ? "..." : "Confirm"}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setConfirmDeleteId(null)}
                          className="h-7"
                        >
                          Cancel
                        </Button>
                      </div>
                    ) : (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setConfirmDeleteId(room.id)}
                        className="text-red-700 hover:bg-red-50 hover:text-red-800"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Remove</span>
                      </Button>
                    )
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

import { notify, useDirtyLinks } from "@/components/ui/Feedback";
