import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Building2,
  CheckCircle2,
  Clock,
  Edit3,
  FileEdit,
  ImageOff,
  MapPin,
  PlusCircle,
  XCircle,
} from "lucide-react";
import { EmptyStateCard } from "@/components/layout/EmptyStateCard";
import { PortalLoadingShell } from "@/components/layout/PortalLoadingShell";
import { PortalPageHeader } from "@/components/layout/PortalPageHeader";
import { HostBrandForm } from "@/components/owner/HostBrandForm";
import { OwnerPortalHeader } from "@/components/owner/OwnerPortalHeader";
import { PropertyStatusBadge } from "@/components/owner/PropertyStatusBadge";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import { getOwnerDashboardOverview } from "@/lib/owner/data";
import { getPropertyTypeLabel } from "@/lib/owner/validation";

async function OwnerDashboardContent() {
  const user = await requireRole(["owner"], "/owner");
  const overview = await getOwnerDashboardOverview(user.id);
  const { counts, properties } = overview;

  const statCards = [
    {
      label: "Total Properties",
      value: counts.total,
      icon: Building2,
      tone: "text-primary bg-secondary",
    },
    {
      label: "Drafts",
      value: counts.draft,
      icon: FileEdit,
      tone: "text-slate-700 bg-slate-100",
    },
    {
      label: "Pending Verification",
      value: counts.pending,
      icon: Clock,
      tone: "text-amber-800 bg-amber-50",
    },
    {
      label: "Approved",
      value: counts.approved,
      icon: CheckCircle2,
      tone: "text-emerald-800 bg-emerald-50",
    },
    {
      label: "Rejected",
      value: counts.rejected,
      icon: XCircle,
      tone: "text-red-800 bg-red-50",
    },
  ];

  const recentProperties = properties.slice(0, 6);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <OwnerPortalHeader user={user} activeTab="overview" />

      <main className="hh-portal-main">
        {/* Header & Quick Actions */}
        <PortalPageHeader
          eyebrow="Property Owner Workspace"
          title="Owner Dashboard"
          description={`Welcome back, ${user.fullName}. Create drafts, manage rooms and photos, and submit listings for admin review.`}
          actions={
            <>
              <Button asChild variant="outline">
                <Link href="/owner/properties">My Properties</Link>
              </Button>
              <Button asChild>
                <Link href="/owner/properties/new">
                  <PlusCircle className="h-4 w-4" aria-hidden="true" />
                  <span>Add Property</span>
                </Link>
              </Button>
            </>
          }
        />

        {/* Metrics */}
        <section
          aria-label="Property summary metrics"
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5"
        >
          {statCards.map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className="min-w-0 rounded-2xl border border-border bg-card p-4 shadow-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="min-w-0 text-xs font-semibold text-muted-foreground">
                    {stat.label}
                  </span>
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${stat.tone}`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>
                <p className="mt-3 text-2xl font-extrabold text-foreground">
                  {stat.value}
                </p>
              </div>
            );
          })}
        </section>

        {/* Host Brand Name */}
        <HostBrandForm initialHostDisplayName={user.hostDisplayName} />

        {/* Property Overview List */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-foreground">
              Property Overview
            </h2>
            {properties.length > 0 ? (
              <Link
                href="/owner/properties"
                className="text-xs font-semibold text-primary hover:underline"
              >
                Manage All Properties ({properties.length})
              </Link>
            ) : null}
          </div>

          {recentProperties.length === 0 ? (
            <EmptyStateCard
              icon={<Building2 className="h-6 w-6" aria-hidden="true" />}
              title="Start your first HostelHelp listing"
              description="Add your hostel, PG, private room, or shared stay as a draft, configure room options and amenities, upload photos, and submit for verification."
              primaryAction={{ label: "Add Property", href: "/owner/properties/new" }}
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {recentProperties.map((prop) => (
                <article
                  key={prop.id}
                  className="flex flex-col justify-between overflow-hidden rounded-2xl border border-border bg-card shadow-xs transition-shadow hover:shadow-sm"
                >
                  <div>
                    <div className="relative aspect-[16/10] w-full bg-muted">
                      {prop.coverSignedUrl ? (
                        <Image
                          src={prop.coverSignedUrl}
                          alt={prop.title}
                          fill
                          unoptimized
                          className="object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center gap-1.5 text-xs text-muted-foreground">
                          <ImageOff className="h-4 w-4" />
                          <span>No photo uploaded</span>
                        </div>
                      )}
                      <div className="absolute left-3 top-3">
                        <PropertyStatusBadge
                          status={prop.status}
                          archivedAt={prop.archived_at}
                          isVerified={prop.is_verified}
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5 p-4">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-primary">
                        {getPropertyTypeLabel(prop.property_type)}
                      </span>
                      <h3 className="truncate text-base font-bold text-foreground">
                        {prop.title}
                      </h3>
                      <p className="flex items-center gap-1 text-xs text-muted-foreground">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" />
                        <span className="truncate">
                          {prop.locality}, {prop.city_name}
                        </span>
                      </p>
                      <p className="text-xs text-muted-foreground pt-1">
                        {prop.roomCount} room(s) · {prop.imageCount} photo(s) ·
                        Updated{" "}
                        {new Date(prop.updated_at).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                        })}
                      </p>
                    </div>
                  </div>

                  <div className="border-t border-border p-4 pt-3">
                    <Button
                      asChild
                      variant="outline"
                      size="sm"
                      className="w-full"
                    >
                      <Link href={`/owner/properties/${prop.id}`}>
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Manage Listing</span>
                      </Link>
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default function OwnerDashboardPage() {
  return (
    <Suspense fallback={<PortalLoadingShell variant="overview" />}>
      <OwnerDashboardContent />
    </Suspense>
  );
}
