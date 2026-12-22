import {point} from "./validation";
export function pinForm(form:FormData) {
 const lat=String(form.get("pinLatitude")??"").trim();
 const lng=String(form.get("pinLongitude")??"").trim();
 const consent=form.get("pinConsent")==="on";
 if(!lat&&!lng&&!consent)return {valid:true,pin:null,consent:false} as const;
 const pin=lat&&lng?point(Number(lat),Number(lng)):null;
 if(!pin)return {valid:false,pin:null,consent:false} as const;
 return {valid:true,pin,consent} as const;
}
