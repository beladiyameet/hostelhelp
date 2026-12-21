"use client";
import { useRef } from "react";
import type { ReactNode } from "react";

export function FilterPanel({label,children}:{label:string;children:ReactNode}) {
 const dialog=useRef<HTMLDialogElement>(null);
 return (
   <div className="rounded-2xl border border-border bg-card p-4">
     <details className="hidden md:block">
       <summary className="cursor-pointer font-medium">{label}</summary>
       {children}
     </details>
     <button type="button" className="w-full text-left font-medium md:hidden" onClick={()=>dialog.current?.showModal()}>
       {label}
     </button>
     <dialog ref={dialog} className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[85dvh] w-full max-w-none overflow-auto rounded-t-2xl border border-border bg-card p-4 text-card-foreground backdrop:bg-black/40" aria-label="Security event filters">
       <header className="flex items-center justify-between gap-3">
         <h2 className="font-semibold">Security event filters</h2>
         <button type="button" className="rounded-lg border px-3 py-2 text-sm" onClick={()=>dialog.current?.close()}>Close</button>
       </header>
       {children}
     </dialog>
   </div>
 );
}
