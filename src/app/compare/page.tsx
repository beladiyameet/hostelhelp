import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeftRight, ArrowUpRight, Check, ImageOff, X, Minus } from "lucide-react";
import { InfoPageShell } from "@/components/layout/InfoPageShell";
import { PropertyImageWithFallback } from "@/components/discovery/PropertyImageWithFallback";
import { ComparisonSelection } from "@/components/discovery/DiscoveryTools";
import { comparison } from "@/lib/discovery/data";
import { ids } from "@/lib/discovery/tools";
import { GENDER_POLICY_LABELS, PROPERTY_TYPE_LABELS, ROOM_TYPE_LABELS, type DiscoveryRoomType } from "@/lib/discovery/constants";
import { formatInr } from "@/lib/utils";
import "./compare.css";

type Props = { searchParams: Promise<{ ids?: string | string[] }> };
type Entry = Awaited<ReturnType<typeof comparison>>[number];
type Row = [string, (entry: Entry) => string | boolean | null];
const money = (n: number | null) => n == null ? "Unknown" : formatInr(n);
const groups: [string, Row[]][] = [
  ["Pricing", [
    ["Monthly rent", ({room}) => money(room.monthly_rent_inr)],
    ["Security deposit", ({room}) => money(room.security_deposit_inr)],
  ]],
  ["Rooms", [
    ["Room type", ({room}) => ROOM_TYPE_LABELS[room.room_type as DiscoveryRoomType] ?? room.room_type?.replaceAll("_", " ") ?? null],
    ["People per room", ({room}) => room.sharing_capacity == null ? null : String(room.sharing_capacity)],
    ["Available beds", ({room}) => String(room.available_beds)],
    ["AC", ({room}) => room.is_ac],
    ["Attached bath", ({room}) => room.has_attached_bath],
  ]],
  ["Eligibility", [
    ["Stay type", ({listing}) => PROPERTY_TYPE_LABELS[listing.propertyType]],
    ["Gender policy", ({listing}) => GENDER_POLICY_LABELS[listing.genderPolicy]],
  ]],
];

function Facilities({listing}: Entry) {
  const names = listing.amenities.map(a => a.name);
  const chips = names.map((name,i) => <span className="rounded-md bg-muted px-2 py-1 text-xs font-medium" key={i}>{name}</span>);
  return names.length ? <>
    <div className="flex flex-wrap gap-1.5">{chips.slice(0,3)}</div>
    {names.length > 3 && <details className="group">
      <summary className="cursor-pointer py-3 font-semibold text-primary">
        <span className="group-open:hidden">{names.length - 3} more</span>
        <span className="hidden group-open:inline">Show fewer</span>
        <span className="sr-only"> facilities at {listing.title}</span>
      </summary>
      <div className="flex flex-wrap gap-1.5">{chips.slice(3)}</div>
    </details>}
  </> : "Not listed";
}

async function Table({searchParams}: Props) {
  const input = (await searchParams).ids;
  const selected = ids(typeof input === "string" ? input.slice(0,512).split(",") : []);
  const entries = await comparison(selected).catch(() => null);
  if (!entries) return <p className="hh-compare-notice" role="alert">Comparison unavailable. <a className="font-semibold underline" href={"/compare?ids="+selected.join(",")}>Try again</a></p>;
  const selection = <ComparisonSelection entries={entries.map(({listing}) => ({
    id: listing.id, title: listing.title,
  }))} />;
  if (entries.length < 2) return <>{selection}<div role="status" className="hh-compare-notice">
    <ArrowLeftRight className="mx-auto mb-3 text-primary" aria-hidden />
    <p className="font-semibold">{entries.length ? entries[0].listing.title + " is selected." : "Choose two or three stays to compare."}</p>
    {entries.length < selected.length && <p>Some stays are no longer available.</p>}
    <Link href="/search" className="mt-3 inline-block font-semibold text-primary underline">Find another stay</Link>
  </div></>;
  return <>
    {selection}
    {entries.length < selected.length && <p role="status">Unavailable stays have been omitted.</p>}
    <div className="hh-compare-frame">
      <div className="hh-compare-guide">
        <span><i aria-hidden />Shaded rows differ</span>
        <span className={entries.length === 3 ? "lg:hidden" : "md:hidden"}><ArrowLeftRight size={15} aria-hidden /> Scroll across</span>
      </div>
      <div role="region" aria-label="Stay comparison" tabIndex={0} className="hh-compare-scroll">
        <table className={entries.length === 3 ? "hh-compare-three" : "hh-compare-two"}>
          <caption className="sr-only">Lowest-rent available room option at each stay. Available beds refer to this option only.</caption>
          <thead><tr><th scope="col"><span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Selected</span><div className="mt-1 text-base">{entries.length} stays</div></th>
            {entries.map(({listing:l,room}) => <th key={l.id} scope="col">
              <div className="hh-compare-property">
                <div className="hh-compare-photo">
                  <PropertyImageWithFallback src={l.coverImageUrl} alt="" className="object-cover" sizes="96px" fallback={
                    <span role="img" aria-label="Photo unavailable" className="absolute inset-0 grid place-items-center text-muted-foreground"><ImageOff size={20} aria-hidden /></span>
                  } />
                </div>
                <Link replace scroll={false} prefetch={false} href={"/compare?ids="+entries.filter(e=>e.listing.id!==l.id).map(e=>e.listing.id).join(",")} aria-label={"Remove "+l.title} className="hh-compare-remove"><X size={17} aria-hidden /></Link>
                <Link href={"/properties/"+l.id} className="hh-compare-name">{l.title}</Link>
                <span className="text-xs font-medium text-muted-foreground">{[l.locality,l.cityName].filter(Boolean).join(", ")}</span>
                <span className="font-bold text-primary">{money(room.monthly_rent_inr)} <span className="text-xs font-medium text-muted-foreground">/ month</span></span>
              </div>
            </th>)}
          </tr></thead>
          {groups.map(([group,rows]) => <tbody key={group}>
            <tr><th className="hh-compare-group" scope="rowgroup" colSpan={entries.length+1}><span>{group}</span></th></tr>
            {rows.map(([label,get]) => {
              const values = entries.map(get);
              return <tr key={label} className={new Set(values).size > 1 ? "hh-compare-diff" : undefined}>
                <th scope="row">{label}</th>
                {values.map((value,i) => <td key={entries[i].listing.id}>
                  {typeof value === "boolean" ? <span className="inline-flex items-center gap-1.5 align-middle">
                    {value ? <Check size={16} className="text-emerald-700" aria-hidden /> : <Minus size={16} aria-hidden />}{value ? "Yes" : "No"}
                  </span> : value ?? "Unknown"}
                </td>)}
              </tr>;
            })}
          </tbody>)}
          <tbody><tr><th scope="row" className="align-top">Facilities</th>
            {entries.map(entry => <td key={entry.listing.id} className="align-top"><Facilities {...entry}/></td>)}
          </tr></tbody>
        </table>
      </div>
    </div>
    <p className="mt-3 text-sm text-muted-foreground">Beds shown are for the selected room option. Confirm charges and availability with the owner.</p>
  </>;
}

export default function ComparePage(props: Props) {
  return <InfoPageShell hideHeader badge="" title="Compare stays" subtitle="">
    <div className="hh-compare-page">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Compare stays</h1>
        <Link className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-primary hover:underline" href="/search">Explore stays <ArrowUpRight size={16} aria-hidden /></Link>
      </div>
      <p className="mb-4 text-sm text-muted-foreground">Compare the lowest-priced available room option at each stay.</p>
      <Suspense fallback={<div className="hh-compare-notice" role="status"><div className="mb-4 h-20 rounded-xl bg-muted motion-safe:animate-pulse"/>Checking availability…</div>}><Table {...props}/></Suspense>
    </div>
  </InfoPageShell>;
}
