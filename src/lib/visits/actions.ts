"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/session";
import { UUID_PATTERN } from "@/lib/discovery/constants";
import { createClient } from "@/lib/supabase/server";
import { isMissingVisitsSchemaError } from "@/lib/visits/data";
import {
  parseIstSlotToUtcIso,
  validateVisitMessage,
  validateVisitSlotIso,
  VISIT_ACTIONS,
  type VisitAction,
} from "@/lib/visits/validation";

export interface VisitActionResult {
  ok: boolean;
  unavailable?: boolean;
  message: string;
  visitId?: string;
}

export async function requestPropertyVisitAction(input: {
  propertyId: string;
  date: string;
  time: string;
  message?: string;
}): Promise<VisitActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "Please sign in as a stay seeker to schedule a visit." };
  if (user.role !== "seeker") return { ok: false, message: "Only stay seekers can request property visits." };
  if (!user.isActive) return { ok: false, message: "Your account must be active to request visits." };
  if (!UUID_PATTERN.test(input.propertyId)) return { ok: false, message: "Invalid property." };

  const utcIso = parseIstSlotToUtcIso(input.date, input.time);
  if (!utcIso) return { ok: false, message: "Choose a valid date and 30-minute time slot between 9:00 AM and 7:30 PM IST." };

  const slotCheck = validateVisitSlotIso(utcIso);
  if (!slotCheck.valid) return { ok: false, message: slotCheck.error };

  const msgCheck = validateVisitMessage(input.message);
  if (!msgCheck.valid) return { ok: false, message: msgCheck.error ?? "Invalid message." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("request_property_visit", {
    p_property_id: input.propertyId,
    p_scheduled_start: utcIso,
    p_message: msgCheck.value,
  });

  if (error) {
    if (isMissingVisitsSchemaError(error)) {
      return {
        ok: false,
        unavailable: true,
        message: "Visit scheduling is pending database activation.",
      };
    }
    return {
      ok: false,
      message: error.message || "Could not submit visit request right now.",
    };
  }

  revalidatePath("/dashboard/visits");
  revalidatePath("/owner/visits");
  revalidatePath("/dashboard/notifications");
  revalidatePath("/owner/notifications");
  return {
    ok: true,
    visitId: (data as { visitId?: string } | null)?.visitId,
    message: "Visit request sent. Waiting for owner confirmation.",
  };
}

export async function respondPropertyVisitAction(input: {
  visitId: string;
  action: VisitAction;
  proposedDate?: string;
  proposedTime?: string;
  note?: string;
}): Promise<VisitActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "Authentication required." };
  if (user.role !== "seeker" && user.role !== "owner") {
    return { ok: false, message: "Not authorized for visit actions." };
  }
  if (!user.isActive) return { ok: false, message: "Your account must be active." };
  if (!UUID_PATTERN.test(input.visitId)) return { ok: false, message: "Invalid visit ID." };
  if (!VISIT_ACTIONS.includes(input.action)) return { ok: false, message: "Unsupported action." };

  let proposedIso: string | null = null;
  if (input.action === "propose_alternative") {
    proposedIso = parseIstSlotToUtcIso(input.proposedDate ?? "", input.proposedTime ?? "");
    if (!proposedIso) {
      return { ok: false, message: "Choose a valid alternative slot (9:00 AM–7:30 PM IST)." };
    }
    const check = validateVisitSlotIso(proposedIso);
    if (!check.valid) return { ok: false, message: check.error };
  }

  const noteCheck = validateVisitMessage(input.note);
  if (!noteCheck.valid) return { ok: false, message: noteCheck.error ?? "Invalid note." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("respond_property_visit", {
    p_visit_id: input.visitId,
    p_action: input.action,
    p_proposed_start: proposedIso,
    p_note: noteCheck.value,
  });

  if (error) {
    if (isMissingVisitsSchemaError(error)) {
      return { ok: false, unavailable: true, message: "Visit scheduling is pending database activation." };
    }
    return { ok: false, message: error.message || "Could not update visit right now." };
  }

  revalidatePath("/dashboard/visits");
  revalidatePath("/owner/visits");
  revalidatePath("/dashboard/notifications");
  revalidatePath("/owner/notifications");
  return { ok: true, message: "Visit updated." };
}
