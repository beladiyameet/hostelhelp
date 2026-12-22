"use server";
import { record } from "@/lib/security/record";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireAuth } from "@/lib/auth/session";
const path="/account/security";
type State={error?:string; id?:string; qr?:string; secret?:string};
export async function enroll():Promise<State> {
 await requireAuth(path);
 const api=await createClient();
 const recent=await api.rpc("account_security_recent");
 if(recent.data!==true)return {error:"Sign in again before adding a factor."};
 const {data,error}=await api.auth.mfa.enroll({factorType:"totp",friendlyName:"Authenticator"});
 if(error||!data){
   const code=(error as {code?:string}|null)?.code;
   return {error:code==="mfa_totp_enroll_not_enabled"?"Authenticator enrollment is currently unavailable.":"Could not start enrollment."};
 }
 return {id:data.id,qr:data.totp.qr_code,secret:data.totp.secret};
}
export async function confirmEnrollment(_previous:State,form:FormData):Promise<State> {
 const user=await requireAuth(path);
 const api=await createClient();
 const recent=await api.rpc("account_security_recent");
 if(recent.data!==true)return {error:"Sign in again before confirming enrollment."};
 const factorId=String(form.get("id")??""),code=String(form.get("code")??"");
 if(!/^\d{6}$/.test(code))return {error:"Enter the six-digit code."};
 const {data:before,error:lookupError}=await api.auth.mfa.listFactors();
 if(lookupError||!before?.all.some(f=>f.factor_type==="totp"&&f.id===factorId&&f.status==="unverified"))
   return {error:"Start a new authenticator enrollment."};
 const {error}=await api.auth.mfa.challengeAndVerify({factorId,code});
 if(error)return {error:"Code could not be verified. Try a new code."};
 await record("auth.mfa_enrolled",user.id);
 redirect(path);
}
export async function removeFactor(_previous:State,form:FormData):Promise<State> {
 const user=await requireAuth(path);
 const api=await createClient();
 const recent=await api.rpc("account_security_recent");
 if(recent.data!==true)return {error:"Sign in again before removing a factor."};
 const factorId=String(form.get("id")??"");
 const {data:before,error:lookupError}=await api.auth.mfa.listFactors();
 const factor=before?.all.find(f=>f.factor_type==="totp"&&f.id===factorId);
 if(lookupError||!factor)return {error:"Authenticator is unavailable."};
 const {error}=await api.auth.mfa.unenroll({factorId});
 if(error)return {error:"Could not remove this factor."};
 if(factor.status==="verified")await record("auth.mfa_removed",user.id);
 redirect(path);
}
export async function revokeSessions(_previous:State,form:FormData):Promise<State> {
 const user=await requireAuth(path);
 const api=await createClient();
 const recent=await api.rpc("account_security_recent");
 if(recent.data!==true)return {error:"Sign in again before ending sessions."};
 const scope=form.get("scope");
 if(scope!=="local"&&scope!=="others"&&scope!=="global")return {error:"Invalid session scope."};
 const {error}=await api.auth.signOut({scope});
 if(error)return {error:"Session revocation could not be confirmed."};
 await record("auth.sessions_revoked",user.id, { operation: scope });
 redirect(scope==="others"?path:"/login?message=signed_out");
}
