import { boundedJson } from "@/lib/maps/request";
import { getDiscoveryCatalogs } from "@/lib/discovery/data";
import { readSearchPage } from "@/lib/discovery/search-read";
import { parseDiscoverySearchParams } from "@/lib/discovery/search-params";
import { getAnonPublicSupabaseClient } from "@/lib/supabase/public";
import { createAdminClient } from "@/lib/supabase/admin";
import { bounds, filterEligibleColleges, MAP_LIMIT, point } from "@/lib/maps/validation";

const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
export async function POST(request:Request) {
  let raw:unknown;
  try{raw=await boundedJson(request,4096);}catch{return reply({error:"Invalid map request."},400);}
  if(!raw||typeof raw!=="object")return reply({error:"Invalid map request."},400);
  const input=raw as {search?:unknown;bounds?:unknown};
  if(typeof input.search!=="string")return reply({error:"Invalid map request."},400);
  const area=input.bounds==null?null:bounds(input.bounds);
  if(input.bounds!=null&&!area)return reply({error:"This map area is unsupported. Zoom in and retry."},400);
  const params:Record<string,string[]>={};
  for(const [key,value] of new URLSearchParams(input.search)) {
    if(Object.hasOwn(Object.prototype,key)||key==="__proto__")continue;
    (params[key]??=[]).push(value);
  }
  const filters=parseDiscoverySearchParams(params);
  if(params.radiusKm&&!filters.radiusKm)return reply({error:"Radius must be 1, 3 or 5 km."},400);
  if(filters.radiusKm&&!filters.college)return reply({error:"Choose a college before applying a radius."},400);
  const catalog=await getDiscoveryCatalogs();
  const api=getAnonPublicSupabaseClient();
  let failureCode="";
  const result=await readSearchPage(api,{...filters,page:1},catalog,"id,title,locality,starting_rent_inr,latitude,longitude,published_at,city_id,city_slug,nearby_college_id,college_slug,property_type,gender_policy,nearby_landmark",{map:true,area,onError:code=>{failureCode=code;}});
  if(!result){
    if(failureCode==="PGRST202")return reply({error:"The map database setup is pending. You can still browse stays in Grid View.",kind:"setup"},503);
    if(failureCode==="P0002")return reply({error:"This college has no verified location. Clear the radius to continue.",kind:"college"},422);
    return reply({error:"Map results are unavailable. Grid View is still available.",kind:"availability"},503);
  }
  const rows=result.rows as {id:string;title:string;locality:string;starting_rent_inr:number;latitude:number;longitude:number}[];
  const ids=rows.map(r=>r.id);
  const img=ids.length?await api.from("property_images").select("id,property_id").in("property_id",ids)
    .eq("is_cover",true).limit(MAP_LIMIT):null;
  const covers=new Map((img?.data??[]).map(r=>[r.property_id,"/api/property-images/"+r.id]));
  const markers=rows.flatMap(row=>{
    const pin=point(row.latitude,row.longitude);
    return pin?[{...pin,id:row.id,title:row.title,locality:row.locality,rent:row.starting_rent_inr,image:covers.get(row.id)??null}]:[];
  });
  const selectedCity=filters.city
    ? catalog.cities.find(c=>c.slug===filters.city||c.id===filters.city)??null
    : null;
  const selectedCollege=filters.college
    ? catalog.colleges.find(c=>c.slug===filters.college||c.id===filters.college)??null
    : null;
  const cityNames=new Map(catalog.cities.map(c=>[c.id,c.name]));
  let colleges:ReturnType<typeof filterEligibleColleges>=[];
  try{
    let collegeQuery=createAdminClient()
      .from("colleges")
      .select("id,name,short_name,slug,locality,city_id,latitude,longitude,is_active,location_verified")
      .eq("is_active",true)
      .eq("location_verified",true)
      .not("latitude","is",null)
      .not("longitude","is",null)
      .order("name",{ascending:true});
    if(selectedCity)collegeQuery=collegeQuery.eq("city_id",selectedCity.id);
    const collegeRes=await collegeQuery;
    colleges=collegeRes.error?[]:filterEligibleColleges(collegeRes.data??[],{
      cityId:selectedCity?.id??null,
      cityNames,
    });
  }catch{
    colleges=[];
  }
  const selectedCollegeId=selectedCollege&&colleges.some(c=>c.id===selectedCollege.id)?selectedCollege.id:null;
  return reply({
    markers,
    count:result.count,
    colleges,
    selectedCollegeId,
    radiusKm:filters.radiusKm??null,
  });
}
