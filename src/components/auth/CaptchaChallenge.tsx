"use client";
import { useEffect,useId,useRef,useState } from "react";
import Script from "next/script";

type Turnstile={ render:(element:HTMLElement,options:Record<string,unknown>)=>string; remove:(id:string)=>void; reset:(id:string)=>void };
function turnstile(){return (window as Window & {turnstile?:Turnstile}).turnstile;}
export function CaptchaChallenge({pending}:{pending:boolean}) {
 const siteKey=process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
 const [ready,setReady]=useState(false);
 const [message,setMessage]=useState("");
 const element=useRef<HTMLDivElement>(null);
 const widget=useRef<string|undefined>(undefined);
 const previouslyPending=useRef(false);
 const statusId=useId();
 useEffect(()=>{
   if(!siteKey||!ready||!element.current)return;
   const api=turnstile();
   if(!api)return;
   widget.current=api.render(element.current,{sitekey:siteKey,theme:"light",size:"flexible",
     callback:()=>setMessage(""),
     "expired-callback":()=>setMessage("Verification expired. Complete the new challenge."),
     "error-callback":()=>setMessage("Verification is unavailable. Reload the page to try again."),
   });
   return ()=>{if(widget.current)api.remove(widget.current);widget.current=undefined;};
 },[siteKey,ready]);
 useEffect(()=>{
   if(previouslyPending.current&&!pending&&widget.current)turnstile()?.reset(widget.current);
   previouslyPending.current=pending;
 },[pending]);
 if(!siteKey)return null;
 return <div className="space-y-1">
   <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
     onReady={()=>setReady(true)} onError={()=>setMessage("Verification could not load. Reload to try again.")}/>
   <div ref={element} aria-describedby={statusId}/>
   <p className="text-sm text-muted-foreground" id={statusId} role="status">{message||(!ready?"Loading verification…":"")}</p>
 </div>;
}
