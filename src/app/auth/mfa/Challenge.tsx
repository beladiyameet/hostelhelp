"use client";
import {useActionState} from "react";
import {verifyFactor} from "./actions";
export function Challenge({factors,next}:{factors:{id:string}[];next:string}) {
 const [state,verify,pending]=useActionState(verifyFactor,{error:""});
 return <form action={verify} className="grid gap-3">
  <input type="hidden" name="next" value={next}/>
  <label className="grid gap-1">Authenticator<select name="factor" className="rounded-lg border p-2">{factors.map((f,i)=><option key={f.id} value={f.id}>Authenticator {i+1}</option>)}</select></label>
  <label className="grid gap-1">Six-digit code<input className="rounded-lg border p-2" name="code" required inputMode="numeric" pattern="[0-9]{6}" autoComplete="one-time-code"/></label>
  {state.error&&<p role="alert">{state.error}</p>}
  <button disabled={pending} className="rounded-lg bg-primary p-2 text-primary-foreground">Verify and continue</button>
 </form>;
}
