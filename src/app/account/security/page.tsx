import { Suspense } from "react";
import Link from "next/link";
import { requireAuth,getDashboardPathForRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { SettingsControls } from "./SettingsControls";
const date=new Intl.DateTimeFormat("en-IN",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Kolkata"});
async function Content() {
 const user=await requireAuth("/account/security");
 const api=await createClient();
 const [factors,sessions,history]=await Promise.all([api.auth.mfa.listFactors(),api.rpc("account_session_summary"),api.rpc("personal_login_history")]);
 return <main className="mx-auto grid w-full max-w-3xl gap-5 px-4 py-8">
  <Link className="text-sm text-primary" href={getDashboardPathForRole(user.role)}>Back to dashboard</Link>
  <h1 className="text-3xl font-semibold">Account security</h1>
  {factors.error?<p role="alert">Authenticator settings are unavailable.</p>:<SettingsControls factors={factors.data.all.filter(f=>f.factor_type==="totp").map(({id,status})=>({id,status}))}/>}
  <section className="rounded-2xl border border-border bg-card p-5">
   <h2 className="font-semibold">Recent sessions</h2>
   <p className="text-sm text-muted-foreground">Session times come from Supabase. Up to 30 sessions are shown. Other services may honor a revoked token until it expires.</p>
   {sessions.error?<p role="alert">Session information is unavailable.</p>:!sessions.data?.length?<p>No sessions available.</p>:<ul className="mt-3 space-y-2">{sessions.data.map((s:{created_at:string;current_session:boolean},i:number)=><li key={i}>{date.format(new Date(s.created_at))} · {s.current_session?"Current session":"Other session"}</li>)}</ul>}
  </section>
  <section className="rounded-2xl border border-border bg-card p-5">
   <h2 className="font-semibold">Sign-in and recovery history</h2>
   {history.error?<p role="alert">History is unavailable.</p>:!history.data?.length?<p>No recorded activity.</p>:<ul className="mt-3 space-y-2">{history.data.map((e:{at:string;event_type:string},i:number)=><li key={i}>{date.format(new Date(e.at))} · {({"auth.login_succeeded":"Signed in","auth.password_changed":"Password changed","auth.recovery_verified":"Recovery verified"} as Record<string,string>)[e.event_type]}</li>)}</ul>}
  </section>
 </main>;
}
export default function Page(){return <Suspense fallback={<p role="status">Loading account security…</p>}><Content/></Suspense>;}
