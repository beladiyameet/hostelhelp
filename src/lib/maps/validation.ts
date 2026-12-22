export type Point = { lat: number; lng: number };
export type Bounds = { south:number; west:number; north:number; east:number };
export type MapView = "grid" | "map" | "split";
export function point(lat:unknown,lng:unknown):Point|null {
  if(typeof lat!=="number"||typeof lng!=="number"||!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180)return null;
  return {lat,lng};
}
export function bounds(input:unknown):Bounds|null {
  if(!input||typeof input!=="object")return null;
  const {south,west,north,east}=input as Record<string,unknown>;
  const lo=point(south,west),hi=point(north,east);
  if(!lo||!hi||lo.lat>=hi.lat||lo.lng>=hi.lng)return null;
  return {south:lo.lat,west:lo.lng,north:hi.lat,east:hi.lng};
}
export function radius(value:unknown):1|3|5|null {
  if(value==="1"||value===1)return 1;
  if(value==="3"||value===3)return 3;
  if(value==="5"||value===5)return 5;
  return null;
}
export function viewMode(value:unknown):MapView {return value==="map"||value==="split"?value:"grid";}
export function directions(location:Point) {
  const valid=point(location.lat,location.lng);
  if(!valid)return null;
  return {
    google:"https://www.google.com/maps/dir/?"+new URLSearchParams({api:"1",destination:valid.lat+","+valid.lng}),
    osm:"https://www.openstreetmap.org/directions?"+new URLSearchParams({route:";"+valid.lat+","+valid.lng}),
  };
}
export function propertyHref(id:string,returnPath:string) {
  if(!/^[0-9a-f-]{36}$/i.test(id))return "/search";
  const safe=/^\/search(?:\?|$)/.test(returnPath)?returnPath:"/search";
  return "/properties/"+id+"?"+new URLSearchParams({from:safe});
}
export const MAP_LIMIT=200;
export type Marker = Point & {id:string;title:string;locality:string;rent:number;image:string|null};
export type CollegeMarker = Point & {
  id:string;
  name:string;
  shortName:string|null;
  slug:string;
  locality:string;
  cityId:string;
  cityName:string|null;
};
export function radiusMeters(value:unknown):1000|3000|5000|null {
  const km=radius(value);
  return km?(km*1000 as 1000|3000|5000):null;
}
type RawCollegeRow = {
  id:string;
  name:string;
  short_name?:string|null;
  slug:string;
  locality:string;
  city_id:string;
  latitude:unknown;
  longitude:unknown;
  is_active?:boolean|null;
  location_verified?:boolean|null;
};
export function filterEligibleColleges(
  rows:RawCollegeRow[],
  options:{cityId?:string|null;cityNames?:ReadonlyMap<string,string>}={}
):CollegeMarker[] {
  const cityFilter=options.cityId??null;
  const out:CollegeMarker[]=[];
  for(const row of rows) {
    if(row.is_active!==true||row.location_verified!==true)continue;
    if(cityFilter&&row.city_id!==cityFilter)continue;
    const coords=point(Number(row.latitude),Number(row.longitude));
    if(row.latitude==null||row.longitude==null||!coords)continue;
    out.push({
      id:row.id,
      name:row.name,
      shortName:row.short_name??null,
      slug:row.slug,
      locality:row.locality,
      cityId:row.city_id,
      cityName:options.cityNames?.get(row.city_id)??null,
      lat:coords.lat,
      lng:coords.lng,
    });
  }
  return out;
}
