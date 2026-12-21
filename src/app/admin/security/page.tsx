import { Suspense } from "react";
import Link from "next/link";
import { AdminShell } from "@/components/admin/AdminShell";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { catalog } from "@/lib/security/events";
import { centerQuery, fields, value, type Query } from "@/lib/security/center";
import { changeAlert } from "./actions";
import { FilterPanel } from "./FilterPanel";
import { RetentionControl } from "./RetentionControl";

const path="/admin/security";
const panel="rounded-2xl border border-border bg-card p-4";
const control="rounded-lg border border-border bg-background px-3 py-2 text-sm";
const formatter=new Intl.DateTimeFormat("en-IN",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Kolkata"});
interface EventRow {
 id:string; at:string; type:string; severity:string; outcome:string;
 actor_role:string|null; actor_hint:string|null; target_type:string|null; target_hint:string|null;
 status?:string;
}
function Rows({rows}:{rows:EventRow[]}) {
 if(!rows.length) return <p className={panel}>No matching events.</p>;
 return <div className="overflow-x-auto rounded-xl border border-border bg-card">
   <table className="w-full text-left text-sm">
     <thead className="bg-muted"><tr>{["Event","Time (IST)","Severity","Outcome","Actor","Alert"].map(h=><th scope="col" className="px-4 py-3" key={h}>{h}</th>)}</tr></thead>
     <tbody>{rows.map(r=><tr key={r.id} className="border-t border-border">
       <td className="px-4 py-3"><Link className="font-medium text-primary hover:underline" href={path+"?event="+r.id}>{r.type}</Link></td>
       <td className="whitespace-nowrap px-4 py-3">{formatter.format(new Date(r.at))}</td>
       <td className="px-4 py-3">{r.severity}</td><td className="px-4 py-3">{r.outcome}</td>
       <td className="px-4 py-3">{r.actor_role??"Anonymous"}</td><td className="px-4 py-3">{r.status??"—"}</td>
     </tr>)}</tbody>
   </table>
 </div>;
}
function Breakdown({title,values}:{title:string;values?:Record<string,number>|null}) {
 const items=Object.entries(values??{});
 const max=Math.max(1,...items.map(([,n])=>n));
 return <section className={panel}><h2 className="mb-3 font-semibold">{title}</h2>
   {items.length?items.map(([label,n])=><div key={label} className="mb-2">
     <div className="flex justify-between gap-2 text-sm"><span>{label}</span><span>{n}</span></div>
     <meter className="w-full" min={0} max={max} value={n} aria-label={label}/>
   </div>):<p className="text-sm text-muted-foreground">No activity in this range.</p>}
 </section>;
}
const choices:Record<typeof fields[number],string[]> = {
 category:[...new Set(Object.keys(catalog).map(k=>k.split(".")[0]))],
 severity:["INFO","LOW","MEDIUM","HIGH","CRITICAL"], outcome:["SUCCESS","FAILURE","DENIED","UNKNOWN"],
 event_type:Object.keys(catalog),actor_role:["admin","owner","seeker"],
 target_type:["account","profile","property","report","ticket","city","college","amenity","event"],
};
async function Content({params}:{params:Promise<Query>}) {
 const user=await requireRole(["admin"],path);
 const query=await params;
 const view=value(query,"view")||"overview";
 const id=value(query,"event");
 const supabase=await createClient();
 const section=(node:React.ReactNode)=><AdminShell user={user} activeNav="security" title="Security Center" description="Review account activity, audit history and alerts.">
   <nav aria-label="Security Center" className="mb-4 flex flex-wrap gap-2">{[["overview","Overview"],["events","Events"],["auth","Authentication"],["actions","Admin activity"],["alerts","Alerts"],["retention","Retention"]].map(([a,b])=><Link className={control+(view===a&&!id?" bg-muted font-semibold":"")} key={a} href={path+"?view="+a}>{b}</Link>)}</nav>
   {node}
 </AdminShell>;
 if(id){
   if(!/^[0-9a-f-]{36}$/i.test(id))return section(<p role="alert">Invalid event reference.</p>);
   const {data,error}=await supabase.rpc("center_detail",{p_id:id});
   if(error||!data)return section(<p role="alert">{error?"Event history is unavailable.":"Event not found."}</p>);
   const next=data.alert?.status==="resolved"?["reopened"]:data.alert?.status==="acknowledged"?["resolved"]:data.alert?["acknowledged","resolved"]:["flagged"];
   return section(<div className="grid gap-4">
     <Rows rows={[data]}/>
     <div className={panel}>
        <h2 className="font-semibold">Event details</h2>
        <dl className="mt-3 grid gap-2 text-sm">{Object.entries({Reference:id, Actor:data.actor_hint, Target:data.target_hint, Reason:data.reason,...data.metadata}).map(([key,v])=><div key={key} className="flex flex-wrap gap-2"><dt className="font-medium capitalize">{key}</dt><dd className="break-all">{String(v??"—")}</dd></div>)}</dl>
     </div>
     <div className={panel}><h2 className="font-semibold">Alert review</h2>
       {value(query,"notice")&&<p role="status" className="my-2">{value(query,"notice")==="updated"?"Alert updated.":"Alert could not be updated. Check its current state and sign in again if needed."}</p>}
       <form action={changeAlert} className="mt-3 flex flex-wrap items-end gap-2">
         <input type="hidden" name="id" value={id}/><input type="hidden" name="revision" value={data.alert?.revision??0}/>
         <label className="grid gap-1 text-sm">Reason<select className={control} name="reason"><option value="review">Needs review</option><option value="investigated">Investigated</option><option value="expected_activity">Expected activity</option><option value="follow_up">Follow up</option></select></label>
         {next.map(a=><button className={control+" capitalize"} key={a} name="action" value={a}>{a==="flagged"?"Flag for review":a==="reopened"?"Reopen":a==="resolved"?"Resolve":"Acknowledge"}</button>)}
       </form>
       <ol className="mt-3 space-y-1 text-sm">{(data.transitions??[]).map((h:{status:string;reason:string;at:string},i:number)=><li key={i}>{formatter.format(new Date(h.at))} · {h.status} · {h.reason.replaceAll("_"," ")}</li>)}</ol>
     </div>
     <h2 className="font-semibold">Related operation events</h2><Rows rows={data.related??[]}/>
   </div>);
 }
 if(view==="retention")return section(<RetentionControl/>);
 if(view==="alerts"){
   const status=value(query,"status")||null;
   const {data,error}=await supabase.rpc("center_alerts",{p_status:status});
   return section(<div className="grid gap-3"><nav className="flex flex-wrap gap-2">{["","open","acknowledged","resolved"].map(s=><Link key={s} className={control+(status===(s||null)?" bg-muted":"")} href={path+"?view=alerts&status="+s}>{s||"All statuses"}</Link>)}</nav>{error?<p role="alert">Alerts are unavailable.</p>:<Rows rows={data??[]}/>}</div>);
 }
 let range;
 const fixed=view==="auth"?{category:"auth"}:view==="actions"?{actor_role:"admin"}:{};
 try{range=centerQuery({...query,...fixed});}catch{return section(<p role="alert">Choose a valid date range up to 366 days. <Link href={path}>Clear filters</Link></p>);}
 const {args,start,end}=range;
 const cursor=value(query,"before"),cursorId=value(query,"before_id");
 const send=new URLSearchParams({view,start,end,...args.p_filters});
 const preset=(period:string)=>path+"?"+new URLSearchParams({view,period,...args.p_filters});
 const {data,error}=await (view==="overview"?supabase.rpc("center_summary",args):
   supabase.rpc("center_events",{...args,p_limit:26,p_at:cursor||null,p_id:cursorId||null}));
 return section(<div className="grid gap-4">
   <div className="flex flex-wrap gap-2">{[["today","Today"],["yesterday","Yesterday"],["7","Last 7 days"],["30","Last 30 days"]].map(([a,b])=><Link key={a} className={control} href={preset(a)}>{b}</Link>)}</div>
   <FilterPanel label={"Filters · "+start+" to "+end+" · IST"}>
     <form className="mt-3 flex flex-wrap items-end gap-2" action={path}>
       <input type="hidden" name="view" value={view}/>
       <label className="grid gap-1 text-xs">Start<input className={control} name="start" type="date" defaultValue={start} required/></label>
       <label className="grid gap-1 text-xs">End<input className={control} name="end" type="date" defaultValue={end} required/></label>
       {fields.map(k=><label key={k} className="grid max-w-full gap-1 text-xs capitalize">{k.replaceAll("_"," ")}<select className={control+" max-w-full"} name={k} defaultValue={args.p_filters[k]??""}><option value="">Any</option>{choices[k].map(x=><option key={x}>{x}</option>)}</select></label>)}
       <button className={control+" bg-primary text-primary-foreground"}>Apply</button><Link className={control} href={path+"?view="+view}>Clear</Link>
     </form>
   </FilterPanel>
   {Object.keys(args.p_filters).length>0&&<p className="break-words text-sm text-muted-foreground">{Object.entries(args.p_filters).map(([k,v])=>k.replaceAll("_"," ")+": "+v).join(" · ")}</p>}
   <form action={path} className="flex flex-wrap items-end gap-2">
     <label className="grid min-w-0 gap-1 text-sm">Exact event reference<input className={control} name="event" required maxLength={36}/></label><button className={control}>Find event</button>
   </form>
   {error?<p className={panel} role="alert">Security history is unavailable. Reload to try again.</p>:view==="overview"?
     <><div className="grid grid-cols-2 gap-3 xl:grid-cols-6">
       {[["Total events","total"],["Successful logins","success"],["Failed logins","failed"],["Access denials","denied"],["Open alerts","alerts"],["Admin activity","admin"]].map(([label,key])=><div key={key} className={panel}><p className="text-sm text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-semibold tabular-nums">{data[key]}</p></div>)}
     </div><div className="grid gap-4 md:grid-cols-2"><Breakdown title="Severity" values={data.severity}/><Breakdown title="Administrator categories" values={data.categories}/></div>
     <section className={panel}><h2 className="mb-3 font-semibold">Daily account activity</h2>
       {data.activity?.length?<div className="overflow-auto"><table className="w-full text-left text-sm"><thead><tr>{["Date","Signed in","Failed","Denied"].map(x=><th scope="col" key={x}>{x}</th>)}</tr></thead>
       <tbody>{data.activity.map((d:{activity_day:string;success:number;failed:number;denied:number})=><tr key={d.activity_day} className="border-t border-border"><td>{d.activity_day}</td><td>{d.success}</td><td>{d.failed}</td><td>{d.denied}</td></tr>)}</tbody></table></div>:<p className="text-sm">No activity in this range.</p>}
     </section></>:
     <><div className="flex items-center justify-between gap-3"><p className="text-sm text-muted-foreground">25 events per page</p><form action={path+"/export"} method="post">{Array.from(send).map(([k,v])=><input type="hidden" key={k} name={k} value={v}/>)}<button className={control}>Export CSV</button></form></div><Rows rows={(data??[]).slice(0,25)}/>
     {data?.length>25&&<Link className={control+" w-fit"} href={path+"?"+new URLSearchParams([...send,["before",data[24].at],["before_id",data[24].id]])}>Next page</Link>}</>}
 </div>);
}
export default function Page({searchParams}:{searchParams:Promise<Query>}) {
 return <Suspense fallback={<p className="p-6" role="status">Loading Security Center…</p>}><Content params={searchParams}/></Suspense>;
}
