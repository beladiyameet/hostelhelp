"use client";
import { useState } from "react";
import { point, type Point } from "@/lib/maps/validation";
export function CurrentLocation({onLocation}:{onLocation:(p:Point)=>void}) {
  const [message,setMessage]=useState("");
  const [pending,setPending]=useState(false);
  return <div className="grid gap-1">
    <button type="button" disabled={pending} className="min-h-11 w-fit rounded-lg border border-border px-3 text-sm" onClick={()=>{
      if(!navigator.geolocation){setMessage("Location is unsupported in this browser.");return;}
      type Policy={allowsFeature:(name:string)=>boolean};
      const doc=document as Document & {permissionsPolicy?:Policy;featurePolicy?:Policy};
      if((doc.permissionsPolicy??doc.featurePolicy)?.allowsFeature("geolocation")===false){
        setMessage("Open this page directly to enable the location permission.");return;
      }
      setPending(true);setMessage("");
      navigator.geolocation.getCurrentPosition(({coords})=>{
        setPending(false);
        const p=point(coords.latitude,coords.longitude);
        if(p)onLocation(p);else setMessage("The browser returned an invalid location.");
      },error=>{
        setPending(false);
        setMessage(error.code===1?"Location permission denied. Enter a pin manually or open this page directly.":error.code===3?"Location request timed out.":"Your location is unavailable.");
      },{timeout:8000,maximumAge:0,enableHighAccuracy:false});
    }}>{pending?"Finding your location…":"Use current location"}</button>
    {message&&<p role="status" className="text-sm">{message} <a className="underline" href={typeof window!=="undefined"?window.location.pathname+window.location.search:"#"}>Open directly</a></p>}
  </div>;
}
