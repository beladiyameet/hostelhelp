import assert from "node:assert/strict";
import test from "node:test";
import {bounds,directions,filterEligibleColleges,point,propertyHref,radius,radiusMeters,viewMode,MAP_LIMIT} from "@/lib/maps/validation";
import {pinForm} from "@/lib/maps/form";
import {buildDiscoverySearchUrl,parseDiscoverySearchParams} from "@/lib/discovery/search-params";

test("map points require finite paired numeric coordinates",()=>{
  assert.deepEqual(point(21.17,72.83),{lat:21.17,lng:72.83});
  assert.equal(point(Infinity,0),null);
  assert.equal(point(21,NaN),null);
  assert.equal(point(21,null),null);
  assert.equal(point(90.1,180),null);
});
test("bounds reject antimeridian, degenerate and partial conditions",()=>{
  assert.ok(bounds({south:21,west:72,north:22,east:73}));
  assert.equal(bounds({south:21,west:179,north:22,east:-179}),null);
  assert.equal(bounds({south:21,west:72,north:21,east:73}),null);
  assert.equal(bounds({south:21,west:72,north:22}),null);
});
test("radius, view and search filters survive URL round trips",()=>{
  const filters=parseDiscoverySearchParams({city:"surat",college:"campus",roomType:"twin_sharing",minRent:"5000",view:"split",radiusKm:"3",page:"2"});
  const url=new URL(buildDiscoverySearchUrl(filters),"https://hostelhelp.local");
  assert.deepEqual(parseDiscoverySearchParams(Object.fromEntries(url.searchParams)),filters);
  assert.equal(radius("4"),null);
  assert.equal(viewMode("anything"),"grid");
  assert.equal(MAP_LIMIT,200);
});
test("directions use fixed domains and safe property return links",()=>{
  const urls=directions({lat:21,lng:72});
  assert.equal(new URL(urls!.google).hostname,"www.google.com");
  assert.equal(new URL(urls!.osm).hostname,"www.openstreetmap.org");
  assert.equal(directions({lat:NaN,lng:72}),null);
  const link=propertyHref("c1000000-0000-4000-8000-000000000001","//untrusted.invalid");
  assert.equal(new URL(link,"https://hostelhelp.local").searchParams.get("from"),"/search");
});
test("sharing consent requires valid coordinates and can be cleared",()=>{
 const form=new FormData();
 assert.deepEqual(pinForm(form),{valid:true,pin:null,consent:false});
 form.set("pinConsent","on");
 assert.equal(pinForm(form).valid,false);
 form.set("pinLatitude","21");
 form.set("pinLongitude","72");
 assert.deepEqual(pinForm(form),{valid:true,pin:{lat:21,lng:72},consent:true});
});

test("map and grid have independent page caps with the same ordered search constraints",async()=>{
  const {readSearchPage}=await import("@/lib/discovery/search-read");
  const transactions:{rpc?:string;range?:[number,number];orders:string[];filters:string[]}[]=[];
  function query(rpc?:string) {
    const call:{rpc?:string;range?:[number,number];orders:string[];filters:string[]}={rpc,orders:[],filters:[]};
    transactions.push(call);
    const builder={
      select:()=>builder,
      eq:(k:string)=>{call.filters.push(k);return builder;},
      not:(k:string)=>{call.filters.push(k);return builder;},
      order:(k:string)=>{call.orders.push(k);return builder;},
      range:(lo:number,hi:number)=>{
        call.range=[lo,hi];
        return Promise.resolve({data:Array.from({length:hi-lo+1},()=>({id:"public-fixture"})),count:215,status:200});
      },
    };
    return builder;
  }
  const api={rpc:(name:string)=>query(name),from:()=>query()};
  const filters=parseDiscoverySearchParams({city:"surat",roomType:"twin_sharing",minRent:"5000",page:"2"});
  const fake=api as unknown as Parameters<typeof readSearchPage>[0];
  const map=await readSearchPage(fake,filters,{amenities:[]},"id",{map:true});
  const grid=await readSearchPage(fake,filters,{amenities:[]},"id");
  assert.ok(map);
  assert.equal(map.count,215);
  assert.equal(map.rows.length,200);
  assert.equal(grid?.count,215);
  assert.deepEqual(transactions[0].range,[0,199]);
  assert.ok((transactions[1].range?.[0]??0)>0);
  assert.equal(transactions[0].rpc,"geo_listing_search");
  assert.equal(transactions[1].rpc,"search_available_listings");
  assert.deepEqual(transactions[0].orders,transactions[1].orders);
  assert.equal(transactions[0].orders.at(-1),"id");
  assert.ok(transactions.every(call=>call.filters.includes("city_slug")));
});

test("a missing spatial RPC stays unavailable and surfaces only a diagnostic code",async()=>{
  const {readSearchPage}=await import("@/lib/discovery/search-read");
  let observed="";
  const query={
    select:()=>query,
    not:()=>query,
    order:()=>query,
    range:async()=>({data:null,count:null,status:404,error:{code:"PGRST202",message:"Synthetic provider details"}}),
  };
  const api={rpc:()=>query} as unknown as Parameters<typeof readSearchPage>[0];
  const result=await readSearchPage(api,parseDiscoverySearchParams({}),{amenities:[]},"id",{
    map:true,onError:code=>{observed=code;},
  });
  assert.equal(result,null);
  assert.equal(observed,"PGRST202");
});

test("filterEligibleColleges includes only active, verified, valid-coordinate colleges and strips extra fields",()=>{
  const cityNames=new Map([["city-surat","Surat"],["city-vadodara","Vadodara"]]);
  const rows=[
    {id:"c1",name:"SVNIT Surat",short_name:"SVNIT",slug:"svnit-surat",locality:"Ichchhanath",city_id:"city-surat",latitude:21.1663,longitude:72.7833,is_active:true,location_verified:true,internal_secret:"drop-me"},
    {id:"c2",name:"Unverified College",short_name:"UNV",slug:"unv",locality:"Piplod",city_id:"city-surat",latitude:21.15,longitude:72.77,is_active:true,location_verified:false},
    {id:"c3",name:"Inactive College",short_name:"INA",slug:"ina",locality:"Adajan",city_id:"city-surat",latitude:21.18,longitude:72.80,is_active:false,location_verified:true},
    {id:"c4",name:"Missing Coords",short_name:"MIS",slug:"mis",locality:"Vesu",city_id:"city-surat",latitude:null,longitude:72.78,is_active:true,location_verified:true},
    {id:"c5",name:"Invalid Coords",short_name:"INV",slug:"inv",locality:"Vesu",city_id:"city-surat",latitude:999,longitude:72.78,is_active:true,location_verified:true},
    {id:"c6",name:"Other City Verified",short_name:"OCV",slug:"ocv",locality:"Alkapuri",city_id:"city-vadodara",latitude:22.31,longitude:73.18,is_active:true,location_verified:true},
  ];
  const all=filterEligibleColleges(rows as Parameters<typeof filterEligibleColleges>[0],{cityNames});
  assert.deepEqual(all.map(c=>c.id),["c1","c6"]);
  assert.equal(all[0].cityName,"Surat");
  assert.equal("internal_secret" in all[0],false);
  assert.equal("location_verified" in all[0],false);

  const suratOnly=filterEligibleColleges(rows as Parameters<typeof filterEligibleColleges>[0],{cityId:"city-surat",cityNames});
  assert.deepEqual(suratOnly.map(c=>c.id),["c1"]);
});

test("radiusMeters converts only 1, 3, and 5 km to exact meter values",()=>{
  assert.equal(radiusMeters(1),1000);
  assert.equal(radiusMeters("1"),1000);
  assert.equal(radiusMeters(3),3000);
  assert.equal(radiusMeters("5"),5000);
  assert.equal(radiusMeters(2),null);
  assert.equal(radiusMeters(10),null);
  assert.equal(radiusMeters(null),null);
  assert.equal(radiusMeters("bad"),null);
});
