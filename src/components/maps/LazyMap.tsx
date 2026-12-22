"use client";
import dynamic from "next/dynamic";
export const LazyMap=dynamic(()=>import("./MapCanvas").then(m=>m.MapCanvas),{
  ssr:false,loading:()=> <p className="rounded-xl border border-border bg-muted p-4" role="status">Loading map…</p>,
});
