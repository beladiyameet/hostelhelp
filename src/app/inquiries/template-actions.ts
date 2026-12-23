"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/session";
import {
  MAX_OWNER_TEMPLATES,
  validateOwnerTemplateInput,
  type TemplateCategory,
} from "@/lib/inquiries/templates";
import { isValidUuid } from "@/lib/owner/validation";
import { createClient } from "@/lib/supabase/server";

export interface OwnerTemplateItem {
  id: string;
  title: string;
  category: TemplateCategory;
  body: string;
  updatedAt: string;
}

function isMissingTableError(error: { code?: string } | null): boolean {
  return error?.code === "42P01" || error?.code === "PGRST205";
}

export async function getMyOwnerTemplates(): Promise<{
  status: "ready" | "unavailable" | "error";
  items: OwnerTemplateItem[];
}> {
  const user = await getCurrentUser();
  if (!user || !user.isActive || user.role !== "owner") {
    return { status: "ready", items: [] };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("owner_reply_templates")
    .select("id, title, category, body, updated_at")
    .eq("owner_id", user.id)
    .order("updated_at", { ascending: false })
    .limit(MAX_OWNER_TEMPLATES);

  if (error) {
    if (isMissingTableError(error)) return { status: "unavailable", items: [] };
    return { status: "error", items: [] };
  }

  return {
    status: "ready",
    items: (data ?? []).map((row) => ({
      id: row.id as string,
      title: row.title as string,
      category: row.category as TemplateCategory,
      body: row.body as string,
      updatedAt: row.updated_at as string,
    })),
  };
}

export async function saveOwnerTemplateAction(input: {
  id?: string;
  title: string;
  category: string;
  body: string;
}): Promise<{ ok: boolean; message: string; item?: OwnerTemplateItem }> {
  const user = await getCurrentUser();
  if (!user || !user.isActive || user.role !== "owner") {
    return { ok: false, message: "Only active owner accounts can manage quick replies." };
  }

  const check = validateOwnerTemplateInput(input);
  if (!check.valid) return { ok: false, message: check.message };

  const supabase = await createClient();
  if (input.id) {
    if (!isValidUuid(input.id)) return { ok: false, message: "Invalid template ID." };
    const { data, error } = await supabase
      .from("owner_reply_templates")
      .update({
        title: check.title,
        category: check.category,
        body: check.body,
        updated_at: new Date().toISOString(),
      })
      .eq("id", input.id)
      .eq("owner_id", user.id)
      .select("id, title, category, body, updated_at")
      .single();

    if (error) return { ok: false, message: "Could not update quick reply template." };
    revalidatePath("/owner/inquiries");
    return {
      ok: true,
      message: "Quick reply updated.",
      item: {
        id: data.id as string,
        title: data.title as string,
        category: data.category as TemplateCategory,
        body: data.body as string,
        updatedAt: data.updated_at as string,
      },
    };
  }

  const { data, error } = await supabase
    .from("owner_reply_templates")
    .insert({
      owner_id: user.id,
      title: check.title,
      category: check.category,
      body: check.body,
    })
    .select("id, title, category, body, updated_at")
    .single();

  if (error) {
    if (isMissingTableError(error)) {
      return { ok: false, message: "Quick-reply templates require Migration 32." };
    }
    return { ok: false, message: error.message || "Could not create quick reply template." };
  }

  revalidatePath("/owner/inquiries");
  return {
    ok: true,
    message: "Quick reply saved.",
    item: {
      id: data.id as string,
      title: data.title as string,
      category: data.category as TemplateCategory,
      body: data.body as string,
      updatedAt: data.updated_at as string,
    },
  };
}

export async function deleteOwnerTemplateAction(
  id: string
): Promise<{ ok: boolean; message: string }> {
  const user = await getCurrentUser();
  if (!user || !user.isActive || user.role !== "owner") {
    return { ok: false, message: "Unauthorized." };
  }
  if (!isValidUuid(id)) return { ok: false, message: "Invalid template ID." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("owner_reply_templates")
    .delete()
    .eq("id", id)
    .eq("owner_id", user.id);

  if (error) return { ok: false, message: "Could not delete quick reply template." };

  revalidatePath("/owner/inquiries");
  return { ok: true, message: "Quick reply deleted." };
}
