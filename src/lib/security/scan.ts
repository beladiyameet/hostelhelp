import "server-only";
import { createConnection } from "node:net";

import { execFile } from "node:child_process";
import { mkdtemp,writeFile,unlink,rmdir } from "node:fs/promises";
import { delimiter, dirname, join } from "node:path";
import { createRequire } from "node:module";
import { promisify } from "node:util";

const execute=promisify(execFile);
export async function inspectPdfStructure(bytes:Buffer) {
 const executable=process.env.HOSTELHELP_QPDF_PATH;
 const scratch=process.env.HOSTELHELP_UPLOAD_TEMP;
 if(!executable||!scratch)return "unavailable";
 let directory:string|undefined;
 try{
   directory=await mkdtemp(join(scratch,"hostelhelp-pdf-"));
   const file=join(directory,"evidence.pdf");
   await writeFile(file,bytes,{mode:0o600,flag:"wx"});
   await execute(executable,["--check",file],{timeout:5000,maxBuffer:65536,windowsHide:true});
   return "valid";
 }catch(error){
   return typeof (error as {code?:unknown}).code==="number"?"invalid":"unavailable";
 }finally{
   if(directory){ await unlink(join(directory,"evidence.pdf")).catch(()=>{}); await rmdir(directory).catch(()=>{}); }
 }
}

export async function loadImageDecoder() {
 if(process.platform==="win32"&&process.arch==="x64") {
   try {
     const resolvePackage=createRequire(join(process.cwd(),"package.json"));
     const runtime=dirname(resolvePackage.resolve("@img/sharp-libvips-win32-x64/lib"));
     const search=(process.env.PATH??"").split(delimiter);
     if(!search.includes(runtime))process.env.PATH=[runtime,...search].join(delimiter);
   } catch {
     // Installations with a self-contained native addon can still load normally.
   }
 }
 return import("sharp").catch(()=>null);
}

const imageTypes={jpeg:"image/jpeg",png:"image/png",webp:"image/webp"} as const;
export async function inspectUpload(bytes:Buffer,name:string,declared:string,evidence:boolean,allowPdf=true) {
 const extension=name.toLowerCase().split(".").at(-1)?.replace(/^jpg$/,"jpeg");
 if(extension==="pdf"&&evidence&&allowPdf) {
   if(declared!=="application/pdf"||!/^%PDF-[12]\.\d/.test(bytes.subarray(0,12).toString("ascii"))
       ||!/%%EOF\s*$/.test(bytes.subarray(-1024).toString("latin1")))return null;
   return {mime:"application/pdf",extension:"pdf",bytes};
 }
 if(extension!=="jpeg"&&extension!=="png"&&extension!=="webp")return null;
 if(evidence&&extension==="webp")return null;
 const decoderModule=await loadImageDecoder();
 if(!decoderModule)return "unavailable" as const;
 try{
   const mime=imageTypes[extension];
   if(declared!==mime)return null;
   const { default: sharp }=decoderModule;
   const decoder=sharp(bytes,{limitInputPixels:12_000_000,failOn:"warning",animated:false});
   const data=await decoder.metadata();
   if(data.format!==extension||!data.width||!data.height||data.width>6000||data.height>6000||(data.pages??1)!==1)return null;
   const normalized=await decoder.rotate().toFormat(extension).toBuffer();
   return {mime,extension,bytes:normalized};
 }catch{return null;}
}
export const MAX_SCAN_BYTES = 10 * 1024 * 1024;
export function scanFile(bytes:Buffer):Promise<"clean"|"rejected"|"unavailable"> {
 if(bytes.length>MAX_SCAN_BYTES)return Promise.resolve("rejected");
 const host=process.env.HOSTELHELP_CLAMD_HOST;
 const port=Number(process.env.HOSTELHELP_CLAMD_PORT??3310);
 if((host!=="127.0.0.1"&&host!=="::1")||!Number.isInteger(port)||port<1||port>65535)return Promise.resolve("unavailable");
 return new Promise(resolve=>{
   const socket=createConnection({host,port});
   let reply="";
   let finished=false;
   const timer=setTimeout(()=>finish("unavailable"),6000);
   function finish(result:"clean"|"rejected"|"unavailable"){
     if(finished)return;
     finished=true;
     clearTimeout(timer);
     socket.destroy();
     resolve(result);
   }
   socket.once("connect",()=>{
     const frame=Buffer.alloc(4);
     frame.writeUInt32BE(bytes.length);
     socket.write("zINSTREAM\0");
     socket.write(frame);
     socket.write(bytes);
     socket.write(Buffer.alloc(4));
   });
   socket.on("data",data=>{
     reply+=data.toString("utf8");
     if(reply.length>512)return finish("unavailable");
     if(!reply.includes("\0"))return;
     const line=reply.split("\0")[0];
     finish(line==="stream: OK"?"clean":/^stream: .+ FOUND$/.test(line)?"rejected":"unavailable");
   });
   socket.once("error",()=>finish("unavailable"));
   socket.once("end",()=>finish("unavailable"));
 });
}
