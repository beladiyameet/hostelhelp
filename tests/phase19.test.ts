import { test } from "node:test";
import assert from "node:assert/strict";
import { publicRead, inventory, unread } from "@/lib/read-state";
import { ids, pairRoom, readDevice, recordVisit, rankStays } from "@/lib/discovery/tools";

const keys = Array.from({length:8},(_,i)=>"11111111-1111-4111-8111-11111111111"+i);
test("failed, hidden and missing public records",()=>{
  assert.equal(publicRead({code:"503"},false),"failed");
  assert.equal(publicRead({code:"42501"},false),"missing");
  assert.equal(publicRead(null,false),"missing");
  assert.equal(publicRead(null,true),"ready");
});
test("inventory failure is not sold out",()=>{
  assert.equal(inventory({},0),"unavailable");
  assert.equal(inventory(null,0),"empty");
  assert.equal(inventory(null,1),"ready");
});
test("notification count unavailable versus zero",()=>{
  assert.equal(unread({count:0,hasError:true}),null);
  assert.equal(unread({count:0,hasError:false}),0);
});
test("bounded validated comparison IDs",()=>{
  assert.deepEqual(ids(["bad",keys[0],...keys]),keys.slice(0,3));
});
test("pair rent and deposit on same eligible room",()=>{
  const rooms = [0,1,2].map(i=>({property_id:"a",available_beds:i,monthly_rent_inr:i*1000,security_deposit_inr:2000-i*1000}));
  assert.equal(pairRoom(rooms,"a")?.security_deposit_inr,1000);
  assert.equal(pairRoom(rooms,"b"),undefined);
});
test("recent stays expire and deduplicate, storage errors propagate to UI guard",()=>{
  const visits = keys.reduce((list,id)=>recordVisit(list,id,1),[] as {id:string;at:number}[]);
  const moved = recordVisit(visits,keys[3],2);
  assert.equal(moved.length,6);
  assert.equal(moved[0].id,keys[3]);
  assert.equal(new Set(moved.map(v=>v.id)).size,6);
  assert.deepEqual(readDevice(()=>JSON.stringify({enabled:true,visits}),31*86400000).visits,[]);
  assert.throws(()=>readDevice(()=>"{",1));
  assert.throws(()=>readDevice(()=>{throw Error("blocked");},1));
});
test("similar stays exclude self, incompatible and unavailable, rank deterministically",()=>{
  const source = {id:"a",cityId:"x",collegeSlug:"u",propertyType:"pg",genderPolicy:"boys",startingRentInr:5000,totalAvailableBeds:1} as const;
  const rows = [source,{...source,id:"c"},{...source,id:"b"},{...source,id:"d",genderPolicy:"girls" as const},{...source,id:"e",totalAvailableBeds:0},{...source,id:"f",collegeSlug:null}];
  assert.deepEqual(rankStays(source,rows).map(v=>v.id),["b","c","f"]);
  assert.deepEqual(rankStays(source,rows.reverse()).map(v=>v.id),["b","c","f"]);
});
