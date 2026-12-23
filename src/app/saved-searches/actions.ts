"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/session";
import {
  MAX_SAVED_SEARCHES,
  sanitizeSavedSearchFilters,
  validateSavedSearchName,
  type SavedSearchFilters,
} from "@/lib/discovery/saved-searches";
import { isValidUuid } from "@/lib/owner/validation";
import { createClient } from "@/lib/supabase/server";

export interface AccountSavedSearchItem {
  id: string;
  name: string;
  filters: SavedSearchFilters;
  updatedAt: string;
}

function isMissingTableError(error: { code?: string } | null): boolean {
  return error?.code === "42P01" || error?.code === "PGRST205";
}

export async function getMySavedSearches(): Promise<{
  status: "ready" | "unavailable" | "error";
  items: AccountSavedSearchItem[];
}> {
  const user = await getCurrentUser();
  if (!user || !user.isActive || user.role !== "seeker") {
    return { status: "ready", items: [] };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("saved_searches")
    .select("id, name, filters, updated_at")
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false })
    .limit(MAX_SAVED_SEARCHES);

  if (error) {
    if (isMissingTableError(error)) return { status: "unavailable", items: [] };
    return { status: "error", items: [] };
  }

  return {
    status: "ready",
    items: (data ?? []).map((row) => ({
      id: row.id as string,
      name: row.name as string,
      filters: sanitizeSavedSearchFilters(row.filters) ?? {},
      updatedAt: row.updated_at as string,
    })),
  };
}

export async function createSavedSearchAction(input: {
  name: string;
  filters: unknown;
}): Promise<{ ok: boolean; message: string; item?: AccountSavedSearchItem }> {
  const user = await getCurrentUser();
  if (!user || !user.isActive || user.role !== "seeker") {
    return { ok: false, message: "Only active seeker accounts can save searches." };
  }

  const nameCheck = validateSavedSearchName(input.name);
  if (!nameCheck.valid) return { ok: false, message: nameCheck.message };

  const cleanFilters = sanitizeSavedSearchFilters(input.filters);
  if (!cleanFilters) return { ok: false, message: "Invalid search filters." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("saved_searches")
    .insert({
      user_id: user.id,
      name: nameCheck.name,
      filters: cleanFilters,
    })
    .select("id, name, filters, updated_at")
    .single();

  if (error) {
    if (isMissingTableError(error)) {
      return { ok: false, message: "Account saved searches require Migration 32." };
    }
    if (error.code === "23505") {
      return { ok: false, message: "You already have a saved search with that name." };
    }
    return { ok: false, message: error.message || "Could not save search." };
  }

  revalidatePath("/dashboard/favourites");
  return {
    ok: true,
    message: "Search saved to your account.",
    item: {
      id: data.id as string,
      name: data.name as string,
      filters: sanitizeSavedSearchFilters(data.filters) ?? {},
      updatedAt: data.updated_at as string,
    },
  };
}

export async function renameSavedSearchAction(
  id: string,
  name: string
): Promise<{ ok: boolean; message: string }> {
  const user = await getCurrentUser();
  if (!user || !user.isActive || user.role !== "seeker") {
    return { ok: false, message: "Unauthorized." };
  }
  if (!isValidUuid(id)) return { ok: false, message: "Invalid saved search ID." };

  const nameCheck = validateSavedSearchName(name);
  if (!nameCheck.valid) return { ok: false, message: nameCheck.message };

  const supabase = await createClient();
  const { error } = await supabase
    .from("saved_searches")
    .update({ name: nameCheck.name, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    if (error.code === "23505") {
      return { ok: false, message: "Another saved search already uses that name." };
    }
    return { ok: false, message: "Could not rename saved search." };
  }

  revalidatePath("/dashboard/favourites");
  return { ok: true, message: "Saved search renamed." };
}

export async function updateSavedSearchFiltersAction(
  id: string,
  filters: unknown
): Promise<{ ok: boolean; message: string }> {
  const user = await getCurrentUser();
  if (!user || !user.isActive || user.role !== "seeker") {
    return { ok: false, message: "Unauthorized." };
  }
  if (!isValidUuid(id)) return { ok: false, message: "Invalid saved search ID." };

  const cleanFilters = sanitizeSavedSearchFilters(filters);
  if (!cleanFilters) return { ok: false, message: "Invalid search filters." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("saved_searches")
    .update({ filters: cleanFilters, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) return { ok: false, message: "Could not update saved search filters." };

  revalidatePath("/dashboard/favourites");
  return { ok: true, message: "Saved search filters updated." };
}

export async function deleteSavedSearchAction(
  id: string
): Promise<{ ok: boolean; message: string }> {
  const user = await getCurrentUser();
  if (!user || !user.isActive || user.role !== "seeker") {
    return { ok: false, message: "Unauthorized." };
  }
  if (!isValidUuid(id)) return { ok: false, message: "Invalid saved search ID." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("saved_searches")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) return { ok: false, message: "Could not delete saved search." };

  revalidatePath("/dashboard/favourites");
  return { ok: true, message: "Saved search deleted." };
}
