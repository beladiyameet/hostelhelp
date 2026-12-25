"use client";

import type { UploadMode } from "@/lib/security/upload-policy";

import { useRef, useState, type KeyboardEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BedDouble,
  CheckCircle2,
  Eye,
  FileText,
  Image as ImageIcon,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { AmenitiesSelector } from "@/components/owner/AmenitiesSelector";
import { PropertyDetailsForm } from "@/components/owner/PropertyDetailsForm";
import { PropertyImagesManager } from "@/components/owner/PropertyImagesManager";
import { PropertyStatusBadge } from "@/components/owner/PropertyStatusBadge";
import { PropertyVerificationPanel } from "@/components/owner/PropertyVerificationPanel";
import { RoomOptionsManager } from "@/components/owner/RoomOptionsManager";
import { cn } from "@/lib/utils";
import type {
  CatalogAmenity,
  CatalogCity,
  CatalogCollege,
  OwnerPropertyDetail,
} from "@/lib/owner/data";
import { PROPERTY_STATUS_META } from "@/lib/owner/validation";

interface OwnerPropertyWorkspaceProps {
  property: OwnerPropertyDetail;
  uploadMode: UploadMode;
  hostedUploadLimit: boolean;
  cities: CatalogCity[];
  colleges: CatalogCollege[];
  amenitiesCatalog: CatalogAmenity[];
  ownerId: string;
  initialHostDisplayName: string | null;
  justCreated?: boolean;
  initialPreview?: boolean;
  returnHref?: string;
}

type WorkspaceTab = "details" | "rooms" | "amenities" | "photos" | "submit";

/**
 * Tabbed management console for a single owned property.
 */
export function OwnerPropertyWorkspace({
  property,
  uploadMode,
  hostedUploadLimit,
  cities,
  colleges,
  amenitiesCatalog,
  ownerId,
  initialHostDisplayName,
  justCreated,
  initialPreview = false,
  returnHref = "/owner/properties",
}: OwnerPropertyWorkspaceProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(
    justCreated ? "rooms" : "details"
  );
  const [showPreview, setShowPreview] = useState(initialPreview);
  const tabRefs = useRef<Partial<Record<WorkspaceTab, HTMLButtonElement | null>>>(
    {}
  );

  const statusMeta = PROPERTY_STATUS_META[property.status];

  const tabs: {
    key: WorkspaceTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { key: "details", label: "Property Details", icon: FileText },
    { key: "rooms", label: `Rooms (${property.rooms.length})`, icon: BedDouble },
    {
      key: "amenities",
      label: `Amenities (${property.selectedAmenities.length})`,
      icon: Sparkles,
    },
    {
      key: "photos",
      label: `Photos (${property.images.length})`,
      icon: ImageIcon,
    },
    { key: "submit", label: "Verify & Submit", icon: Send },
  ];

  function handleTabKeyDown(
    e: KeyboardEvent<HTMLButtonElement>,
    index: number
  ) {
    let nextIndex: number | null = null;
    if (e.key === "ArrowRight") {
      nextIndex = (index + 1) % tabs.length;
    } else if (e.key === "ArrowLeft") {
      nextIndex = (index - 1 + tabs.length) % tabs.length;
    } else if (e.key === "Home") {
      nextIndex = 0;
    } else if (e.key === "End") {
      nextIndex = tabs.length - 1;
    }
    if (nextIndex === null) return;
    e.preventDefault();
    const nextTab = tabs[nextIndex];
    setActiveTab(nextTab.key);
    tabRefs.current[nextTab.key]?.focus();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={returnHref}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to My Properties</span>
        </Link>
        <span className="text-xs text-muted-foreground">
          Last updated{" "}
          {new Date(property.updated_at).toLocaleString("en-IN", {
            dateStyle: "medium",
            timeStyle: "short",
          })}
        </span>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setShowPreview((value) => !value)}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border bg-card px-3 text-xs font-semibold text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {showPreview ? (
            <>
              <X className="h-4 w-4" aria-hidden="true" />
              Close private preview
            </>
          ) : (
            <>
              <Eye className="h-4 w-4" aria-hidden="true" />
              Private owner preview
            </>
          )}
        </button>
      </div>

      {showPreview && (
        <OwnerPropertyPreview
          property={property}
          onClose={() => setShowPreview(false)}
        />
      )}
      <div hidden={showPreview} className="min-w-0 space-y-6">
          {justCreated ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950 hh-results-in"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
          <div>
            <strong>Draft created!</strong> Continue by adding at least one
            room option, selecting amenities, uploading photos, and submitting
            for verification.
          </div>
        </div>
          ) : null}

      <div className="rounded-2xl border border-border bg-card p-6 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <PropertyStatusBadge
            status={property.status}
            archivedAt={property.archived_at}
            isVerified={property.is_verified}
          />
          <span className="text-xs font-mono text-muted-foreground">
            {property.slug}
          </span>
        </div>
        <h1 className="break-words text-2xl font-bold tracking-tight text-foreground">
          {property.title}
        </h1>
        <p className="text-sm text-muted-foreground">
          {property.locality}, {property.city_name} · {statusMeta.description}
        </p>
      </div>

      <div
        role="tablist"
        aria-label="Manage property sections"
        className="flex flex-wrap gap-2 rounded-2xl border border-border bg-card p-2 shadow-xs"
      >
        {tabs.map((tab, index) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              ref={(el) => {
                tabRefs.current[tab.key] = el;
              }}
              id={`owner-workspace-tab-${tab.key}`}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls={`owner-workspace-panel-${tab.key}`}
              tabIndex={active ? 0 : -1}
              onClick={() => setActiveTab(tab.key)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
              className={cn(
                "inline-flex min-h-11 items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer sm:min-h-0 sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "bg-primary text-primary-foreground shadow-2xs"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

        <div id="owner-workspace-panel-details" role="tabpanel" aria-labelledby="owner-workspace-tab-details" tabIndex={0} hidden={activeTab !== "details"}>
          <PropertyDetailsForm
            key={property.updated_at}
            mode="edit"
            cities={cities}
            colleges={colleges}
            property={property}
            canEditMaterialDetails={property.permissions.canEditMaterialDetails}
            canToggleAvailability={property.permissions.canToggleAvailability}
          />
</div>

        <div id="owner-workspace-panel-rooms" role="tabpanel" aria-labelledby="owner-workspace-tab-rooms" tabIndex={0} hidden={activeTab !== "rooms"}>
          <RoomOptionsManager
            propertyId={property.id}
            propertyStatus={property.status}
            hasPendingVerification={property.hasPendingVerification}
            isArchived={property.archived_at !== null}
            rooms={property.rooms}
            canAddRooms={property.permissions.canAddRooms}
          />
</div>

        <div id="owner-workspace-panel-amenities" role="tabpanel" aria-labelledby="owner-workspace-tab-amenities" tabIndex={0} hidden={activeTab !== "amenities"}>
          <AmenitiesSelector
            propertyId={property.id}
            amenitiesCatalog={amenitiesCatalog}
            selectedAmenities={property.selectedAmenities}
            canManageAmenities={property.permissions.canManageAmenities}
          />
</div>

        <div id="owner-workspace-panel-photos" role="tabpanel" aria-labelledby="owner-workspace-tab-photos" tabIndex={0} hidden={activeTab !== "photos"}>
          <PropertyImagesManager
            propertyId={property.id}
            ownerId={ownerId}
            propertyStatus={property.status}
            hasPendingVerification={property.hasPendingVerification}
            canUploadImages={property.permissions.canUploadImages}
            uploadMode={uploadMode}
            hostedUploadLimit={hostedUploadLimit}
            images={property.images}
          />
</div>

        <div id="owner-workspace-panel-submit" role="tabpanel" aria-labelledby="owner-workspace-tab-submit" tabIndex={0} hidden={activeTab !== "submit"}>
          <PropertyVerificationPanel
            property={property}
            uploadMode={uploadMode}
            hostedUploadLimit={hostedUploadLimit}
            ownerId={ownerId}
            initialHostDisplayName={initialHostDisplayName}
            onNavigate={(section) => {
              if (section === "brand") {
                router.push("/owner#owner-brand");
              } else {
                setActiveTab(section);
              }
            }}
          />
</div>
      </div>
    </div>
  );
}

function OwnerPropertyPreview({
  property,
  onClose,
}: {
  property: OwnerPropertyDetail;
  onClose: () => void;
}) {
  const cover = property.images.find((image) => image.is_cover) ?? property.images[0];
  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
      <div className="relative aspect-[16/7] overflow-hidden bg-muted">
        {cover?.signedUrl ? (
          <Image
            src={cover.signedUrl}
            alt={property.title}
            fill
            unoptimized
            className="object-cover"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
            No property photo available
          </div>
        )}
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 inline-flex min-h-10 items-center gap-2 rounded-xl bg-background/95 px-3 text-xs font-semibold text-foreground shadow-sm"
        >
          <X className="h-4 w-4" aria-hidden="true" />
          Close preview
        </button>
      </div>
      <div className="grid gap-5 p-5 lg:grid-cols-[minmax(0,1fr)_minmax(260px,0.55fr)]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">
            Private owner preview
          </p>
          <h2 className="mt-1 text-2xl font-bold text-foreground">
            {property.title}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {property.locality}, {property.city_name}
          </p>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            {property.description}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-background p-4">
          <h3 className="text-sm font-bold text-foreground">Room inventory</h3>
          <div className="mt-3 space-y-2">
            {property.rooms.map((room) => (
              <div
                key={room.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2"
              >
                <span className="truncate text-xs font-semibold text-foreground">
                  {room.label}
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {room.available_beds}/{room.total_beds} beds
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
