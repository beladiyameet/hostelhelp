"use client";
import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { GraduationCap, X } from "lucide-react";
import { LazyMap } from "./LazyMap";
import { CurrentLocation } from "./CurrentLocation";
import {
  MAP_LIMIT,
  propertyHref,
  type Bounds,
  type CollegeMarker,
  type Point,
  type Marker,
} from "@/lib/maps/validation";

type MapPayloadState = {
  key: string;
  markers: Marker[];
  count: number;
  colleges: CollegeMarker[];
  selectedCollegeId: string | null;
  radiusKm: 1 | 3 | 5 | null;
  error?: string;
};

export function DiscoveryMap({
  search,
  split,
  children,
}: {
  search: string;
  split: boolean;
  children?: ReactNode;
}) {
  const [attempt, setAttempt] = useState(0);
  const [area, setArea] = useState<Bounds | null>(null);
  const [position, setPosition] = useState<Point | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [previewCollegeId, setPreviewCollegeId] = useState<string | null>(null);
  const [showColleges, setShowColleges] = useState(true);
  const [state, setState] = useState<MapPayloadState | null>(null);
  const key = JSON.stringify([search, area, attempt]);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/discovery-map", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ search, bounds: area }),
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = await response.json();
        if (!controller.signal.aborted) {
          setState(
            response.ok
              ? {
                  key,
                  markers: data.markers ?? [],
                  count: data.count ?? 0,
                  colleges: data.colleges ?? [],
                  selectedCollegeId: data.selectedCollegeId ?? null,
                  radiusKm: data.radiusKm ?? null,
                }
              : {
                  key,
                  markers: [],
                  count: 0,
                  colleges: [],
                  selectedCollegeId: null,
                  radiusKm: null,
                  error: data.error,
                }
          );
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setState({
            key,
            markers: [],
            count: 0,
            colleges: [],
            selectedCollegeId: null,
            radiusKm: null,
            error: "Map results are unavailable.",
          });
        }
      });
    return () => controller.abort();
  }, [search, area, key]);

  const current = state?.key === key ? state : null;
  const selectedMarker = current?.markers.find((r) => r.id === selected);
  const visibleColleges = current?.colleges ?? [];
  const previewCollege = showColleges
    ? visibleColleges.find((c) => c.id === previewCollegeId) ?? null
    : null;
  const activeRadiusCollege =
    showColleges && current?.selectedCollegeId && current?.radiusKm
      ? visibleColleges.find((c) => c.id === current.selectedCollegeId) ?? null
      : null;
  const returnPath = "/search?" + search;

  return (
    <div className={split ? "grid min-w-0 gap-4 xl:grid-cols-2" : "min-w-0"}>
      <section className="min-w-0 space-y-3" aria-label="Discovery map">
        <div className="flex flex-wrap items-center gap-2.5">
          <CurrentLocation onLocation={setPosition} />
          <label className="inline-flex min-h-11 cursor-pointer select-none items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-within:ring-2 focus-within:ring-ring">
            <input
              type="checkbox"
              checked={showColleges}
              onChange={(event) => {
                const next = event.target.checked;
                setShowColleges(next);
                if (!next) setPreviewCollegeId(null);
              }}
              className="h-4 w-4 accent-primary"
            />
            <GraduationCap className="h-4 w-4 text-info-foreground" aria-hidden="true" />
            <span>Show colleges</span>
          </label>
          {area ? (
            <button
              type="button"
              onClick={() => setArea(null)}
              className="min-h-11 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground hover:bg-muted"
            >
              Clear map area
            </button>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-sm" role="status">
          <p className="text-foreground">
            {!current
              ? "Loading map results…"
              : current.error ??
                (current.count > MAP_LIMIT
                  ? `Showing ${MAP_LIMIT} of ${current.count} mappable stays. Narrow your filters or search a smaller area.`
                  : current.count
                    ? `${current.count} mappable stays. Other results are available in Grid View.`
                    : "No stays with public pins match this area and filters.")}
          </p>
          {activeRadiusCollege && current?.radiusKm ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-secondary-foreground">
              <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
              {current.radiusKm} km straight-line radius ·{" "}
              {activeRadiusCollege.shortName ?? activeRadiusCollege.name}
            </span>
          ) : null}
        </div>

        {current?.error ? (
          <button
            type="button"
            onClick={() => setAttempt((value) => value + 1)}
            className="min-h-11 rounded-lg border border-border bg-card px-3 text-sm font-medium hover:bg-muted"
          >
            Retry map results
          </button>
        ) : null}

        {!current?.error ? (
          <LazyMap
            key={search}
            markers={current?.markers ?? []}
            selected={selected}
            center={position}
            onSelect={setSelected}
            onArea={setArea}
            colleges={visibleColleges}
            showColleges={showColleges}
            selectedCollegeId={current?.selectedCollegeId ?? null}
            previewCollegeId={previewCollegeId}
            radiusKm={current?.radiusKm ?? null}
            onSelectCollege={setPreviewCollegeId}
          />
        ) : null}

        {previewCollege ? (
          <article
            aria-live="polite"
            className="flex items-start justify-between gap-3 rounded-xl border border-info-foreground/20 bg-info/50 p-3.5"
          >
            <div className="flex min-w-0 items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-info-foreground text-white">
                <GraduationCap className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide text-info-foreground">
                  Registered college
                  {previewCollege.shortName ? ` · ${previewCollege.shortName}` : ""}
                </p>
                <h3 className="break-words text-sm font-semibold text-foreground sm:text-base">
                  {previewCollege.name}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {[previewCollege.locality, previewCollege.cityName]
                    .filter(Boolean)
                    .join(", ")}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPreviewCollegeId(null)}
              aria-label="Close college preview"
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border bg-card text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </article>
        ) : null}

        {selectedMarker ? (
          <article
            aria-live="polite"
            className="flex flex-wrap gap-3 rounded-xl border border-border bg-card p-3"
          >
            {selectedMarker.image ? (
              <Image
                src={selectedMarker.image}
                alt=""
                width={104}
                height={78}
                unoptimized
                className="h-auto w-[104px] rounded-lg object-cover"
              />
            ) : null}
            <div className="min-w-0 flex-1">
              <p className="text-xs text-muted-foreground">
                Verified listing · {selectedMarker.locality}
              </p>
              <h3 className="break-words font-semibold">{selectedMarker.title}</h3>
              <p className="text-sm">
                From ₹{selectedMarker.rent.toLocaleString("en-IN")} / month
              </p>
              <Link
                href={propertyHref(selectedMarker.id, returnPath)}
                className="mt-1 inline-block text-sm font-semibold text-primary underline"
              >
                View details
              </Link>
            </div>
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="self-start rounded border px-2 py-1 text-sm hover:bg-muted"
            >
              Close preview
            </button>
          </article>
        ) : null}
      </section>

      {split ? (
        <div
          className="min-w-0"
          onFocus={(event) => {
            const element = (event.target as HTMLElement).closest<HTMLElement>(
              "[data-map-property]"
            );
            if (element?.dataset.mapProperty) {
              setSelected(element.dataset.mapProperty);
            }
          }}
          onClick={(event) => {
            const element = (event.target as HTMLElement).closest<HTMLElement>(
              "[data-map-property]"
            );
            if (element?.dataset.mapProperty) {
              setSelected(element.dataset.mapProperty);
            }
          }}
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}
