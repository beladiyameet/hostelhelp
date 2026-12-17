"use client";

import { createContext, useContext, useMemo, useState } from "react";
import type { PublicRoomOptionSummary } from "@/lib/discovery/data";

interface PropertyRoomSelectionValue {
  selectedRoomId: string;
  setSelectedRoomId: (roomId: string) => void;
  roomOptions: readonly PublicRoomOptionSummary[];
  selectedRoom: PublicRoomOptionSummary | null;
}

const PropertyRoomSelectionContext =
  createContext<PropertyRoomSelectionValue | null>(null);

export function PropertyRoomSelectionProvider({
  roomOptions,
  children,
}: {
  roomOptions: readonly PublicRoomOptionSummary[];
  children: React.ReactNode;
}) {
  const [selectedRoomId, setSelectedRoomId] = useState("");
  const value = useMemo(
    () => ({
      selectedRoomId,
      setSelectedRoomId,
      roomOptions,
      selectedRoom:
        roomOptions.find((room) => room.id === selectedRoomId) ?? null,
    }),
    [roomOptions, selectedRoomId]
  );

  return (
    <PropertyRoomSelectionContext.Provider value={value}>
      {children}
    </PropertyRoomSelectionContext.Provider>
  );
}

export function usePropertyRoomSelection(): PropertyRoomSelectionValue | null {
  return useContext(PropertyRoomSelectionContext);
}
