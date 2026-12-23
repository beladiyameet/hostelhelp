export const MAX_ROOM_TOTAL_BEDS = 500;

export interface BedInventoryState {
  totalBeds: number;
  availableBeds: number;
  isAvailable: boolean;
}

export interface CapacityIncreasePreview {
  valid: true;
  newTotalBeds: number;
  newAvailableBeds: number;
  newUnavailableBeds: number;
  newIsAvailable: boolean;
}

export type CapacityValidationResult =
  | CapacityIncreasePreview
  | { valid: false; message: string };

/**
 * Computes and validates a bed-inventory adjustment while preserving the
 * approved-property safety rule: reductions cannot silently remove beds marked
 * unavailable, and increases never auto-mark existing unavailable beds available.
 */
export function evaluateBedInventoryChange(
  current: BedInventoryState,
  input: {
    newTotalBeds: number;
    newAvailableBeds: number;
    newIsAvailable: boolean;
  }
): CapacityValidationResult {
  if (
    !Number.isInteger(input.newTotalBeds) ||
    input.newTotalBeds < 1 ||
    input.newTotalBeds > MAX_ROOM_TOTAL_BEDS
  ) {
    return {
      valid: false,
      message: `Total beds must be a whole number between 1 and ${MAX_ROOM_TOTAL_BEDS}.`,
    };
  }

  if (!Number.isInteger(input.newAvailableBeds) || input.newAvailableBeds < 0) {
    return {
      valid: false,
      message: "Available beds must be a whole number of 0 or greater.",
    };
  }

  if (input.newAvailableBeds > input.newTotalBeds) {
    return {
      valid: false,
      message: `Available beds (${input.newAvailableBeds}) cannot exceed total beds (${input.newTotalBeds}).`,
    };
  }

  if (input.newIsAvailable && input.newAvailableBeds === 0) {
    return {
      valid: false,
      message: "Set available beds above 0 or mark the room unavailable.",
    };
  }

  if (input.newTotalBeds < current.totalBeds) {
    const reduction = current.totalBeds - input.newTotalBeds;
    if (reduction > current.availableBeds) {
      return {
        valid: false,
        message: `Cannot reduce total capacity by ${reduction} because only ${current.availableBeds} bed(s) are currently available. Update availability first to avoid removing unavailable inventory.`,
      };
    }
  }

  return {
    valid: true,
    newTotalBeds: input.newTotalBeds,
    newAvailableBeds: input.newAvailableBeds,
    newUnavailableBeds: input.newTotalBeds - input.newAvailableBeds,
    newIsAvailable: input.newIsAvailable,
  };
}

/**
 * Helper to compute the suggested available-bed count when increasing or
 * reducing total capacity from the current inventory state.
 */
export function computeAdjustedAvailableBeds(
  current: BedInventoryState,
  newTotalBeds: number,
  makeAddedBedsAvailable: boolean
): number {
  const delta = newTotalBeds - current.totalBeds;
  if (delta > 0) {
    return makeAddedBedsAvailable
      ? current.availableBeds + delta
      : current.availableBeds;
  }
  if (delta < 0) {
    // Reduction removes available inventory first, preserving unavailable count.
    return Math.max(0, current.availableBeds + delta);
  }
  return current.availableBeds;
}
