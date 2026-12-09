const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface FavouriteActionResult {
  status: "idle" | "added" | "removed" | "error";
  isFavourited?: boolean;
  message?: string;
}

/**
 * Validates and normalizes a property UUID supplied to favourite actions.
 */
export function validateFavouritePropertyId(
  rawPropertyId: unknown
): { valid: true; propertyId: string } | { valid: false; message: string } {
  const value = typeof rawPropertyId === "string" ? rawPropertyId.trim() : "";

  if (!UUID_REGEX.test(value)) {
    return {
      valid: false,
      message: "Invalid listing reference.",
    };
  }

  return {
    valid: true,
    propertyId: value.toLowerCase(),
  };
}

/**
 * Sanitizes an optional relative redirect path used in guest sign-in links.
 */
export function sanitizeFavouriteRedirectPath(rawPath: unknown): string | null {
  if (typeof rawPath !== "string") return null;
  const trimmed = rawPath.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return null;
  }
  return trimmed;
}

/**
 * Maps Supabase / PostgreSQL errors from public.favourites into safe UI messages.
 */
export function mapFavouriteMutationError(
  error: { code?: string; message?: string } | null
): string {
  if (!error) {
    return "Unable to update your saved listings right now. Please try again.";
  }

  const code = error.code ?? "";
  const lower = (error.message ?? "").toLowerCase();

  if (code === "42501" || lower.includes("row-level security")) {
    return "This stay is currently unavailable or cannot be saved right now.";
  }

  if (code === "23503") {
    return "That property listing could not be found.";
  }

  if (code === "22P02") {
    return "Invalid listing reference.";
  }

  return "Unable to update your saved listings right now. Please try again.";
}
