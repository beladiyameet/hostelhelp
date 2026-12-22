import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:net";

import {centerQuery,csvCell} from "@/lib/security/center";
import {inspectUpload,loadImageDecoder,MAX_SCAN_BYTES,scanFile} from "@/lib/security/scan";
import {captchaInput} from "@/lib/security/captcha";

test("IST presets and fixed inclusive calendar dates",()=>{
 const now=Date.parse("2026-12-20T19:00:00Z");
 const a=centerQuery({period:"today"},now);
 assert.deepEqual([a.start,a.end],["2026-12-21","2026-12-21"]);
 assert.equal(a.args.p_start,"2026-12-20T18:30:00.000Z");
 assert.equal(a.args.p_end,"2026-12-21T18:30:00.000Z");
 assert.deepEqual(centerQuery({start:a.start,end:a.end},now+86400000),a);
 assert.throws(()=>centerQuery({start:"2024-01-01",end:"2026-01-01"},now));
 assert.throws(()=>centerQuery({start:"2026-01-02",end:"2026-01-01"},now));
 assert.throws(()=>centerQuery({start:"2026-02-31",end:"2026-03-05"},now));
});

test("CSV protects formula prefixes and encodes quotes and Unicode",()=>{
 assert.equal(csvCell("  =1+1"),"\"'  =1+1\"");
 assert.equal(csvCell('Surat, "ગુજરાત"'),'"Surat, ""ગુજરાત"""');
 assert.equal(csvCell("@sum"),"\"'@sum\"");
});

test("actual PNG decoding and MIME checks",async()=>{
 const decoder=await loadImageDecoder();
 assert.ok(decoder,"Native image decoder must load");
 const png=await decoder.default({create:{width:16,height:16,channels:3,background:"white"}}).png().toBuffer();
 const valid=await inspectUpload(png,"ok.png","image/png",false);
 assert.ok(valid&&valid!=="unavailable");
 assert.equal(valid.mime,"image/png");
 assert.equal((await decoder.default(valid.bytes).metadata()).width,16);
 const tooWide=await decoder.default({create:{width:6001,height:1,channels:3,background:"white"}}).png().toBuffer();
 assert.equal(await inspectUpload(tooWide,"wide.png","image/png",false),null);
 assert.equal(await inspectUpload(png,"wrong.jpg","image/jpeg",false),null);
 assert.equal(await inspectUpload(png.subarray(0,20),"truncated.png","image/png",false),null);
 assert.equal(await inspectUpload(png,"bad.png","image/jpeg",false),null);
 assert.equal(await inspectUpload(Buffer.from("%PDF-1.7\nunfinished"),"bad.pdf","application/pdf",true),null);
});

test("mandatory CAPTCHA rejects missing configuration, empty and invalid input",()=>{
 const previous=process.env.HOSTELHELP_CAPTCHA_REQUIRED;
 const site=process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
 try{
   process.env.HOSTELHELP_CAPTCHA_REQUIRED="true";
   delete process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
   const form=new FormData();
   assert.equal(captchaInput(form).ok,false);
   process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY="synthetic";
   assert.equal(captchaInput(form).ok,false);
   form.set("cf-turnstile-response","t".repeat(2049));
   assert.equal(captchaInput(form).ok,false);
   form.set("cf-turnstile-response","synthetic");
   assert.equal(captchaInput(form).ok,true);
 }finally{
   if(previous===undefined)delete process.env.HOSTELHELP_CAPTCHA_REQUIRED;
   else process.env.HOSTELHELP_CAPTCHA_REQUIRED=previous;
   if(site===undefined)delete process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
   else process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY=site;
 }
});

test("oversized buffer is rejected internally before contacting scanner",async()=>{
 const previousHost=process.env.HOSTELHELP_CLAMD_HOST;
 process.env.HOSTELHELP_CLAMD_HOST="127.0.0.1";
 try{assert.equal(await scanFile(Buffer.alloc(MAX_SCAN_BYTES+1)),"rejected");}
 finally{
   if(previousHost===undefined)delete process.env.HOSTELHELP_CLAMD_HOST;
   else process.env.HOSTELHELP_CLAMD_HOST=previousHost;
 }
});

test("missing scanner configuration blocks publication",async()=>{
 const previous=process.env.HOSTELHELP_CLAMD_HOST;
 delete process.env.HOSTELHELP_CLAMD_HOST;
 try{assert.equal(await scanFile(Buffer.from("synthetic")),"unavailable");}
 finally{if(previous!==undefined)process.env.HOSTELHELP_CLAMD_HOST=previous;}
});

test("unresponsive local scanner connection fails closed",async()=>{
 const previousHost=process.env.HOSTELHELP_CLAMD_HOST;
 const previousPort=process.env.HOSTELHELP_CLAMD_PORT;
 const server=createServer(socket=>socket.resume());
 await new Promise<void>((resolve,reject)=>server.once("error",reject).listen(0,"127.0.0.1",resolve));
 try{
   const address=server.address();
   assert.ok(address&&typeof address!=="string");
   process.env.HOSTELHELP_CLAMD_HOST="127.0.0.1";
   process.env.HOSTELHELP_CLAMD_PORT=String(address.port);
   assert.equal(await scanFile(Buffer.from("synthetic")),"unavailable");
 }finally{
   await new Promise<void>(resolve=>server.close(()=>resolve()));
   if(previousHost===undefined)delete process.env.HOSTELHELP_CLAMD_HOST;
   else process.env.HOSTELHELP_CLAMD_HOST=previousHost;
   if(previousPort===undefined)delete process.env.HOSTELHELP_CLAMD_PORT;
   else process.env.HOSTELHELP_CLAMD_PORT=previousPort;
 }
});
