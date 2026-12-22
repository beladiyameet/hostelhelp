import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeftRight, ArrowUpRight, Check, ImageOff, Minus, X } from "lucide-react";
import { InfoPageShell } from "@/components/layout/InfoPageShell";
import { PropertyImageWithFallback } from "@/components/discovery/PropertyImageWithFallback";
import { ComparisonSelection } from "@/components/discovery/DiscoveryTools";
import { CompareControls } from "@/components/compare/CompareControls";
import { comparison, getDiscoveryCatalogs } from "@/lib/discovery/data";
import {
  buildComparePath,
  findHighestComparable,
  findLowestComparable,
  formatStraightLineDistance,
  hasValueDifferences,
  parseCompareParams,
  straightLineKm,
} from "@/lib/discovery/compare";
import { filterEligibleColleges } from "@/lib/maps/validation";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAnonPublicSupabaseClient } from "@/lib/supabase/public";
import {
  GENDER_POLICY_LABELS,
  PROPERTY_TYPE_LABELS,
  ROOM_TYPE_LABELS,
  type DiscoveryRoomType,
} from "@/lib/discovery/constants";
import { formatInr } from "@/lib/utils";
import "./compare.css";

type Props = {
  searchParams: Promise<{
    ids?: string | string[];
    college?: string | string[];
    diff?: string | string[];
  }>;
};
type Entry = Awaited<ReturnType<typeof comparison>>[number];
type RowValue = string | number | boolean | null;

const money = (n: number | null | undefined) => (n == null ? "Unknown" : formatInr(n));

function Facilities({ listing }: Entry) {
  const names = listing.amenities.map((a) => a.name);
  const chips = names.map((name, i) => (
    <span className="rounded-md bg-muted px-2 py-1 text-xs font-medium" key={i}>
      {name}
    </span>
  ));
  return names.length ? (
    <>
      <div className="flex flex-wrap gap-1.5">{chips.slice(0, 3)}</div>
      {names.length > 3 ? (
        <details className="group">
          <summary className="cursor-pointer py-2 text-xs font-semibold text-primary">
            <span className="group-open:hidden">{names.length - 3} more</span>
            <span className="hidden group-open:inline">Show fewer</span>
            <span className="sr-only"> facilities at {listing.title}</span>
          </summary>
          <div className="flex flex-wrap gap-1.5">{chips.slice(3)}</div>
        </details>
      ) : null}
    </>
  ) : (
    <span className="text-muted-foreground">Not listed</span>
  );
}

async function loadPublicDistances(
  propertyIds: string[],
  collegeSlug: string | null
) {
  let verifiedColleges: ReturnType<typeof filterEligibleColleges> = [];
  let distanceByProperty = new Map<string, number | null>();

  try {
    const [catalog, adminRes] = await Promise.all([
      getDiscoveryCatalogs(),
      createAdminClient()
        .from("colleges")
        .select(
          "id,name,short_name,slug,locality,city_id,latitude,longitude,is_active,location_verified"
        )
        .eq("is_active", true)
        .eq("location_verified", true)
        .not("latitude", "is", null)
        .not("longitude", "is", null)
        .order("name", { ascending: true }),
    ]);

    const cityNames = new Map(catalog.cities.map((c) => [c.id, c.name]));
    verifiedColleges = adminRes.error
      ? []
      : filterEligibleColleges(adminRes.data ?? [], { cityNames });

    const selectedCollege = collegeSlug
      ? verifiedColleges.find((c) => c.slug === collegeSlug) ?? null
      : null;

    if (selectedCollege && propertyIds.length) {
      // Reuse the authoritative public_property_listings view (enforces approved,
      // is_verified, hh_access.property_location.verified AND .consent).
      // Raw coordinates stay strictly server-side; only straight-line distance is returned.
      const propRes = await getAnonPublicSupabaseClient()
        .from("public_property_listings")
        .select("id,latitude,longitude")
        .in("id", propertyIds)
        .not("latitude", "is", null)
        .not("longitude", "is", null);

      if (!propRes.error && propRes.data) {
        const nextMap = new Map<string, number | null>();
        for (const p of propRes.data) {
          nextMap.set(
            p.id,
            straightLineKm(
              { lat: selectedCollege.lat, lng: selectedCollege.lng },
              { lat: Number(p.latitude), lng: Number(p.longitude) }
            )
          );
        }
        distanceByProperty = nextMap;
      }
    }
  } catch {
    verifiedColleges = [];
    distanceByProperty = new Map();
  }

  return { verifiedColleges, distanceByProperty };
}

async function Table({ searchParams }: Props) {
  const parsed = parseCompareParams(await searchParams);
  const selected = parsed.ids;
  const entries = await comparison(selected).catch(() => null);

  if (!entries) {
    return (
      <p className="hh-compare-notice" role="alert">
        Comparison unavailable.{" "}
        <a
          className="font-semibold underline"
          href={buildComparePath(selected, {
            college: parsed.college,
            diffOnly: parsed.diffOnly,
          })}
        >
          Try again
        </a>
      </p>
    );
  }

  const selection = (
    <ComparisonSelection
      entries={entries.map(({ listing }) => ({
        id: listing.id,
        title: listing.title,
      }))}
    />
  );

  if (entries.length < 2) {
    return (
      <>
        {selection}
        <div role="status" className="hh-compare-notice">
          <ArrowLeftRight className="mx-auto mb-3 text-primary" aria-hidden="true" />
          <p className="font-semibold">
            {entries.length
              ? `${entries[0].listing.title} is selected.`
              : "Choose two or three stays to compare."}
          </p>
          {entries.length < selected.length ? (
            <p className="mt-1 text-sm text-muted-foreground">
              Some stays are no longer available.
            </p>
          ) : null}
          <Link
            href="/search"
            className="mt-3 inline-block font-semibold text-primary underline"
          >
            Find another stay
          </Link>
        </div>
      </>
    );
  }

  const entryIds = entries.map((e) => e.listing.id);
  const { verifiedColleges, distanceByProperty } = await loadPublicDistances(
    entryIds,
    parsed.college
  );
  const activeCollege = parsed.college
    ? verifiedColleges.find((c) => c.slug === parsed.college) ?? null
    : null;

  const rents = entries.map((e) => e.room.monthly_rent_inr);
  const deposits = entries.map((e) => e.room.security_deposit_inr);
  const beds = entries.map((e) => e.room.available_beds);
  const distances = activeCollege
    ? entries.map((e) => distanceByProperty.get(e.listing.id) ?? null)
    : [];

  const bestRent = findLowestComparable(rents);
  const bestDeposit = findLowestComparable(deposits);
  const bestBeds = findHighestComparable(beds);
  const nearestKm = activeCollege ? findLowestComparable(distances) : null;

  const shareOrigin = (
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    ""
  ).trim();

  type RowSpec = {
    label: string;
    values: RowValue[];
    render: (entry: Entry, idx: number) => React.ReactNode;
    differs: boolean;
  };

  const pricingRows: RowSpec[] = [
    {
      label: "Monthly rent",
      values: rents,
      differs: hasValueDifferences(rents),
      render: ({ room }) => (
        <span className="inline-flex flex-wrap items-center">
          <span className="tabular-nums font-medium">{money(room.monthly_rent_inr)}</span>
          {bestRent !== null && room.monthly_rent_inr === bestRent ? (
            <span className="hh-compare-best">Best price</span>
          ) : null}
        </span>
      ),
    },
    {
      label: "Security deposit",
      values: deposits,
      differs: hasValueDifferences(deposits),
      render: ({ room }) => (
        <span className="inline-flex flex-wrap items-center">
          <span className="tabular-nums">{money(room.security_deposit_inr)}</span>
          {bestDeposit !== null && room.security_deposit_inr === bestDeposit ? (
            <span className="hh-compare-best">Lowest deposit</span>
          ) : null}
        </span>
      ),
    },
  ];

  const locationRows: RowSpec[] = activeCollege
    ? [
        {
          label: `Distance from ${activeCollege.shortName ?? activeCollege.name}`,
          values: distances,
          differs: hasValueDifferences(distances),
          render: ({ listing }) => {
            const km = distanceByProperty.get(listing.id) ?? null;
            return (
              <span className="inline-flex flex-wrap items-center">
                <span className="tabular-nums">{formatStraightLineDistance(km)}</span>
                {km !== null ? (
                  <span className="ml-1 text-xs text-muted-foreground">straight-line</span>
                ) : null}
                {nearestKm !== null && km === nearestKm ? (
                  <span className="hh-compare-best">Nearest</span>
                ) : null}
              </span>
            );
          },
        },
      ]
    : [];

  const roomRows: RowSpec[] = [
    {
      label: "Room type",
      values: entries.map((e) => e.room.room_type),
      differs: hasValueDifferences(entries.map((e) => e.room.room_type)),
      render: ({ room }) =>
        ROOM_TYPE_LABELS[room.room_type as DiscoveryRoomType] ??
        room.room_type?.replaceAll("_", " ") ??
        "Unknown",
    },
    {
      label: "People per room",
      values: entries.map((e) => e.room.sharing_capacity),
      differs: hasValueDifferences(entries.map((e) => e.room.sharing_capacity)),
      render: ({ room }) =>
        room.sharing_capacity == null ? "Unknown" : String(room.sharing_capacity),
    },
    {
      label: "Option beds available",
      values: beds,
      differs: hasValueDifferences(beds),
      render: ({ room }) => (
        <span className="inline-flex flex-wrap items-center">
          <span className="tabular-nums">{room.available_beds}</span>
          {bestBeds !== null && room.available_beds === bestBeds ? (
            <span className="hh-compare-best">Most beds</span>
          ) : null}
        </span>
      ),
    },
    {
      label: "AC",
      values: entries.map((e) => e.room.is_ac),
      differs: hasValueDifferences(entries.map((e) => e.room.is_ac)),
      render: ({ room }) => (
        <span className="inline-flex items-center gap-1.5 align-middle">
          {room.is_ac ? (
            <Check size={16} className="text-emerald-700" aria-hidden="true" />
          ) : (
            <Minus size={16} aria-hidden="true" />
          )}
          {room.is_ac ? "Yes" : "No"}
        </span>
      ),
    },
    {
      label: "Attached bath",
      values: entries.map((e) => e.room.has_attached_bath),
      differs: hasValueDifferences(entries.map((e) => e.room.has_attached_bath)),
      render: ({ room }) => (
        <span className="inline-flex items-center gap-1.5 align-middle">
          {room.has_attached_bath ? (
            <Check size={16} className="text-emerald-700" aria-hidden="true" />
          ) : (
            <Minus size={16} aria-hidden="true" />
          )}
          {room.has_attached_bath ? "Yes" : "No"}
        </span>
      ),
    },
  ];

  const eligibilityRows: RowSpec[] = [
    {
      label: "Stay type",
      values: entries.map((e) => e.listing.propertyType),
      differs: hasValueDifferences(entries.map((e) => e.listing.propertyType)),
      render: ({ listing }) => PROPERTY_TYPE_LABELS[listing.propertyType],
    },
    {
      label: "Gender policy",
      values: entries.map((e) => e.listing.genderPolicy),
      differs: hasValueDifferences(entries.map((e) => e.listing.genderPolicy)),
      render: ({ listing }) => GENDER_POLICY_LABELS[listing.genderPolicy],
    },
  ];

  const facilitySets = entries.map((e) =>
    e.listing.amenities.map((a) => a.name).sort().join("|")
  );
  const facilitiesDiffer = hasValueDifferences(facilitySets);

  const groups: [string, RowSpec[]][] = [
    ["Pricing", pricingRows],
    ...(locationRows.length ? [["Distance (Straight-Line)", locationRows] as [string, RowSpec[]]] : []),
    ["Rooms", roomRows],
    ["Eligibility", eligibilityRows],
  ];

  return (
    <>
      {selection}
      {entries.length < selected.length ? (
        <p role="status" className="mb-3 text-sm text-muted-foreground">
          Unavailable stays have been omitted.
        </p>
      ) : null}

      <CompareControls
        ids={entryIds}
        colleges={verifiedColleges.map((c) => ({
          slug: c.slug,
          label: c.shortName ? `${c.shortName} — ${c.cityName ?? c.locality}` : c.name,
        }))}
        selectedCollege={activeCollege?.slug ?? null}
        diffOnly={parsed.diffOnly}
        shareOrigin={shareOrigin}
      />

      <div className="hh-compare-frame">
        <div className="hh-compare-guide">
          <span>
            <i aria-hidden="true" />
            Shaded rows differ
          </span>
          <span className={entries.length === 3 ? "lg:hidden" : "md:hidden"}>
            <ArrowLeftRight size={15} aria-hidden="true" /> Scroll across
          </span>
        </div>
        <div role="region" aria-label="Stay comparison" tabIndex={0} className="hh-compare-scroll">
          <table className={entries.length === 3 ? "hh-compare-three" : "hh-compare-two"}>
            <caption className="sr-only">
              Lowest-rent available room option at each stay. Available beds refer to this option only.
            </caption>
            <thead>
              <tr>
                <th scope="col">
                  <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Selected
                  </span>
                  <div className="mt-1 text-base">{entries.length} stays</div>
                </th>
                {entries.map(({ listing: l, room }) => (
                  <th key={l.id} scope="col">
                    <div className="hh-compare-property">
                      <div className="hh-compare-photo">
                        <PropertyImageWithFallback
                          src={l.coverImageUrl}
                          alt=""
                          className="object-cover"
                          sizes="96px"
                          fallback={
                            <span
                              role="img"
                              aria-label="Photo unavailable"
                              className="absolute inset-0 grid place-items-center text-muted-foreground"
                            >
                              <ImageOff size={20} aria-hidden="true" />
                            </span>
                          }
                        />
                      </div>
                      <Link
                        replace
                        scroll={false}
                        prefetch={false}
                        href={buildComparePath(
                          entries.filter((e) => e.listing.id !== l.id).map((e) => e.listing.id),
                          { college: activeCollege?.slug ?? null, diffOnly: parsed.diffOnly }
                        )}
                        aria-label={"Remove " + l.title}
                        className="hh-compare-remove"
                      >
                        <X size={17} aria-hidden="true" />
                      </Link>
                      <Link href={"/properties/" + l.id} className="hh-compare-name">
                        {l.title}
                      </Link>
                      <span className="text-xs font-medium text-muted-foreground">
                        {[l.locality, l.cityName].filter(Boolean).join(", ")}
                      </span>
                      <span className="font-bold text-primary tabular-nums">
                        {money(room.monthly_rent_inr)}{" "}
                        <span className="text-xs font-medium text-muted-foreground">/ month</span>
                      </span>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            {groups.map(([group, rows]) => {
              const visibleRows = parsed.diffOnly ? rows.filter((r) => r.differs) : rows;
              if (!visibleRows.length) return null;
              return (
                <tbody key={group}>
                  <tr>
                    <th className="hh-compare-group" scope="rowgroup" colSpan={entries.length + 1}>
                      <span>{group}</span>
                    </th>
                  </tr>
                  {visibleRows.map((row) => (
                    <tr key={row.label} className={row.differs ? "hh-compare-diff" : undefined}>
                      <th scope="row">{row.label}</th>
                      {entries.map((entry, idx) => (
                        <td key={entry.listing.id}>{row.render(entry, idx)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              );
            })}
            {!parsed.diffOnly || facilitiesDiffer ? (
              <tbody>
                <tr className={facilitiesDiffer ? "hh-compare-diff" : undefined}>
                  <th scope="row" className="align-top">
                    Facilities
                  </th>
                  {entries.map((entry) => (
                    <td key={entry.listing.id} className="align-top">
                      <Facilities {...entry} />
                    </td>
                  ))}
                </tr>
              </tbody>
            ) : null}
          </table>
        </div>
      </div>

      <p className="mt-3 text-sm text-muted-foreground">
        Pricing and beds shown are for the lowest-priced available room option at each stay (not property-wide bed totals). Distances are straight-line estimates from verified public locations only. Confirm charges and availability with the owner.
      </p>
      {shareOrigin.includes("localhost") ? (
        <p className="mt-1 text-xs text-muted-foreground">
          Note: Localhost share links work only on this computer; public sharing becomes available after deployment.
        </p>
      ) : null}
    </>
  );
}

export default function ComparePage(props: Props) {
  return (
    <InfoPageShell hideHeader badge="" title="Compare stays" subtitle="">
      <div className="hh-compare-page">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Compare stays</h1>
          <Link
            className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-primary hover:underline"
            href="/search"
          >
            Explore stays <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </div>
        <p className="mb-4 text-sm text-muted-foreground">
          Compare up to three verified stays side by side using their lowest-priced available room option.
        </p>
        <Suspense
          fallback={
            <div className="hh-compare-notice" role="status">
              <div className="mb-4 h-20 rounded-xl bg-muted motion-safe:animate-pulse" />
              Checking availability…
            </div>
          }
        >
          <Table {...props} />
        </Suspense>
      </div>
    </InfoPageShell>
  );
}
