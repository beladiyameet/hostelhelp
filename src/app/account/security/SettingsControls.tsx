"use client";
import {useActionState} from "react";
import {enroll,confirmEnrollment,removeFactor,revokeSessions} from "./actions";

export function SettingsControls({factors}:{factors:{id:string;status:string}[]}) {
 const [setup,start,starting]=useActionState(enroll,{});
 const [activation,confirm,confirming]=useActionState(confirmEnrollment,{});
 const [removal,remove,removing]=useActionState(removeFactor,{});
 const [sessions,revoke,revoking]=useActionState(revokeSessions,{});
 return <div className="grid gap-5">
  <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
   <h2 className="font-semibold">Authenticator app</h2>
   <p className="text-sm text-muted-foreground">Keep your authenticator recovery options available. If you lose your only factor, contact HostelHelp support for account recovery.</p>
   {factors.map(f=><form key={f.id} action={remove} className="flex items-center justify-between gap-3">
     <input type="hidden" name="id" value={f.id}/><span>Authenticator · {f.status}</span><button disabled={removing} className="rounded-md border px-3 py-2">Remove</button>
   </form>)}
   {removal.error&&<p role="alert">{removal.error}</p>}
   {!setup.id&&<form action={start}><button disabled={starting} className="rounded-md bg-primary px-3 py-2 text-primary-foreground">Add authenticator</button></form>}
   {setup.error&&<p role="alert">{setup.error}</p>}
   {setup.id&&<form action={confirm} className="grid gap-2">
     <input type="hidden" name="id" value={setup.id}/>
     {setup.qr?.startsWith("data:image/svg+xml;utf-8,")&&
       // Supabase returns a provider-generated SVG data image.
       // eslint-disable-next-line @next/next/no-img-element
       <img width={176} height={176} src={setup.qr} alt="Scan with your authenticator app"/>}
     <p className="break-all text-sm">Manual setup key <code>{setup.secret}</code></p>
     <label className="grid gap-1">Six-digit code<input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required className="w-full max-w-48 rounded-md border p-2"/></label>
     <button className="w-fit rounded-md bg-primary px-3 py-2 text-primary-foreground" disabled={confirming}>Verify authenticator</button>
     {activation.error&&<p role="alert">{activation.error}</p>}
   </form>}
  </section>
  <form action={revoke} className="flex flex-wrap gap-2">
   {([["local","End current session"],["others","End other sessions"],["global","End all sessions"]] as const).map(([key,label])=><button key={key} name="scope" value={key} disabled={revoking} className="rounded-md border px-3 py-2">{label}</button>)}
   {sessions.error&&<p role="alert">{sessions.error}</p>}
  </form>
 </div>;
}
