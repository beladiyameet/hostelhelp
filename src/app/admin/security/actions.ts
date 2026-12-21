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

type RetentionState={message?:string;eligible?:number};
export async function previewRetention():Promise<RetentionState> {
 await requireRole(["admin"],"/admin/security");
 const api=await createClient();
 const {data,error}=await api.rpc("security_retention",{});
 if(error)return {message:"Preview unavailable. Sign in again and retry."};
 return {message:data.eligible+" events are eligible.",eligible:data.eligible};
}
export async function runRetention(_previous:RetentionState,form:FormData):Promise<RetentionState> {
 await requireRole(["admin"],"/admin/security");
 const api=await createClient();
 const confirmation=String(form.get("confirmation")??"");
 const limit=Number(form.get("limit"));
 if(confirmation!=="DELETE EXPIRED AUDIT EVENTS"||!Number.isInteger(limit)||limit<1||limit>500)
   return {message:"Enter the exact confirmation and a batch size from 1 to 500."};
 const {data,error}=await api.rpc("security_retention",{p_limit:limit,p_confirmation:confirmation});
 return {message:error?"Retention could not be completed. Sign in again and retry.":data.deleted+" expired events removed."};
}
