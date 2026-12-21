"use server";
import { cookies } from "next/headers";
import { recoveryCookie, validRecovery } from "@/lib/auth/recovery-proof";
import { recoverySigningKey } from "@/lib/auth/recovery-key";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { resolveRoleRedirectTarget } from "@/lib/auth/redirects";
import { record } from "@/lib/security/record";
export async function verifyFactor(_previous:{error?:string},form:FormData) {
 const api=await createClient();
 const code=String(form.get("code")??"");
 if(!/^\d{6}$/.test(code))return {error:"Enter the six-digit code."};
 const {data}=await api.auth.mfa.listFactors();
 const factorId=String(form.get("factor")??"");
 if(!data?.totp.some(f=>f.id===factorId&&f.status==="verified"))return {error:"Authenticator unavailable."};
 const {error}=await api.auth.mfa.challengeAndVerify({factorId,code});
 if(error)return {error:"Code could not be verified. Try a new code."};
 const {data:{user}}=await api.auth.getUser();
 if(!user)redirect("/login");
 const {data:profile}=await api.from("profiles").select("role,is_active,deleted_at").eq("id",user.id).maybeSingle();
 if(!profile?.is_active||profile.deleted_at)redirect("/login");

 const next=String(form.get("next")??"");
 if(next==="/reset-password"){
   const store=await cookies();
   const {data:claims}=await api.auth.getClaims();
   if(validRecovery(store.get(recoveryCookie)?.value??"",claims?.claims.session_id??"",recoverySigningKey(),Math.floor(Date.now()/1000))){
     redirect("/reset-password");
   }
 }
 await record("auth.login_succeeded",user.id);
 redirect(resolveRoleRedirectTarget(next,profile.role));
}
