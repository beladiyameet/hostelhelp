"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { pinForm } from "@/lib/maps/form";
type State={message?:string;success?:boolean};
export async function saveLocation(_state:State,form:FormData):Promise<State>{
  const input=pinForm(form);
  if(!input.valid)return {message:"Enter both coordinates, or clear both fields and sharing consent."};
  const id=String(form.get("property")??"");
  if(!/^[0-9a-f-]{36}$/i.test(id))return {message:"Invalid property."};
  const api=await createClient();
  const {error}=await api.rpc("save_property_pin",{p_id:id,p_lat:input.pin?.lat??null,p_lng:input.pin?.lng??null,p_consent:input.consent});
  if(error)return {message:"The location could not be saved. Check your session and try again."};
  revalidatePath("/search");revalidatePath("/properties/"+id);revalidatePath("/owner/properties/"+id);
  return {message:"Location saved.",success:true};
}
export async function reviewLocation(_state:State,form:FormData):Promise<State>{
  const id=String(form.get("property")??"");
  const revision=String(form.get("revision")??"");
  const decision=form.get("decision");
  if(!/^[0-9a-f-]{36}$/i.test(id)||!/^\d{1,15}$/.test(revision)||(decision!=="verify"&&decision!=="reject"))
    return {message:"Invalid location decision."};
  const api=await createClient();
  const {error}=await api.rpc("review_property_pin",{p_id:id,p_revision:Number(revision),p_verified:decision==="verify"});
  if(error)return {message:"The pin may have changed or your authorization may have expired. Reload before deciding."};
  revalidatePath("/search");revalidatePath("/properties/"+id);
  return {message:decision==="verify"?"Location verified.":"Location rejected.",success:true};
}
