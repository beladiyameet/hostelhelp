import { boundedJson } from "@/lib/maps/request";
import { getCurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { point } from "@/lib/maps/validation";

type Candidate={lat:number;lng:number;label:string};
const cache=new Map<string,{until:number;data:Candidate[]}>();
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function POST(request:Request) {
  if(request.headers.get("origin")!==new URL(request.url).origin)return reply({error:"Forbidden"},403);
  const user=await getCurrentUser();
  if(!user)return reply({error:"Sign in to search addresses."},401);
  if(user.role!=="owner"&&user.role!=="admin")return reply({error:"Forbidden"},403);
  let input:unknown;
  try{const body=await boundedJson(request,1024);input=(body as {query?:unknown}|null)?.query;}catch{return reply({error:"Invalid address search."},400);}
  const query=typeof input==="string"?input.trim().replace(/\s+/g," "):"";
  if(query.length<3||query.length>150)return reply({error:"Use 3–150 characters."},400);
  const key=process.env.GEOAPIFY_GEOCODING_KEY;
  if(!key)return reply({error:"Address search is unavailable. Enter the address or pin manually."},503);
  const id=user.id+"|"+query.toLowerCase();
  const existing=cache.get(id);
  if(existing&&existing.until>Date.now())return reply({candidates:existing.data});
  const api=await createClient();
  const {data,error}=await api.rpc("reserve_geocode");
  if(error)return reply({error:"Address search unavailable."},error.code==="42501"?403:503);
  if(!data)return reply({error:"Address search limit reached. Try again later or place a pin manually."},429);
  const params=new URLSearchParams({text:query,filter:"countrycode:in",bias:"proximity:72.83,21.17",limit:"5",format:"json",apiKey:key});
  try{
    const response=await fetch("https://api.geoapify.com/v1/geocode/search?"+params,{
      cache:"no-store",redirect:"error",signal:AbortSignal.any([request.signal,AbortSignal.timeout(4500)]),
    });
    if(response.status===429)return reply({error:"Address provider quota reached. Place a pin manually."},429);
    if(!response.ok)return reply({error:"Address provider is unavailable."},502);
    const result=await response.json();
    if(!Array.isArray(result?.results))return reply({error:"Unexpected address provider response."},502);
    const data=result.results.slice(0,5).flatMap((row:Record<string,unknown>|null)=>{
      const p=point(row?.lat,row?.lon);
      const label=typeof row?.formatted==="string"?row.formatted.trim().slice(0,250):"";
      return p&&label?[{...p,label}]:[];
    });
    if(cache.size>=64)cache.delete(cache.keys().next().value!);
    cache.set(id,{until:Date.now()+90_000,data});
    return reply({candidates:data});
  }catch{return reply({error:"Address search did not respond. Try again or place a pin manually."},503);}
}
