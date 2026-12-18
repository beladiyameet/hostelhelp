"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ArrowUp } from "lucide-react";

export function notify(message:string) {
  window.dispatchEvent(new CustomEvent("hh-success",{detail:message}));
}

const checkedLinks = new WeakSet<MouseEvent>();

export function useDirtyLinks(dirty:boolean) {
  useEffect(()=>{
    if (!dirty) return;
    function guard(event:MouseEvent) {
      const link = event.target instanceof Element && event.target.closest("a[href]");
      if (!(link instanceof HTMLAnchorElement) || event.defaultPrevented || event.metaKey || event.ctrlKey ||
        event.altKey || event.shiftKey || event.button || link.target === "_blank" || link.hasAttribute("download")) return;
      if (link.pathname===location.pathname && link.search===location.search && link.origin===location.origin) return;
      if (checkedLinks.has(event)) return;
      checkedLinks.add(event);
      if (!window.confirm("Leave this page and discard unsaved changes?")) {
        event.preventDefault();
        event.stopPropagation();
      }
    }
    document.addEventListener("click",guard,true);
    return ()=>document.removeEventListener("click",guard,true);
  },[dirty]);
}

export function Feedback() {
  const [message,setMessage] = useState("");
  const [network,setNetwork] = useState("");
  const [long,setLong] = useState(false);
  const path = usePathname();
  useEffect(()=>{
    let timer:number;
    const success = (e:Event)=>{
      const text = (e as CustomEvent<string>).detail;
      setMessage(text);
      clearTimeout(timer);
      timer = window.setTimeout(()=>setMessage(""),2800);
    };
    const signal = ()=>setNetwork(navigator.onLine ? "" : "You appear offline. Check your connection before saving.");
    const scroll = ()=>setLong(window.scrollY>window.innerHeight*1.5);
    signal();
    scroll();
    window.addEventListener("online",signal);
    window.addEventListener("offline",signal);
    window.addEventListener("scroll",scroll,{passive:true});
    window.addEventListener("hh-success",success);
    return ()=>{
      clearTimeout(timer);
      window.removeEventListener("online",signal);
      window.removeEventListener("offline",signal);
      window.removeEventListener("scroll",scroll);
      window.removeEventListener("hh-success",success);
    };
  },[]);
  return <>
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-3 top-20 z-50 mx-auto w-fit max-w-[90vw] rounded-xl bg-primary text-sm text-primary-foreground shadow-lg empty:hidden">
      {(network || message) && <p className="px-4 py-3">{network || message}</p>}
    </div>
    {long && ["/search","/terms","/privacy","/contact"].includes(path) &&
      <button type="button" className="fixed bottom-20 right-4 z-10 lg:bottom-5 grid size-11 place-items-center rounded-full border border-border bg-card text-primary shadow-md focus-visible:hh-keyboard-focus" aria-label="Back to top"
        onClick={()=>{
          const heading = document.querySelector("h1");
          if (heading) { heading.tabIndex=-1; heading.focus({preventScroll:true}); }
          window.scrollTo({top:0,behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
        }}><ArrowUp size={18} aria-hidden /></button>}
  </>;
}
