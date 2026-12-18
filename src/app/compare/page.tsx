import Link from "next/link";
import { Suspense } from "react";
import { InfoPageShell } from "@/components/layout/InfoPageShell";
import { PropertyImageWithFallback } from "@/components/discovery/PropertyImageWithFallback";

import { ComparisonSelection } from "@/components/discovery/DiscoveryTools";
import { comparison } from "@/lib/discovery/data";
import { ids } from "@/lib/discovery/tools";
import { GENDER_POLICY_LABELS, PROPERTY_TYPE_LABELS } from "@/lib/discovery/constants";
import { formatInr } from "@/lib/utils";

type Props = { searchParams: Promise<{ids?:string|string[]}> };
const money = (n:number|null) => n == null ? "Unknown" : formatInr(n);
const yes = (value:boolean|null) => value == null ? "Unknown" : value ? "Yes" : "No";

async function Table({searchParams}:Props) {
  const input = (await searchParams).ids;
  const selected = ids(typeof input === "string" ? input.slice(0,512).split(",") : []);
  const entries = await comparison(selected).catch(()=>null);
  if (!entries) return <p role="alert">Comparison unavailable. Refresh to retry.</p>;
  const selection = <ComparisonSelection entries={entries.map(({listing}) => ({
    id: listing.id, title: listing.title,
  }))} />;
  if (entries.length<2) return <>{selection}<p role="status">Choose at least two available stays. Some listings may no longer be available.</p></>;
  const rows: [string,(v:NonNullable<typeof entries>[number])=>string][] = [
    ["Location",({listing:l})=>[l.locality,l.cityName].filter(Boolean).join(", ")],
    ["Stay type",({listing:l})=>PROPERTY_TYPE_LABELS[l.propertyType]],
    ["Eligibility",({listing:l})=>GENDER_POLICY_LABELS[l.genderPolicy]],
    ["Monthly rent",({room:r})=>money(r.monthly_rent_inr)],
    ["Listed deposit",({room:r})=>money(r.security_deposit_inr)],
    ["Room",({room:r})=>r.room_type?.replaceAll("_"," ") ?? "Unknown"],
    ["Capacity",({room:r})=>String(r.sharing_capacity ?? "Unknown")],
    ["Open beds in room",({room:r})=>String(r.available_beds)],
    ["Air conditioning",({room:r})=>yes(r.is_ac)],
    ["Attached bath",({room:r})=>yes(r.has_attached_bath)],
    ["Facilities",({listing:l})=>l.amenities.map(a=>a.name).join(", ") || "Not listed"]
  ];
  return <>
    {selection}
    {entries.length<selected.length && <p role="status">Unavailable stays have been omitted.</p>}
    <p className="my-3 text-sm text-muted-foreground">One available room per stay, ordered by listed rent within each property. Confirm charges with the owner. Shaded rows show differences.</p>
    <div role="region" aria-label="Stay comparison" tabIndex={0} className="max-w-full overflow-x-auto rounded-2xl border border-border bg-card shadow-sm focus-visible:hh-keyboard-focus">
      <table className="w-full border-collapse text-left text-sm [overflow-wrap:anywhere]">
        <thead><tr><th scope="col" className="min-w-28 p-3">Stay</th>
          {entries.map(({listing:l})=><th scope="col" key={l.id} className="min-w-48 p-3 align-top">
            <div className="relative mb-2 h-28 overflow-hidden rounded-xl bg-muted">
              <PropertyImageWithFallback src={l.coverImageUrl} alt={l.title} className="object-contain" sizes="220px" fallback={<span>Photo unavailable</span>} />
            </div>
            <Link className="text-primary underline" href={"/properties/"+l.id}>{l.title}</Link>
          </th>)}
        </tr></thead>
        <tbody>{rows.map(([title,get])=>{
          const values = entries.map(get);
          return <tr key={title} className={"border-t border-border "+(new Set(values).size>1?"bg-secondary/40":"")}>
            <th scope="row" className="p-3">{title}</th>
            {values.map((v,i)=><td key={entries[i].listing.id} className="p-3">{v}</td>)}
          </tr>;
        })}</tbody>
      </table>
    </div>
  </>;
}

export default function ComparePage(props:Props) {
  return <InfoPageShell badge="Explore stays" title="Compare stays" subtitle="Review up to three options side by side.">
    <div className="min-w-0 max-w-full [overflow-wrap:anywhere]">
      <Link className="text-sm font-semibold text-primary underline" href="/search">Explore stays</Link>

      <Suspense fallback={<div className="h-64 rounded-2xl bg-muted motion-safe:animate-pulse" role="status">Checking availability…</div>}><Table {...props}/></Suspense>
    </div>
  </InfoPageShell>;
}
