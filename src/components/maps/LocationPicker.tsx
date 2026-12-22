"use client";
import { useEffect, useState } from "react";
import { point } from "@/lib/maps/validation";
import { LazyMap } from "./LazyMap";
import { CurrentLocation } from "./CurrentLocation";

type Candidate={lat:number;lng:number;label:string};
export type PinDraft={latitude:number;longitude:number;consent:boolean;verified:boolean;revision:number};
export function LocationPicker({initial,editing=false}:{initial?:PinDraft|null;editing?:boolean}){
  const [open,setOpen]=useState(editing);
  const [lat,setLat]=useState(initial?String(initial.latitude):"");
  const [lng,setLng]=useState(initial?String(initial.longitude):"");
  const [consent,setConsent]=useState(initial?.consent??false);
  const [query,setQuery]=useState("");
  const [results,setResults]=useState<{query:string;candidates:Candidate[];message?:string}|null>(null);
  const text=query.trim();
  const pin=lat.trim()&&lng.trim()?point(Number(lat),Number(lng)):null;
  useEffect(()=>{
    if(text.length<3)return;
    const controller=new AbortController();
    const timer=setTimeout(async()=>{
      try{
        const response=await fetch("/api/geocode",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({query:text}),signal:controller.signal});
        const data=await response.json();
        if(!controller.signal.aborted)setResults({query:text,candidates:data.candidates??[],message:data.error});
      }catch{
        if(!controller.signal.aborted)setResults({query:text,candidates:[],message:"Address search unavailable."});
      }
    },425);
    return ()=>{clearTimeout(timer);controller.abort();};
  },[text]);
  const current=results?.query===text?results:null;
  return <fieldset className="min-w-0 space-y-3 rounded-xl border border-border p-4">
    <legend className="px-2 font-semibold">Property location</legend>
    {!open?<><p className="text-sm text-muted-foreground">A pin is optional. Your street address follows the existing listing policy.</p>
      <button type="button" className="rounded-lg border px-3 py-2 text-sm" onClick={()=>setOpen(true)}>Add a location pin</button></>:<>
      <p className="text-sm text-muted-foreground">Search terms and viewed map areas go to Geoapify. Your pin stays private until you consent and an administrator verifies it.</p>
      <label className="grid gap-1 text-sm">Search an address<input value={query} onChange={e=>setQuery(e.target.value)} maxLength={150}
        onKeyDown={e=>{if(e.key==="Enter")e.preventDefault()}} className="rounded-lg border border-input px-3 py-2"/></label>
      {text.length>=3&&<p className="text-sm" role="status">{current?.message??(!current?"Searching addresses…":current.candidates.length?"Select an address or place the pin yourself.":"No address matches. Enter coordinates or place a pin.")}</p>}
      <ul className="space-y-2">{current?.candidates.map((c,i)=><li key={i}><button type="button" className="rounded-lg border px-3 py-2 text-left text-sm"
       onClick={()=>{setLat(String(c.lat));setLng(String(c.lng));setQuery("");}}>{c.label}</button></li>)}</ul>
      <LazyMap pin={pin||null} onPin={p=>{setLat(p.lat.toFixed(6));setLng(p.lng.toFixed(6));}}/>
      <CurrentLocation onLocation={p=>{setLat(p.lat.toFixed(6));setLng(p.lng.toFixed(6));}}/>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="grid min-w-0 gap-1 text-sm">Latitude<input className="min-w-0 rounded-lg border border-input px-3 py-2" name="pinLatitude" type="number" step="any" min="-90" max="90" value={lat} onChange={e=>setLat(e.target.value)}/></label>
        <label className="grid min-w-0 gap-1 text-sm">Longitude<input className="min-w-0 rounded-lg border border-input px-3 py-2" name="pinLongitude" type="number" step="any" min="-180" max="180" value={lng} onChange={e=>setLng(e.target.value)}/></label>
      </div>
      <p className="text-sm" role="status">{pin?pin.lat.toFixed(6)+", "+pin.lng.toFixed(6):"No valid pin selected."}</p>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="pinConsent" checked={consent} onChange={e=>setConsent(e.target.checked)} className="mt-1"/>
        Allow public sharing of this exact pin after verification.
      </label>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="rounded-lg border px-3 py-2 text-sm" onClick={()=>{setLat("");setLng("");setConsent(false);}}>Clear pin</button>
        <button type="button" className="rounded-lg border px-3 py-2 text-sm" onClick={()=>{
          setLat(initial?String(initial.latitude):"");setLng(initial?String(initial.longitude):"");setConsent(initial?.consent??false);
          setQuery("");if(!editing)setOpen(false);
        }}>Cancel pin changes</button>
      </div>
    </>}
  </fieldset>;
}
