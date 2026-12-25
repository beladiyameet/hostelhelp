export const SECURE_UPLOADS_UNAVAILABLE = "File uploads are temporarily unavailable.";

export async function uploadValidatedFile(property:string,type:"image"|"evidence",file:File) {
 const url="/api/secure-upload?"+new URLSearchParams({property,type,name:file.name});
 const res=await fetch(url,{method:"POST",headers:{"Content-Type":file.type||"application/octet-stream"},body:file});
 const data=await res.json().catch(()=>null);
 return res.ok&&typeof data?.path==="string"?
   {path:data.path as string,error:null}:
   {path:null,error:typeof data?.message==="string"?data.message as string:"Upload failed. Try again."};
}
