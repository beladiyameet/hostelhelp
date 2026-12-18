import { UUID_PATTERN } from "@/lib/discovery/constants";
import type { PublicListingSummary } from "@/lib/discovery/data";

export function ids(values: unknown, limit = 3) {
  if (!Array.isArray(values)) return [];
  return [...new Set(values.filter((v): v is string => typeof v === "string" && UUID_PATTERN.test(v)).map(v => v.toLowerCase()))].slice(0, limit);
}

export function recordVisit(history: {id:string; at:number}[], id:string, now:number) {
  return [{id, at:now}, ...history.filter(item => item.id !== id)].slice(0,6);
}

export function readDevice(read: () => string | null, now: number) {
  const value = JSON.parse(read() ?? "{}");
  if (!value || typeof value !== "object" || Array.isArray(value)) throw Error("Invalid storage");
  const visits: {id:string; at:number}[] = [];
  if (value.enabled === true && Array.isArray(value.visits)) {
    for (const item of value.visits) {
      if (visits.length >= 6) break;
      if (item && ids([item.id]).length && Number.isSafeInteger(item.at) && item.at <= now &&
          now - item.at < 30 * 86400000 && !visits.some(v => v.id === item.id)) {
        visits.push({id:item.id, at:item.at});
      }
    }
  }
  return {enabled:value.enabled === true, visits, history:value.history === true,
    searches: (Array.isArray(value.searches) ? value.searches : []).filter((v:unknown) => typeof v === "string").slice(0,6) as string[],
    saved:typeof value.saved === "string" ? String(value.saved) : ""};
}

export function pairRoom<T extends {property_id:string; available_beds:number; monthly_rent_inr:number}>(rooms:T[], id:string) {
  return rooms.filter(r => r.property_id === id && r.available_beds > 0)
    .sort((a,b) => (a.monthly_rent_inr ?? Infinity) - (b.monthly_rent_inr ?? Infinity))[0];
}

type Candidate = Pick<PublicListingSummary, "id"|"cityId"|"collegeSlug"|"propertyType"|"genderPolicy"|"startingRentInr"|"totalAvailableBeds">;
export function rankStays<T extends Candidate>(source:Candidate, rows:T[]) {
  const score = (v:T) => [
    Number(v.cityId !== source.cityId),
    Number(!source.collegeSlug || v.collegeSlug !== source.collegeSlug),
    Number(v.propertyType !== source.propertyType),
    Math.abs(v.startingRentInr-source.startingRentInr),
    Number(v.genderPolicy !== source.genderPolicy), -v.totalAvailableBeds
  ];
  return rows.filter(v => v.id !== source.id && v.totalAvailableBeds > 0 &&
    (v.genderPolicy === source.genderPolicy || v.genderPolicy === "co_ed"))
    .sort((a,b) => {
      const x = score(a), y = score(b);
      for (let i=0;i<x.length;i++) if (x[i] !== y[i]) return x[i]-y[i];
      return a.id.localeCompare(b.id);
    }).slice(0,4);
}
