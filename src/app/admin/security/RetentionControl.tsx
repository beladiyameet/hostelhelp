"use client";
import { useActionState } from "react";
import { previewRetention,runRetention } from "./actions";

export function RetentionControl() {
 const [preview,load,loading]=useActionState(previewRetention,{});
 const [result,run,running]=useActionState(runRetention,{});
 return <section className="grid gap-4 rounded-2xl border border-border bg-card p-4">
   <h2 className="font-semibold">Audit retention</h2>
   <p className="text-sm text-muted-foreground">Preview expired events before removing a bounded batch. Alert-linked and critical history stays available for review.</p>
   <form action={load}><button disabled={loading} className="rounded-lg border px-3 py-2">Preview eligible events</button></form>
   {preview.message&&<p role="status">{preview.message}</p>}
   {preview.eligible!==undefined&&preview.eligible>0&&<form action={run} className="grid gap-3">
     <label className="grid gap-1 text-sm">Maximum events to remove<input className="w-32 rounded-lg border p-2" type="number" name="limit" min="1" max="500" defaultValue="100" required/></label>
     <label className="grid gap-1 text-sm">Type <strong>DELETE EXPIRED AUDIT EVENTS</strong><input className="w-full max-w-md rounded-lg border p-2" name="confirmation" required autoComplete="off"/></label>
     <button disabled={running} className="w-fit rounded-lg border border-destructive px-3 py-2 text-destructive">Remove expired events</button>
   </form>}
   {result.message&&<p role="status">{result.message}</p>}
 </section>;
}
