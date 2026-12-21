import { createClient } from "@/lib/supabase/server";
import { centerQuery,csvCell,type Query } from "@/lib/security/center";
const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"};
export async function POST(request:Request) {
 if(request.headers.get("origin")!==new URL(request.url).origin)return new Response("Forbidden",{status:403,headers});
 if(!request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded"))return new Response("Unsupported request",{status:415,headers});
 const body=await request.text();
 if(body.length>4096)return new Response("Invalid request",{status:400,headers});
 let args;
 try{args=centerQuery(Object.fromEntries(new URLSearchParams(body)) as Query).args;}
 catch{return new Response("Invalid date range",{status:400,headers});}
 const api=await createClient();
 const {data,error}=await api.rpc("center_export",args);
 if(error)return new Response(error.code==="42501"?"Administrator access and recent sign-in are required.":"Export unavailable.",{status:error.code==="42501"?403:error.code==="P0429"?429:503,headers});
 if(data.too_many)return new Response("More than 5,000 events match. Narrow the date range or filters.",{status:422,headers});
 const fields=["id","at","type","category","severity","outcome","actor_role","actor_hint","target_type","target_hint","reason"];
 const csv=[fields.map(csvCell).join(","),...data.rows.map((r:Record<string,unknown>)=>fields.map(k=>csvCell(r[k])).join(","))].join("\r\n");
 return new Response("\ufeff"+csv,{headers:{...headers,"Content-Type":"text/csv; charset=utf-8","Content-Disposition":'attachment; filename="hostelhelp-security.csv"'}});
}
