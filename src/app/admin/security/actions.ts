"use server";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
export async function changeAlert(form:FormData) {
 await requireRole(["admin"],"/admin/security");
 const id=String(form.get("id")??"");
 if(!/^[0-9a-f-]{36}$/i.test(id))redirect("/admin/security");
 const api=await createClient();
 const {error}=await api.rpc("center_alert_change",{
   p_id:id,p_revision:Number(form.get("revision")),p_action:form.get("action"),p_reason:form.get("reason"),
 });
 redirect("/admin/security?"+new URLSearchParams({event:id,notice:error?"failed":"updated"}));
}
