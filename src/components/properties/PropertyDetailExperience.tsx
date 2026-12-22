"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bath,
  BedDouble,
  Building2,
  CheckCircle2,
  Copy,
  GraduationCap,
  Landmark,
  MapPin,
  MessageSquare,
  ShieldCheck,
  Share2,
  Snowflake,
  Users,
} from "lucide-react";
import { PropertyPhotoGallery } from "@/components/discovery/PropertyPhotoGallery";
import { ExpenseCalculator } from "@/components/properties/ExpenseCalculator";
import { PropertyVisitChecklist } from "@/components/properties/PropertyVisitChecklist";
import {
  PropertyRoomSelectionProvider,
  usePropertyRoomSelection,
} from "@/components/properties/PropertyRoomSelectionContext";
import { buildCanonicalPropertyUrl } from "@/lib/discovery/expense";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  AMENITY_CATEGORY_LABELS,
  GENDER_POLICY_LABELS,
  PROPERTY_TYPE_LABELS,
  ROOM_TYPE_LABELS,
} from "@/lib/discovery/constants";
import type {
  PublicListingDetail,
  PublicPropertyAmenityItem,
} from "@/lib/discovery/data";
import { formatInr } from "@/lib/utils";

interface PropertyDetailExperienceProps {
  property: PublicListingDetail;
  searchReturnPath: string;
  location?: {links:{google:string;osm:string}|null;distance:number|null}|null;
  tools?: React.ReactNode;
  inquiryAction: { label: string; href: string };
  favouriteSlot: React.ReactNode;
  inquirySlot: React.ReactNode;
  reportSlot: React.ReactNode;
  alertSlot?: React.ReactNode;
  visitSlot?: React.ReactNode;
}

function groupAmenities(amenities: PublicPropertyAmenityItem[]) {
  const map = new Map<string, PublicPropertyAmenityItem[]>();
  for (const amenity of amenities) {
    map.set(amenity.category, [...(map.get(amenity.category) ?? []), amenity]);
  }
  return Array.from(map.entries()).map(([category, items]) => ({
    category,
    label: AMENITY_CATEGORY_LABELS[category] ?? "Amenities",
    items,
  }));
}

function CopyAddressButton({ address }: { address: string }) {
  const [message, setMessage] = useState("");
  const [fallback, setFallback] = useState(false);

  const copyAddress = async () => {
    setMessage("");
    setFallback(false);
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(address);
      setMessage("Address copied.");
    } catch {
      setFallback(true);
      setMessage("Copy the address manually.");
    }
  };

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={copyAddress}
        className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground hover:bg-muted focus-visible:hh-keyboard-focus"
      >
        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
        Copy address
      </button>
      {message && <p role="status" className="text-xs text-muted-foreground">{message}</p>}
      {fallback && (
        <input
          readOnly
          aria-label="Address to copy manually"
          value={address}
          onFocus={(event) => event.currentTarget.select()}
          className="h-10 w-full rounded-lg border border-input bg-card px-3 text-xs text-foreground"
        />
      )}
    </div>
  );
}

function SharePropertyButton({ property }: { property: PublicListingDetail }) {
  const [message, setMessage] = useState("");
  const [fallbackUrl, setFallbackUrl] = useState("");

  const share = async () => {
    setMessage("");
    setFallbackUrl("");
    const url = buildCanonicalPropertyUrl(window.location.origin, property.id);
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: property.title,
          text: `${property.title} — ${property.locality}, ${property.cityName}`,
          url,
        });
        setMessage("Property link shared.");
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(url);
      setMessage("Property link copied.");
    } catch {
      setFallbackUrl(url);
      setMessage("Copy the property link manually.");
    }
  };

  return (
    <div className="min-w-0">
      <Button type="button" variant="outline" size="sm" onClick={share}>
        <Share2 className="h-4 w-4" aria-hidden="true" />
        Share
      </Button>
      {message && <p role="status" className="mt-1 text-xs text-muted-foreground">{message}</p>}
      {fallbackUrl && (
        <input
          readOnly
          aria-label="Property link to copy manually"
          value={fallbackUrl}
          onFocus={(event) => event.currentTarget.select()}
          className="mt-2 h-10 w-full rounded-lg border border-input bg-card px-3 text-xs"
        />
      )}
    </div>
  );
}

function RoomAndPriceContent({ property }: { property: PublicListingDetail }) {
  const roomSelection = usePropertyRoomSelection();
  const selectedRoom = roomSelection?.selectedRoom ?? null;

  return (
    <>
      <Card id="rooms">
        <CardHeader>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold tracking-tight text-foreground">
              Room options {property.roomFailure ? null : "(" + property.roomOptions.length + ")"}
            </h2>
            {selectedRoom && (
              <button
                type="button"
                onClick={() => roomSelection?.setSelectedRoomId("")}
                className="min-h-10 rounded-lg px-2 text-xs font-semibold text-muted-foreground hover:text-foreground focus-visible:hh-keyboard-focus"
              >
                Clear selection
              </button>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {property.roomFailure ? <p role="alert">Room details unavailable. Refresh to try again.</p> : property.roomOptions.length === 0 ? (
            <p className="text-sm text-muted-foreground">No open beds are currently listed.</p>
          ) : (
            property.roomOptions.map((room) => {
              const selected = roomSelection?.selectedRoomId === room.id;
              return (
                <button
                  type="button"
                  key={room.id}
                  aria-pressed={selected}
                  onClick={() => roomSelection?.setSelectedRoomId(selected ? "" : room.id)}
                  className={`w-full rounded-xl border p-4 text-left transition-colors focus-visible:hh-keyboard-focus ${
                    selected
                      ? "border-primary bg-primary/5 ring-1 ring-primary/20"
                      : "border-border bg-background hover:border-primary/30"
                  }`}
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-foreground">{room.label}</h3>
                        <Badge variant="primary">{ROOM_TYPE_LABELS[room.roomType]}</Badge>
                        {selected && (
                          <Badge variant="outline" className="border-primary/30 bg-card text-primary">
                            Selected
                          </Badge>
                        )}
                      </div>
                      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5 text-primary" />Capacity {room.sharingCapacity}</span>
                        <span className="inline-flex items-center gap-1"><Snowflake className="h-3.5 w-3.5 text-primary" />{room.isAc ? "AC" : "Non-AC"}</span>
                        <span className="inline-flex items-center gap-1"><Bath className="h-3.5 w-3.5 text-primary" />{room.hasAttachedBath ? "Attached bath" : "Shared bath"}</span>
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700"><BedDouble className="h-3.5 w-3.5" />{room.availableBeds} {room.availableBeds === 1 ? "bed" : "beds"} available</span>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-end justify-between gap-3 sm:block sm:text-right">
                      <span className={`inline-flex min-h-10 items-center justify-center rounded-lg px-3 text-xs font-bold ${
                        selected
                          ? "border border-primary bg-primary text-primary-foreground"
                          : "border border-border bg-card text-foreground"
                      }`}>
                        {selected ? (
                          <>
                            <CheckCircle2 className="mr-1 h-4 w-4" aria-hidden="true" />
                            Selected
                          </>
                        ) : (
                          "Select room"
                        )}
                      </span>
                      <div>
                      <p className="text-xl font-bold tabular-nums text-foreground">{formatInr(room.monthlyRentInr)}<span className="text-xs font-medium text-muted-foreground"> / month</span></p>
                      <p className="mt-1 text-xs font-medium text-muted-foreground">Security Deposit: {formatInr(room.securityDepositInr)}</p>
                      </div>
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="text-lg font-bold tracking-tight text-foreground">Listed Cost Breakdown</h2>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-border bg-background p-4">
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Monthly rent</dt>
              <dd className="mt-1 text-xl font-bold tabular-nums text-foreground">{formatInr(selectedRoom?.monthlyRentInr ?? property.startingRentInr)} <span className="text-xs font-medium text-muted-foreground">/ month</span></dd>
            </div>
            <div className="rounded-xl border border-border bg-background p-4">
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Listed security deposit</dt>
              <dd className="mt-1 text-xl font-bold tabular-nums text-foreground">
                {selectedRoom
                  ? formatInr(selectedRoom.securityDepositInr)
                  : "Select a room"}
              </dd>
            </div>
          </dl>
          {selectedRoom && (
            <p className="mt-3 text-xs font-medium text-muted-foreground">Selected room: {selectedRoom.label}</p>
          )}
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
            Confirm the deposit, additional charges and payment terms with the property owner.
            A zero value is the stored deposit and does not guarantee that no deposit is required.
          </p>
        </CardContent>
      </Card>
    </>
  );
}

function SidebarAndMobileBar({
  property,
  inquiryAction,
  favouriteSlot,
  inquirySlot,
  reportSlot,
  alertSlot,
  visitSlot,
}: {
  property: PublicListingDetail;
  tools?: React.ReactNode;
  inquiryAction: { label: string; href: string };
  favouriteSlot: React.ReactNode;
  inquirySlot: React.ReactNode;
  reportSlot: React.ReactNode;
  alertSlot?: React.ReactNode;
  visitSlot?: React.ReactNode;
}) {
  const roomSelection = usePropertyRoomSelection();
  const selectedRoom = roomSelection?.selectedRoom ?? null;
  const [galleryExpanded, setGalleryExpanded] = useState(false);

  useEffect(() => {
    const open = () => setGalleryExpanded(true);
    const close = () => setGalleryExpanded(false);
    window.addEventListener("hostelhelp-gallery-open", open);
    window.addEventListener("hostelhelp-gallery-close", close);
    return () => {
      window.removeEventListener("hostelhelp-gallery-open", open);
      window.removeEventListener("hostelhelp-gallery-close", close);
    };
  }, []);

  return (
    <>
      <aside id="inquiry-panel" className="lg:col-span-4">
        <Card className="lg:sticky lg:top-22">
          <CardContent className="space-y-4 p-5 sm:p-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {selectedRoom ? "Selected Room Rent" : "Starting Monthly Rent"}
              </p>
              <p className="mt-1 text-3xl font-bold tabular-nums text-foreground">
                {formatInr(selectedRoom?.monthlyRentInr ?? property.startingRentInr)}
                <span className="ml-1.5 text-sm font-medium text-muted-foreground">/ month</span>
              </p>
              {selectedRoom && (
                <p className="mt-1 text-xs font-medium text-muted-foreground">
                  Listed deposit: {formatInr(selectedRoom.securityDepositInr)}
                </p>
              )}
              {property.roomFailure ? <p className="mt-2 text-xs text-muted-foreground">Room availability unavailable</p> : <p className="mt-2 text-xs font-semibold text-emerald-700">
                {selectedRoom
                  ? `${selectedRoom.availableBeds} ${selectedRoom.availableBeds === 1 ? "bed" : "beds"} available`
                  : `${property.totalAvailableBeds} ${property.totalAvailableBeds === 1 ? "bed" : "beds"} available`}
                {selectedRoom ? ` for ${selectedRoom.label}` : ` across ${property.availableRoomCount} ${property.availableRoomCount === 1 ? "room option" : "room options"}`}
              </p>}
            </div>
            <div className="rounded-xl border border-border bg-background p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Listed By</p>
              <div className="mt-2 flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-sm font-bold text-primary">
                    {property.hostDisplayName.slice(0, 1).toUpperCase()}
                  </div>
                  <span className="break-words text-sm font-bold text-foreground">{property.hostDisplayName}</span>
                </div>
                {property.isVerifiedOwner && (
                  <Badge variant="outline" className="shrink-0 border-emerald-200 bg-emerald-50 text-emerald-800">
                    Verified Owner
                  </Badge>
                )}
              </div>
            </div>
            {favouriteSlot}
            {visitSlot}
            {alertSlot}
            {inquirySlot}
            {reportSlot}
            <div className="border-t border-border/80 pt-3 text-center">
              <Link href="/contact" className="text-xs font-medium text-muted-foreground underline-offset-4 hover:text-primary hover:underline">
                Need help? Contact HostelHelp Support
              </Link>
            </div>
          </CardContent>
        </Card>
      </aside>

      {!galleryExpanded && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 shadow-[0_-8px_24px_rgba(15,23,42,0.08)] backdrop-blur lg:hidden">
          <a
            href={inquiryAction.href}
            className="mx-auto flex min-h-12 max-w-md items-center justify-between rounded-xl bg-primary px-4 text-primary-foreground shadow-sm focus-visible:hh-keyboard-focus"
          >
            <span className="min-w-0">
              <span className="block text-[11px] opacity-85">{selectedRoom ? selectedRoom.label : "Starting from"}</span>
              <span className="block text-sm font-bold tabular-nums">
                {formatInr(selectedRoom?.monthlyRentInr ?? property.startingRentInr)} / month
              </span>
            </span>
            <span className="inline-flex items-center gap-1 text-sm font-bold">
              <MessageSquare className="h-4 w-4" aria-hidden="true" />
              {inquiryAction.label}
            </span>
          </a>
        </div>
      )}
    </>
  );
}

export function PropertyDetailExperience(props: PropertyDetailExperienceProps) {
  const { property, searchReturnPath, location, inquiryAction, favouriteSlot, inquirySlot, reportSlot, alertSlot, visitSlot } = props;
  const groupedAmenities = useMemo(() => groupAmenities(property.amenities), [property.amenities]);
  const [descriptionExpanded, setDescriptionExpanded] = useState(false);
  const isLongDescription = property.description.length > 320;

  const addressCandidates = [
    property.addressLine,
    property.addressLine.toLowerCase().includes(property.locality.toLowerCase())
      ? null
      : property.locality,
    property.addressLine.toLowerCase().includes(property.cityName.toLowerCase())
      ? null
      : property.cityName,
    property.postalCode,
    property.addressLine.toLowerCase().includes(property.cityState.toLowerCase())
      ? null
      : property.cityState,
  ];
  const addressParts = addressCandidates.filter(
    (part, index, parts): part is string =>
      Boolean(part) &&
      parts.findIndex(
        (candidate) =>
          candidate?.trim().toLowerCase() === part?.trim().toLowerCase()
      ) === index
  );
  const address = addressParts.join(", ");

  return (
    <PropertyRoomSelectionProvider roomOptions={property.roomOptions}>
      <div className="mx-auto max-w-7xl px-4 pb-28 pt-6 sm:px-6 sm:pt-8 lg:px-8 lg:pb-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav aria-label="Breadcrumb" className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Link href="/" className="hover:text-foreground">Home</Link>
            <span aria-hidden="true">/</span>
            <Link href={searchReturnPath} className="hover:text-foreground">Explore Stays</Link>
            <span aria-hidden="true">/</span>
            <span className="truncate font-semibold text-foreground">{property.title}</span>
          </nav>
          <Button asChild variant="outline" size="sm">
            <Link href={searchReturnPath}><ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />Back to search</Link>
          </Button>
        </div>

        <header className="mt-5 rounded-2xl border border-border bg-card p-5 shadow-2xs sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="primary">{PROPERTY_TYPE_LABELS[property.propertyType]}</Badge>
                <Badge variant="outline" className="bg-secondary text-secondary-foreground">{GENDER_POLICY_LABELS[property.genderPolicy]}</Badge>
                {property.isVerified && (
                  <Badge variant="outline" className="gap-1 border-emerald-200 bg-emerald-50 text-emerald-800">
                    <ShieldCheck className="h-3 w-3" aria-hidden="true" />Admin Verified
                  </Badge>
                )}
              </div>
              <h1 className="mt-3 break-words text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">{property.title}</h1>
              <div className="mt-3 flex flex-col gap-2 text-sm text-muted-foreground sm:flex-row sm:flex-wrap">
                <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4 text-primary" />{property.locality}, {property.cityName}</span>
                {(property.collegeName || property.collegeShortName) && (
                  <span className="inline-flex items-center gap-1.5 font-medium text-primary"><GraduationCap className="h-4 w-4" />Near {property.collegeName ?? property.collegeShortName}</span>
                )}
              </div>
            </div>
            <SharePropertyButton property={property} />
          </div>
        </header>

        <nav aria-label="Property sections" className="mt-4 overflow-x-auto rounded-xl border border-border bg-card p-1.5">
          <div className="flex min-w-max items-center gap-1">
            {[["Photos", "photos"], ["Rooms", "rooms"], ["Amenities", "amenities"], ["Location", "location"], ["Owner", "inquiry-panel"]].map(([label, id]) => (
              <a key={id} href={`#${id}`} className="inline-flex min-h-10 items-center rounded-lg px-3 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:hh-keyboard-focus">{label}</a>
            ))}
          </div>
        </nav>

        <div className="mt-6 grid items-start gap-6 lg:grid-cols-12 lg:gap-8">
          <div className="min-w-0 space-y-6 lg:col-span-8">
            <Card id="photos" className="scroll-mt-24 overflow-hidden">
              {property.images.length > 0 ? (
                <CardContent className="p-3 sm:p-4">
                  <PropertyPhotoGallery
                    images={property.images}
                    propertyTitle={property.title}
                    locality={property.locality}
                    cityName={property.cityName}
                    frameClassName="aspect-[16/9] h-auto min-h-[220px] w-full sm:min-h-[360px] lg:min-h-[420px]"
                    previewSizes="(max-width: 639px) calc(100vw - 32px), (max-width: 1023px) 90vw, 66vw"
                    showThumbnails
                    showViewAll
                  />
                </CardContent>
              ) : (
                <CardContent className="flex min-h-64 flex-col items-center justify-center p-6 text-center">
                  <Building2 className="h-8 w-8 text-primary" aria-hidden="true" />
                  <h2 className="mt-3 text-lg font-bold">{property.imageFailure ? "Photos temporarily unavailable" : "No property photos yet"}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">{property.imageFailure ? "Refresh to try again." : "The property owner has not uploaded photographs."}</p>
                </CardContent>
              )}
            </Card>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="rounded-xl border border-border bg-card p-3"><p className="text-[11px] text-muted-foreground">Starting rent</p><p className="mt-1 font-bold tabular-nums">{formatInr(property.startingRentInr)}<span className="text-xs text-muted-foreground"> /mo</span></p></div>
              <div className="rounded-xl border border-border bg-card p-3"><p className="text-[11px] text-muted-foreground">{property.totalAvailableBeds === 1 ? "Bed available" : "Beds available"}</p><p className="mt-1 font-bold tabular-nums">{property.roomFailure ? "—" : property.totalAvailableBeds}</p></div>
              <div className="rounded-xl border border-border bg-card p-3"><p className="text-[11px] text-muted-foreground">{property.availableRoomCount === 1 ? "Room option" : "Room options"}</p><p className="mt-1 font-bold tabular-nums">{property.roomFailure ? "—" : property.availableRoomCount}</p></div>
              <div className="rounded-xl border border-border bg-card p-3"><p className="text-[11px] text-muted-foreground">Accommodation</p><p className="mt-1 text-sm font-bold">{PROPERTY_TYPE_LABELS[property.propertyType]}</p></div>
            </div>

            <Card>
              <CardHeader><h2 className="text-lg font-bold tracking-tight text-foreground">About this Property</h2></CardHeader>
              <CardContent>
                <p className={`whitespace-pre-line text-sm leading-7 text-muted-foreground ${isLongDescription && !descriptionExpanded ? "line-clamp-6" : ""}`}>{property.description}</p>
                {isLongDescription && (
                  <button type="button" onClick={() => setDescriptionExpanded((value) => !value)} className="mt-3 min-h-10 text-sm font-semibold text-primary hover:underline focus-visible:hh-keyboard-focus">
                    {descriptionExpanded ? "Show less" : "Read more"}
                  </button>
                )}
              </CardContent>
            </Card>

            <RoomAndPriceContent property={property} />

            <ExpenseCalculator
              propertyId={property.id}
              propertyTitle={property.title}
              locality={property.locality}
              cityName={property.cityName}
              startingRentInr={property.startingRentInr}
            />

            {props.tools}
            <Card id="amenities">
              <CardHeader><h2 className="text-lg font-bold tracking-tight text-foreground">Amenities &amp; Facilities</h2></CardHeader>
              <CardContent>
                {property.amenityFailure ? <p role="alert">Facilities temporarily unavailable.</p> : groupedAmenities.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No facility highlights have been added to this listing yet.</p>
                ) : (
                  <div className="grid gap-5 sm:grid-cols-2">
                    {groupedAmenities.map((group) => (
                      <div key={group.category}>
                        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{group.label}</h3>
                        <ul className="mt-2 space-y-2">
                          {group.items.map((amenity) => (
                            <li key={amenity.id} className="rounded-lg border border-border bg-background px-3 py-2.5">
                              <span className="flex items-center gap-2 text-sm font-medium"><CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />{amenity.name}</span>
                              {amenity.notes && <p className="mt-1 pl-6 text-xs text-muted-foreground">{amenity.notes}</p>}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card id="location">
              <CardHeader><h2 className="text-lg font-bold tracking-tight text-foreground">Location</h2></CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><div><p className="text-xs text-muted-foreground">Address</p><p className="mt-1 text-sm font-medium text-foreground">{address}</p></div></div>
                  {property.nearbyLandmark && <div className="flex items-start gap-2"><Landmark className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><div><p className="text-xs text-muted-foreground">Nearby landmark</p><p className="mt-1 text-sm font-medium text-foreground">{property.nearbyLandmark}</p></div></div>}
                  {(property.collegeName || property.collegeShortName) && <div className="flex items-start gap-2"><GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><div><p className="text-xs text-muted-foreground">Nearby college</p><p className="mt-1 text-sm font-medium text-foreground">{property.collegeName ?? property.collegeShortName}</p></div></div>}
                </div>
                <CopyAddressButton address={address} />
                {location?.links?<div className="flex flex-wrap gap-3 text-sm">
                  <a href={location.links.google} target="_blank" rel="noopener noreferrer" className="underline">Google Maps directions</a>
                  <a href={location.links.osm} target="_blank" rel="noopener noreferrer" className="underline">OpenStreetMap directions</a>
                </div>:<p className="text-sm text-muted-foreground">A verified public pin is unavailable.</p>}
                {location?.distance!=null?<p className="text-sm">{location.distance.toFixed(1)} km straight-line distance to the college</p>:<p className="text-sm text-muted-foreground">Verified college distance is unavailable.</p>}
              </CardContent>
            </Card>

            <PropertyVisitChecklist propertyId={property.id} />

            <Card className="border-info/60">
              <CardContent className="p-5 sm:p-6">
                <h2 className="flex items-center gap-2 text-lg font-bold text-foreground">
                  <ShieldCheck className="h-5 w-5 text-primary" aria-hidden="true" />
                  Stay safe with HostelHelp
                </h2>
                <ul className="mt-3 space-y-2 text-sm leading-relaxed text-muted-foreground">
                  <li>Visit the property before making payments.</li>
                  <li>Confirm charges and refund conditions.</li>
                  <li>Never share passwords or OTPs.</li>
                  <li>Request payment receipts.</li>
                  <li>Report suspicious listings.</li>
                </ul>
                <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                  Listing approval does not guarantee property quality or payment safety.
                </p>
              </CardContent>
            </Card>
          </div>

          <SidebarAndMobileBar
            property={property}
            inquiryAction={inquiryAction}
            favouriteSlot={favouriteSlot}
            alertSlot={alertSlot}
            visitSlot={visitSlot}
            inquirySlot={inquirySlot}
            reportSlot={reportSlot}
          />
        </div>
      </div>
    </PropertyRoomSelectionProvider>
  );
}
