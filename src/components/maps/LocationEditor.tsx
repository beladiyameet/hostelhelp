"use client";
import { useActionState } from "react";
import { LocationPicker, type PinDraft } from "./LocationPicker";
import { saveLocation,reviewLocation } from "./location-actions";
export function LocationEditor({id,pin,loadError}:{id:string;pin:PinDraft|null;loadError:boolean}){
 const [state,save,pending]=useActionState(saveLocation,{});
 if(loadError)return <p role="status">Location editing is currently unavailable.</p>;
 return <form action={save} className="mb-4 space-y-3">
   <input name="property" type="hidden" value={id}/>
   <LocationPicker initial={pin} editing/>
   <button disabled={pending} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Save location</button>
   {state.message&&<p role="status">{state.message}</p>}
 </form>;
}
export function LocationReview({id,pin,loadError,address}:{id:string;pin:PinDraft|null;loadError:boolean;address:string}){
 const [state,review,pending]=useActionState(reviewLocation,{});
 return <section className="my-4 space-y-3 rounded-xl border border-border bg-card p-4">
   <h2 className="font-semibold">Submitted property pin</h2>
   <p className="wrap-anywhere text-sm text-muted-foreground">{address}</p>
   {loadError?<p role="alert">The location could not be read.</p>:!pin?<p>No coordinates submitted.</p>:<>
     <p className="text-sm">{pin.latitude}, {pin.longitude} · {pin.consent?"Public sharing requested":"Private"} · {pin.verified?"Verified":"Unverified"}</p>
     <form action={review} className="flex flex-wrap gap-2">
       <input name="property" type="hidden" value={id}/><input name="revision" type="hidden" value={pin.revision}/>
       <button disabled={pending} name="decision" value="verify" className="rounded-lg bg-primary px-3 py-2 text-sm text-primary-foreground">Verify pin</button>
       <button disabled={pending} name="decision" value="reject" className="rounded-lg border px-3 py-2 text-sm">Reject pin</button>
     </form>
     {state.message&&<p role="status">{state.message}</p>}
   </>}
 </section>;
}
