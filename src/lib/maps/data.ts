import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getAnonPublicSupabaseClient } from "@/lib/supabase/public";
import { point,directions } from "./validation";
export async function readPin(id:string){
  const api=await createClient();
  const {data,error}=await api.rpc("read_property_pin",{p_id:id});
  return {pin:data?.[0]??null,loadError:Boolean(error)};
}
export async function publicLocation(id:string,college:string|null=null){
  const api=getAnonPublicSupabaseClient();
  const {data}=await api.rpc("published_property_pin",{p_id:id});
  const pin=point(data?.[0]?.latitude,data?.[0]?.longitude);
  if(!pin)return null;
  const result=await api.rpc("public_college_distance",{p_id:id,p_college:college});
  return {links:directions(pin),distance:!result.error&&typeof result.data==="number"?result.data:null};
}
