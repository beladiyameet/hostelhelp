"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Bookmark, Columns2, History, X } from "lucide-react";
import { createSavedSearchAction } from "@/app/saved-searches/actions";
import { sanitizeSavedSearchFilters } from "@/lib/discovery/saved-searches";
import { validateRecent } from "@/app/search/recent";
import { readDevice, recordVisit } from "@/lib/discovery/tools";
import { buildDiscoverySearchUrl, parseDiscoverySearchParams } from "@/lib/discovery/search-params";
import { isProtectedAppPath, isSupabaseSessionCookieName } from "@/lib/auth/redirects";
import { notify } from "@/components/ui/Feedback";

const key = "hostelhelp.discovery.v1";
const event = "hh-device";
const action = "inline-flex min-h-10 items-center justify-center gap-1 rounded-xl border border-border bg-card px-3 py-1 text-xs font-semibold text-primary hover:bg-secondary focus-visible:hh-keyboard-focus disabled:opacity-60";
type Device = ReturnType<typeof readDevice>;
function clean(url:string) {
  const raw = Object.fromEntries(new URLSearchParams(url.split("?")[1]));
  const filters = parseDiscoverySearchParams(raw);
  return buildDiscoverySearchUrl({...filters,locality:null,page:1});
}
function load() {
  const state = readDevice(() => localStorage.getItem(key),Date.now());
  state.searches = [...new Set(state.searches.map(clean))].filter(s => s !== "/search");
  state.saved = state.saved ? clean(state.saved) : "";
  return state;
}
function save(state:Device) {
  localStorage.setItem(key,JSON.stringify(state));
  window.dispatchEvent(new Event(event));
}

type Picked = {id:string; title:string};
let picks:Picked[] = [];
const empty:Picked[] = [];
const listeners = new Set<() => void>();
function subscribe(fn:()=>void) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}
function select(next:Picked[]) {
  picks = next;
  listeners.forEach(fn=>fn());
}
// Restore only the server-validated public entries, including after a reload.
export function ComparisonSelection({ entries }: { entries: Picked[] }) {
  useEffect(() => { select(entries); }, [entries]);
  return null;
}

function usePicks() {
  return useSyncExternalStore(subscribe,()=>picks,()=>empty);
}
export function CompareButton({id,title}:Picked) {
  const selected = usePicks();
  const active = selected.some(v=>v.id===id);
  return <div className="flex flex-wrap items-center gap-2"><button type="button" aria-pressed={active} aria-label={"Compare "+title}
    className={action+" aria-pressed:bg-secondary"} disabled={!active && selected.length>=3}
    onClick={()=>{
      if (active) select(picks.filter(v=>v.id!==id));
      else if (picks.length<3 && !picks.some(item => item.id === id)) { select([...picks,{id,title}]); notify("Added to comparison · "+picks.length+" of 3"); }
    }}><Columns2 size={15} aria-hidden />{active?"Remove from comparison":selected.length>=3?"Comparison full":"Compare"}</button>
    {active && selected.length>1 && <Link className="py-2 text-xs font-semibold text-primary underline" href={"/compare?ids="+selected.map(v=>v.id).join(",")}>Compare {selected.length} stays</Link>}
  </div>;
}

export function CompareTray() {
  const selected = usePicks();
  if (!selected.length) return null;
  return <aside aria-label="Selected stays" className="my-3 flex min-w-0 flex-wrap items-center gap-2 rounded-2xl border border-border bg-card p-3 text-sm shadow-xs">
    <strong>Compare {selected.length}/3</strong>
    {selected.map(item=><button type="button" className={action+" max-w-full"} key={item.id}
      onClick={()=>select(selected.filter(v=>v.id!==item.id))} aria-label={"Remove "+item.title}>
      <span className="min-w-0 max-w-36 truncate">{item.title}</span><X size={15} aria-hidden /></button>)}
    <button type="button" className={action} onClick={()=>select([])}>Clear</button>
    {selected.length>1?<Link className="rounded-xl bg-primary px-4 py-3 font-semibold text-primary-foreground" href={"/compare?ids="+selected.map(v=>v.id).join(",")}>Compare stays</Link>:<Link className="p-2 text-primary underline" href="/search">Choose another stay</Link>}
  </aside>;
}

export function DeviceCleanup() {
  useEffect(()=>{
    function clear() {
      select([]);
      try {
        localStorage.removeItem(key);
        localStorage.removeItem("hostelhelp.expense-estimates.v1");
        const draftKeys: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith("hh.msg-draft.v1:")) draftKeys.push(k);
        }
        for (const k of draftKeys) localStorage.removeItem(k);
      } catch { /* Storage blocked */ }
      window.dispatchEvent(new Event(event));
    }
    function sync(e:StorageEvent) { if ((e.key===key || e.key===null) && !e.newValue) select([]); }
    // An idle portal may still display private data after logout in another tab.
    // Recheck on focus and history restores where Cookie Store is unavailable.
    function checkSession() {
      if (!isProtectedAppPath(window.location.pathname)) return;
      const present = document.cookie.split(";").some((entry) => {
        const [name, value] = entry.trim().split("=");
        return value && isSupabaseSessionCookieName(name);
      });
      if (!present) window.location.replace("/login");
    }
    function cookieChange(e: CookieChangeEvent) {
      if (e.deleted.some(({ name }) => name && isSupabaseSessionCookieName(name))) {
        checkSession();
      }
    }
    window.cookieStore?.addEventListener("change", cookieChange);
    window.addEventListener("focus", checkSession);
    window.addEventListener("pageshow", checkSession);
    document.addEventListener("submit",onSubmit,true);
    function onSubmit(e:Event) { if(e.target instanceof HTMLFormElement && e.target.hasAttribute("data-signout")) clear(); }
    window.addEventListener("storage",sync);
    return () => {
      document.removeEventListener("submit", onSubmit, true);
      window.removeEventListener("storage", sync);
      window.cookieStore?.removeEventListener("change", cookieChange);
      window.removeEventListener("focus", checkSession);
      window.removeEventListener("pageshow", checkSession);
    };
  },[]);
  return null;
}

function label(url:string) {
  return Array.from(new URLSearchParams(url.split("?")[1]),([k,v])=>k.replace(/([A-Z])/g," $1")+" "+v.replaceAll("_"," ")).join(" · ");
}
export function DeviceTools({propertyId,search}:{propertyId?:string;search?:string}) {
  const panel = useRef<HTMLDetailsElement>(null);
  const [state,setState] = useState<Device|null>(null);
  const [recent,setRecent] = useState<Awaited<ReturnType<typeof validateRecent>>>([]);
  const [blocked,setBlocked] = useState(false);
  const current = search ? clean(search) : "/search";
  function change(update:(s:Device)=>void) {
    try {
      const s = load();
      update(s);
      save(s);
    } catch { setBlocked(true); }
  }
  useEffect(()=>{
    let version = 0;
    function refresh() {
      const token = ++version;
      setRecent([]);
      try {
        const s = load();
        setState(s);
        setBlocked(false);
        if (!panel.current?.open || !s.visits.length) return;
        validateRecent(s.visits.map(v=>v.id)).then(rows=>{
          if (version!==token) return;
          setRecent(rows);
          if (rows && rows.length<s.visits.length) {
            const latest = load();
            if (JSON.stringify(latest.visits)!==JSON.stringify(s.visits)) return;
            latest.visits = s.visits.filter(v=>rows.some(row=>row.id===v.id));
            save(latest);
          }
        }).catch(()=>{ if(version===token) setRecent(null); });
      } catch { setBlocked(true); }
    }
    function sync(e:StorageEvent) { if (!e.key || e.key===key) refresh(); }
    window.addEventListener("storage",sync);
    window.addEventListener(event,refresh);
    window.addEventListener("pageshow",refresh);
    const disclosure = panel.current;
    disclosure?.addEventListener("toggle",refresh);
    const initialize = window.setTimeout(()=>{
    try {
      const s = load();
      if (propertyId && s.enabled) s.visits = recordVisit(s.visits,propertyId,Date.now());
      if (s.history && current!=="/search") s.searches = [current,...s.searches.filter(v=>v!==current)].slice(0,6);
      if (s.enabled || s.history) {
        const next = JSON.stringify(s);
        if (localStorage.getItem(key)!==next) localStorage.setItem(key,next);
      }
    } catch { setBlocked(true); return; }
    refresh();
    },0);
    return ()=>{ clearTimeout(initialize); disclosure?.removeEventListener("toggle",refresh); version++; window.removeEventListener("storage",sync); window.removeEventListener(event,refresh); window.removeEventListener("pageshow",refresh); };
  },[propertyId,current]);
  return <div className="min-w-0 text-sm [overflow-wrap:anywhere]">
    <CompareTray />
    <details ref={panel} className="my-2 rounded-xl border border-border bg-card px-3">
      <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold text-primary"><History size={16} aria-hidden />Recently viewed &amp; saved searches<span className="ml-auto shrink-0" aria-hidden>⌄</span></summary>
      <div className="space-y-3 border-t border-border py-3">
        <p className="text-xs text-muted-foreground">Only on this device. Anyone using this browser can see saved items. Up to six stays for 30 days and six searches without free text. Clear here or sign out.</p>
        {blocked ? <p role="alert">Device storage unavailable. <button type="button" className={action} onClick={()=>{try{localStorage.removeItem(key);window.dispatchEvent(new Event(event));}catch{setBlocked(true);}}}>Reset local data</button></p> : state && <>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={action} onClick={()=>change(s=>{s.enabled=!s.enabled;s.visits=s.enabled && propertyId?[{id:propertyId,at:Date.now()}]:[];})}>{state.enabled?"Disable & clear stays":"Remember viewed stays"}</button>
            {state.enabled && <button type="button" className={action} onClick={()=>change(s=>{s.visits=[];})}>Clear stays</button>}
          </div>
          {state.enabled && (recent ? <div className="flex flex-wrap gap-2">{recent.map(v=><Link key={v.id} className={action+" min-w-0 max-w-full"} href={"/properties/"+v.id}>{v.title} · {v.city}</Link>)}</div>:<p role="status">Could not check current listings. Refresh to retry.</p>)}
          <div className="flex flex-wrap gap-2">
            <button type="button" className={action} onClick={()=>change(s=>{s.history=!s.history;s.searches=s.history && current!=="/search"?[current]:[];})}>{state.history?"Disable & clear searches":"Remember applied filters"}</button>
            {state.searches.length>0 && <button className={action} type="button" onClick={()=>change(s=>{s.searches=[];})}>Clear searches</button>}
            {current!=="/search" && <button className={action} type="button" onClick={()=>change(s=>{s.saved=current;})}>Save current filters</button>}
            {current!=="/search" && <button className={action} type="button" onClick={async ()=>{
              const name = window.prompt("Name this saved search (max 60 characters):");
              if (!name?.trim()) return;
              const raw = Object.fromEntries(new URLSearchParams(current.split("?")[1] ?? ""));
              const filters = sanitizeSavedSearchFilters({
                ...raw,
                amenities: raw.amenities ? raw.amenities.split(",") : undefined,
              });
              const res = await createSavedSearchAction({ name, filters: filters ?? {} });
              notify(res.message);
            }}><Bookmark size={14} aria-hidden />Save to account</button>}
          </div>
          {[state.saved,...state.searches].map((url,i)=>url && <div className="flex items-center justify-between gap-2" key={i+url}>
            <Link href={url} className="min-w-0 py-2 capitalize text-primary underline">{i?"Recent":"Saved"} · {label(url)}</Link>
            <button className={action} type="button" onClick={()=>change(s=>{if(i)s.searches=s.searches.filter(v=>v!==url);else s.saved="";})}>Remove</button>
          </div>)}
        </>}
      </div>
    </details>
  </div>;
}
