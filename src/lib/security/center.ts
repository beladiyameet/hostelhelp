export type Query = Record<string,string|string[]|undefined>;
export const fields = ["category","severity","outcome","event_type","actor_role","target_type"] as const;
export function value(query:Query,key:string) {
  return typeof query[key] === "string" ? query[key] : "";
}
const day=86400000;
const offset=19800000;
export function centerQuery(query:Query,now=Date.now()) {
  const today=Math.floor((now+offset)/day)*day-offset;
  const preset=value(query,"period");
  const baseStart=today-(preset==="today"?0:preset==="yesterday"?1:preset==="7"?6:29)*day;
  const baseEnd=today+(preset==="yesterday"?0:day);
  const date=(s:string)=>{
    if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return NaN;
    const parsed=Date.parse(s+"T00:00:00+05:30");
    if(!Number.isFinite(parsed)||new Date(parsed+offset).toISOString().slice(0,10)!==s)return NaN;
    return parsed;
  };
  const start=value(query,"start"),end=value(query,"end");
  const p_start=start?date(start):baseStart, p_end=end?date(end)+day:baseEnd;
  if(!Number.isFinite(p_start)||!Number.isFinite(p_end)||p_end<=p_start||p_end-p_start>366*day) {
    throw new Error("Choose a valid range of up to 366 days.");
  }
  const iso=(n:number)=>new Date(n).toISOString();
  return {
    args:{p_start:iso(p_start),p_end:iso(p_end),p_filters:Object.fromEntries(fields.flatMap(k=>value(query,k)?[[k,value(query,k).slice(0,80)]]:[]))},
    start:iso(p_start+offset).slice(0,10),end:iso(p_end+offset-day).slice(0,10),
  };
}
export function csvCell(value:unknown) {
  const text=String(value??"");
  const safe=/^\s*[=+@-]|^[\t\r\n]/.test(text)?"'"+text:text;
  return '"'+safe.replaceAll('"','""')+'"';
}
