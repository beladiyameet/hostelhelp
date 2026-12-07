"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BedDouble,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  Send,
  Sparkles,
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
  cities: CatalogCity[];
  colleges: CatalogCollege[];
  amenitiesCatalog: CatalogAmenity[];
  ownerId: string;
  initialHostDisplayName: string | null;
  justCreated?: boolean;
}

type WorkspaceTab = "details" | "rooms" | "amenities" | "photos" | "submit";

/**
 * Tabbed management console for a single owned property.
 */
export function OwnerPropertyWorkspace({
  property,
  cities,
  colleges,
  amenitiesCatalog,
  ownerId,
  initialHostDisplayName,
  justCreated,
}: OwnerPropertyWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(
    justCreated ? "rooms" : "details"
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/owner/properties"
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

      {justCreated ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950"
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
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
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
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer sm:text-sm",
                active
                  ? "bg-primary text-primary-foreground shadow-2xs"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div>
        {activeTab === "details" ? (
          <PropertyDetailsForm
            mode="edit"
            cities={cities}
            colleges={colleges}
            property={property}
            canEditMaterialDetails={property.permissions.canEditMaterialDetails}
            canToggleAvailability={property.permissions.canToggleAvailability}
          />
        ) : null}

        {activeTab === "rooms" ? (
          <RoomOptionsManager
            propertyId={property.id}
            propertyStatus={property.status}
            hasPendingVerification={property.hasPendingVerification}
            isArchived={property.archived_at !== null}
            rooms={property.rooms}
            canAddRooms={property.permissions.canAddRooms}
          />
        ) : null}

        {activeTab === "amenities" ? (
          <AmenitiesSelector
            propertyId={property.id}
            amenitiesCatalog={amenitiesCatalog}
            selectedAmenities={property.selectedAmenities}
            canManageAmenities={property.permissions.canManageAmenities}
          />
        ) : null}

        {activeTab === "photos" ? (
          <PropertyImagesManager
            propertyId={property.id}
            ownerId={ownerId}
            propertyStatus={property.status}
            hasPendingVerification={property.hasPendingVerification}
            canUploadImages={property.permissions.canUploadImages}
            images={property.images}
          />
        ) : null}

        {activeTab === "submit" ? (
          <PropertyVerificationPanel
            property={property}
            ownerId={ownerId}
            initialHostDisplayName={initialHostDisplayName}
          />
        ) : null}
      </div>
    </div>
  );
}
