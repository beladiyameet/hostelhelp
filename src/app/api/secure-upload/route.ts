import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { secureUploadsEnabled } from "@/lib/security/upload-availability";
import { SECURE_UPLOADS_UNAVAILABLE } from "@/lib/security/upload-client";
import { record } from "@/lib/security/record";
import { inspectPdfStructure,inspectUpload,scanFile } from "@/lib/security/scan";
const headers={"Cache-Control":"private, no-store"};
const failure=(message:string,status:number)=>Response.json({message},{status,headers});

export async function POST(request:Request) {
 if (!secureUploadsEnabled()) return failure(SECURE_UPLOADS_UNAVAILABLE, 503);
 const url=new URL(request.url);
 if(request.headers.get("origin")!==url.origin)return failure("Forbidden",403);
 const property=url.searchParams.get("property")??"";
 const evidence=url.searchParams.get("type")==="evidence";
 if(!/^[a-f0-9-]{36}$/i.test(property))return failure("Invalid property.",400);
 const name=url.searchParams.get("name")??"";
 if(!name||name.length>180)return failure("Invalid filename.",400);
 const max=(evidence?10:5)*1024*1024;
 const reader=request.body?.getReader();
 if(!reader)return failure("Choose a file.",400);
 const api=await createClient();
 const {data:{user}}=await api.auth.getUser();
 if(!user)return failure("Sign in before uploading.",401);
 const reservation=await api.rpc("reserve_scanned_upload",{p_property:property});
 if(reservation.error)return failure("Upload unavailable for this property.",reservation.error.code==="42501"?403:503);
 if(!reservation.data)return failure("Upload limit reached. Try again in a few minutes.",429);
 const operation=evidence?"evidence":"image";
 const chunks:Buffer[]=[];
 let size=0;
 try{
   let timedOut=false; const stop=setTimeout(()=>{timedOut=true; void reader.cancel().catch(()=>{});},15000);
   try{
     while(true){
       const chunk=await reader.read();
       if(chunk.done)break;
       size+=chunk.value.length;
       if(size>max){await reader.cancel();return failure("File is too large.",413);}
       chunks.push(Buffer.from(chunk.value));
     }
   }finally{clearTimeout(stop);} if(timedOut)return failure("Upload timed out.",408);
 }catch{return failure("Upload interrupted.",400);}
 const original=Buffer.concat(chunks,size);
 const type=request.headers.get("content-type")??"";
 const file=await inspectUpload(original,name,type,evidence);
 if(file==="unavailable"){
   await record("upload.scan_unavailable",user.id,{operation},property);
   return failure("Image verification is unavailable. Try again later.",503);
 }
 if(!file||file.bytes.length>max){
   await record("upload.rejected",user.id,{operation},property);
   return failure("File content does not match a supported format.",415);
 }
 const result=await scanFile(original);
 const second=result==="clean"&&file.bytes!==original?await scanFile(file.bytes):result;
 if(second!=="clean"){
   await record(second==="rejected"?"upload.rejected":"upload.scan_unavailable",user.id,{operation},property);
   return failure(second==="rejected"?"File was rejected by the security scanner.":"File scanning is unavailable. Try again later.",second==="rejected"?422:503);
 }
 if(file.mime==="application/pdf"){
   const structure=await inspectPdfStructure(file.bytes);
   if(structure!=="valid"){
     await record(structure==="invalid"?"upload.rejected":"upload.scan_unavailable",user.id,{operation},property);
     return failure(structure==="invalid"?"PDF structure could not be verified.":"PDF verification is unavailable.",structure==="invalid"?415:503);
   }
 }
 const [access,listing]=await Promise.all([api.rpc("hh_session_active"),api.from("properties").select("id").eq("id",property)
    .eq("owner_id",user.id).is("archived_at",null).neq("status","suspended").maybeSingle()]);
 if(access.data!==true||!listing.data)return failure("Upload no longer authorized.",403);
 const path=user.id+"/"+property+"/"+crypto.randomUUID()+"."+file.extension;
 const bucket=evidence?"verification-evidence":"property-images";
 const upload=await createAdminClient().storage.from(bucket).upload(path,file.bytes,{contentType:file.mime,upsert:false});
 if(upload.error)return failure("The scanned file could not be saved.",503);
 await record("upload.accepted",user.id,{operation},property);
 return Response.json({path},{headers});
}
