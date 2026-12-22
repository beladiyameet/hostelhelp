"use client";
import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { Circle, MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import Cluster from "react-leaflet-cluster";
import "./location.css";
import "leaflet/dist/leaflet.css";
import "react-leaflet-cluster/dist/assets/MarkerCluster.css";
import "react-leaflet-cluster/dist/assets/MarkerCluster.Default.css";
import { radiusMeters, type Bounds, type CollegeMarker, type Marker as MapMarker, type Point } from "@/lib/maps/validation";

const home: [number, number] = [21.17, 72.83];
const tileKey = process.env.NEXT_PUBLIC_GEOAPIFY_TILE_KEY;
const attribution =
  '<a href="https://www.geoapify.com/" target="_blank" rel="noopener noreferrer">Powered by Geoapify</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a>';

// Static Lucide GraduationCap SVG (no dynamic/user HTML interpolation)
const COLLEGE_ICON_HTML =
  '<span class="hh-college-pin-inner" aria-hidden="true">' +
  '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
  '<path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"/>' +
  '<path d="M22 10v6"/>' +
  '<path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/>' +
  "</svg></span>";

type Props = {
  pin?: Point | null;
  onPin?: (point: Point) => void;
  center?: Point | null;
  markers?: MapMarker[];
  selected?: string | null;
  onSelect?: (id: string) => void;
  onArea?: (bounds: Bounds) => void;
  colleges?: CollegeMarker[];
  showColleges?: boolean;
  selectedCollegeId?: string | null;
  previewCollegeId?: string | null;
  radiusKm?: 1 | 3 | 5 | null;
  onSelectCollege?: (id: string) => void;
};

function Controls({ onArea, onPin, center }: Props) {
  const map = useMapEvents({
    click: (event) => onPin?.({ lat: event.latlng.lat, lng: event.latlng.lng }),
  });
  return (
    <div className="absolute right-2 top-2 z-[500] flex flex-wrap justify-end gap-2">
      {center ? (
        <button
          type="button"
          className="rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium text-foreground shadow-xs hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={() => map.setView([center.lat, center.lng], 14, { animate: false })}
        >
          Center on location
        </button>
      ) : null}
      {onArea ? (
        <button
          type="button"
          className="rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium text-foreground shadow-xs hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={() => {
            const b = map.getBounds();
            const round = (n: number) => Math.round(n * 1000) / 1000;
            onArea({
              south: round(b.getSouth()),
              west: round(b.getWest()),
              north: round(b.getNorth()),
              east: round(b.getEast()),
            });
          }}
        >
          Search this area
        </button>
      ) : null}
    </div>
  );
}

function InitialMarkers({
  markers,
  colleges,
  selectedCollege,
}: {
  markers: MapMarker[];
  colleges: CollegeMarker[];
  selectedCollege: CollegeMarker | null;
}) {
  const map = useMap();
  const fitted = useRef(false);
  useEffect(() => {
    if (fitted.current) return;
    const pts: [number, number][] = markers.map((m) => [m.lat, m.lng]);
    if (!pts.length && selectedCollege) {
      fitted.current = true;
      map.setView([selectedCollege.lat, selectedCollege.lng], 13, { animate: false });
      return;
    }
    if (!pts.length && colleges.length) {
      pts.push(...colleges.map((c): [number, number] => [c.lat, c.lng]));
    }
    if (!pts.length) return;
    fitted.current = true;
    map.fitBounds(pts, { padding: [35, 36], maxZoom: 14, animate: false });
  }, [map, markers, colleges, selectedCollege]);
  return null;
}

function PickerMarker({
  pin,
  onPin,
}: {
  pin: Point;
  onPin?: (pin: Point) => void;
}) {
  const map = useMap();
  return (
    <Marker
      position={[pin.lat, pin.lng]}
      draggable={Boolean(onPin)}
      icon={L.divIcon({
        className: "hh-map-pin",
        html: "<span></span>",
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      })}
      title="Selected property pin"
      alt="Selected property pin"
      eventHandlers={{
        dragend: (event) => {
          const pos = event.target.getLatLng();
          onPin?.({ lat: pos.lat, lng: pos.lng });
        },
        add: () => {
          if (!map.getBounds().contains([pin.lat, pin.lng])) {
            map.setView([pin.lat, pin.lng], 14, { animate: false });
          }
        },
      }}
    />
  );
}

const format = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

export function MapCanvas(props: Props) {
  const [tileError, setTileError] = useState(false);
  const visibleColleges = props.showColleges !== false ? props.colleges ?? [] : [];
  const selectedCollege =
    props.selectedCollegeId && visibleColleges.length
      ? visibleColleges.find((c) => c.id === props.selectedCollegeId) ?? null
      : null;
  const circleRadius = radiusMeters(props.radiusKm);
  const first =
    props.pin ??
    props.markers?.[0] ??
    selectedCollege ??
    visibleColleges[0] ??
    props.center;

  return (
    <div className="min-w-0 overflow-hidden rounded-xl border border-border bg-muted">
      {!tileKey || tileError ? (
        <p role="status" className="px-3 py-2 text-sm">
          Map tiles are unavailable. Use the grid or enter coordinates manually.
        </p>
      ) : null}
      <MapContainer
        center={first ? [first.lat, first.lng] : home}
        zoom={props.pin ? 14 : props.markers?.length || visibleColleges.length ? 11 : 9}
        minZoom={5}
        maxZoom={18}
        maxBounds={[
          [5, 60],
          [38, 100],
        ]}
        scrollWheelZoom={false}
        zoomAnimation={false}
        fadeAnimation={false}
        markerZoomAnimation={false}
        className="isolate h-[46vh] min-h-72 max-h-[540px] w-full bg-muted"
      >
        {tileKey ? (
          <TileLayer
            url={
              "https://maps.geoapify.com/v1/tile/osm-bright/{z}/{x}/{y}.png?apiKey=" +
              encodeURIComponent(tileKey)
            }
            attribution={attribution}
            maxNativeZoom={18}
            noWrap
            updateWhenIdle
            keepBuffer={1}
            eventHandlers={{
              tileerror: () => setTileError(true),
              tileload: () => setTileError(false),
            }}
          />
        ) : null}
        <Controls {...props} />
        {props.pin ? (
          <PickerMarker
            key={props.pin.lat + "," + props.pin.lng}
            pin={props.pin}
            onPin={props.onPin}
          />
        ) : null}
        {props.markers || visibleColleges.length ? (
          <InitialMarkers
            markers={props.markers ?? []}
            colleges={visibleColleges}
            selectedCollege={selectedCollege}
          />
        ) : null}

        {selectedCollege && circleRadius ? (
          <Circle
            center={[selectedCollege.lat, selectedCollege.lng]}
            radius={circleRadius}
            interactive={false}
            pathOptions={{
              color: "#304f6d",
              weight: 2,
              opacity: 0.78,
              fillColor: "#dce6ef",
              fillOpacity: 0.25,
            }}
          />
        ) : null}

        {visibleColleges.map((college) => {
          const isHighlighted =
            college.id === props.selectedCollegeId ||
            college.id === props.previewCollegeId;
          const label = college.shortName
            ? `${college.name} (${college.shortName}) · College`
            : `${college.name} · College`;
          return (
            <Marker
              key={"college-" + college.id}
              position={[college.lat, college.lng]}
              zIndexOffset={isHighlighted ? 500 : 250}
              icon={L.divIcon({
                className: "hh-college-pin" + (isHighlighted ? " is-selected" : ""),
                html: COLLEGE_ICON_HTML,
                iconSize: [34, 34],
                iconAnchor: [17, 17],
              })}
              title={label}
              alt={label}
              eventHandlers={{
                click: () => props.onSelectCollege?.(college.id),
              }}
            />
          );
        })}

        {props.markers ? (
          <Cluster chunkedLoading animate={false} showCoverageOnHover={false}>
            {props.markers.map((item) => {
              const value = Number.isFinite(item.rent)
                ? format.format(item.rent)
                : "—";
              return (
                <Marker
                  key={item.id}
                  position={[item.lat, item.lng]}
                  icon={L.divIcon({
                    className:
                      "hh-price-pin" +
                      (item.id === props.selected ? " is-selected" : ""),
                    html: "<span>₹" + value + "</span>",
                    iconSize: [84, 30],
                    iconAnchor: [42, 15],
                  })}
                  title={item.title + " · ₹" + value + " per month"}
                  alt={item.title}
                  eventHandlers={{ click: () => props.onSelect?.(item.id) }}
                />
              );
            })}
          </Cluster>
        ) : null}
      </MapContainer>
    </div>
  );
}
