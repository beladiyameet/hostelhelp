import { Suspense } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  BedDouble,
  Building2,
  Clock,
  ImageOff,
  MessageSquare,
  PlusCircle,
  ShieldCheck,
  Sparkles,
  TicketCheck,
} from "lucide-react";
import { FormattedTimestamp } from "@/components/inquiries/FormattedTimestamp";
import { InquiryStatusBadge } from "@/components/inquiries/InquiryStatusBadge";
import { EmptyStateCard } from "@/components/layout/EmptyStateCard";
import { PortalLoadingShell } from "@/components/layout/PortalLoadingShell";
import { PropertyImageWithFallback } from "@/components/discovery/PropertyImageWithFallback";
import { HostBrandForm } from "@/components/owner/HostBrandForm";
import { OwnerPortalHeader } from "@/components/owner/OwnerPortalHeader";
import { PropertyStatusBadge } from "@/components/owner/PropertyStatusBadge";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import {
  getOwnerInquiryListResult,
  getUnreadInboxCounts,
} from "@/lib/inquiries/data";
import { getOwnerDashboardOverview } from "@/lib/owner/data";
import { getPropertyTypeLabel } from "@/lib/owner/validation";

async function OwnerDashboardContent() {
  const user = await requireRole(["owner"], "/owner");
  const [overview, unreadCounts, recentInquiries] = await Promise.all([
    getOwnerDashboardOverview(user.id),
    getUnreadInboxCounts(),
    getOwnerInquiryListResult({ limit: 5 }),
  ]);
  const { counts, properties } = overview;
  const operationalBeds = properties.reduce(
    (total, property) => total + property.operationalAvailableBeds,
    0
  );
  const publicBeds = properties.reduce(
    (total, property) => total + property.publicAvailableBeds,
    0
  );
  const drafts = counts?.draft ?? 0;
  const rejected = counts?.rejected ?? 0;
  const pending = counts?.pending ?? 0;
  const lowAvailability = properties.filter(
    (property) =>
      property.inventoryKnown && property.publicAvailableBeds > 0 &&
      property.publicAvailableBeds <= 2
  ).length;

  const statCards = [
    {
      label: "Properties",
      value: counts ? counts.total : null,
      detail: counts ? `${counts.approved} approved${overview.portfolioComplete ? "" : " in loaded listings"}` : "Unavailable",
      href: "/owner/properties",
      icon: Building2,
      tint: "bg-[#eaf0f7] text-[#345570]",
    },
    {
      label: "Available beds",
      value: overview.inventoryComplete ? publicBeds : null,
      detail: overview.inventoryComplete ? `${operationalBeds} in active inventory` : "Inventory unavailable",
      href: "/owner/properties?availability=available",
      icon: BedDouble,
      tint: "bg-[#e6f1ed] text-[#286050]",
    },
    {
      label: "Unread messages",
      value: unreadCounts.hasError ? null : unreadCounts.totalUnread,
      detail: unreadCounts.hasError
        ? "Unavailable"
        : `${unreadCounts.conversationsWithUnread} conversations`,
      href: "/owner/inquiries?unread=1",
      icon: MessageSquare,
      tint: "bg-[#eeedf8] text-[#51447c]",
    },
    {
      label: "Pending review",
      value: counts ? counts.pending : null,
      detail: counts ? overview.portfolioComplete ? "Awaiting admin review" : "In loaded listings" : "Unavailable",
      href: "/owner/properties?status=pending",
      icon: Clock,
      tint: "bg-[#fbf1de] text-[#80560d]",
    },
  ];

  const attentionTasks = [
    !user.hostDisplayName
      ? {
          title: "Complete your host brand",
          detail: "Required before a property can be submitted for verification.",
          href: "#owner-brand",
          label: "Set brand",
        }
      : null,
    drafts > 0
      ? {
          title: `${drafts} draft ${drafts === 1 ? "listing" : "listings"} ready to continue`,
          detail: "Finish rooms, amenities, photos and verification readiness.",
          href: "/owner/properties?status=draft",
          label: "Continue",
        }
      : null,
    rejected > 0
      ? {
          title: `${rejected} ${rejected === 1 ? "listing needs" : "listings need"} correction`,
          detail: "Review admin feedback, correct the listing and resubmit.",
          href: "/owner/properties?status=rejected",
          label: "Review",
        }
      : null,
    lowAvailability > 0
      ? {
          title: `${lowAvailability} ${lowAvailability === 1 ? "listing has" : "listings have"} low public availability`,
          detail: "Only 1–2 eligible beds remain publicly available.",
          href: "/owner/properties?availability=low",
          label: "Check beds",
        }
      : null,
  ].filter((task): task is NonNullable<typeof task> => Boolean(task));

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <OwnerPortalHeader user={user} activeTab="overview" />
      <main className="hh-portal-main">
        <section className="min-w-0 rounded-3xl border border-primary/15 bg-gradient-to-br from-[#ebf1f7] via-[#f7f9fc] to-[#eeedf7] p-4 shadow-sm sm:p-6">
          <div className="flex min-w-0 flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0 [overflow-wrap:anywhere]">
              <p className="text-xs font-semibold uppercase tracking-wide text-primary">Property owner workspace</p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">Welcome back, {user.fullName}</h1>
              {user.hostDisplayName && <p className="mt-1 text-sm font-semibold text-primary">{user.hostDisplayName}</p>}
              <p className="mt-2 text-sm text-foreground/75">Manage listings, beds, inquiries and verification.</p>
            </div>
            <div className="grid min-w-0 gap-2 sm:flex sm:flex-wrap lg:shrink-0">
              <Button asChild variant="outline"><Link href="/owner/properties">Manage properties</Link></Button>
              <Button asChild><Link href="/owner/properties/new"><PlusCircle className="size-4" aria-hidden="true" />Add property</Link></Button>
            </div>
          </div>
        </section>

        {overview.hasError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Some owner data could not be loaded. Counts and availability shown
              below are limited to successfully loaded records.
            </span>
          </div>
        ) : null}

        <section
          aria-label="Owner dashboard statistics"
          className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
        >
          {statCards.map((stat) => {
            const Icon = stat.icon;
            return (
              <Link
                key={stat.label}
                href={stat.href}
                className="group grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-x-2 gap-y-1.5 rounded-2xl border border-border bg-card p-3 shadow-xs transition-[border-color,box-shadow] hover:border-primary/40 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-x-2.5 sm:p-4"
              >
                <span className={"flex size-9 items-center justify-center rounded-xl " + stat.tint}>
                  <Icon className="size-[18px]" aria-hidden="true" />
                </span>
                <span className="min-w-0 text-sm font-semibold leading-tight">{stat.label}</span>
                <span className="text-[28px] leading-none font-bold tabular-nums sm:col-span-3 sm:row-start-2 sm:mt-1">
                  {stat.value ?? <span aria-label="Unavailable">—</span>}
                </span>
                <ArrowRight className="size-4 text-muted-foreground group-hover:text-primary sm:col-start-3 sm:row-start-1" aria-hidden="true" />
                <span className="col-start-2 col-end-5 text-xs text-muted-foreground sm:col-span-3">{stat.detail}</span>
              </Link>
            );
          })}
        </section>

        {attentionTasks.length > 0 ? (
          <section className="rounded-2xl border border-border bg-card p-5 shadow-xs">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" aria-hidden="true" />
              <h2 className="text-lg font-bold text-foreground">
                Needs your attention
              </h2>
            </div>
            <div className="mt-4 grid gap-3 lg:grid-cols-2">
              {attentionTasks.map((task) => (
                <Link
                  key={task.title}
                  href={task.href}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background p-3.5 hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground">
                      {task.title}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {task.detail}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs font-bold text-primary">
                    {task.label}
                  </span>
                </Link>
              ))}
            </div>
          </section>
        ) : null}

        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-foreground">
              Property overview
            </h2>
            {properties.length > 0 ? (
              <Link
                href="/owner/properties"
                className="text-xs font-semibold text-primary hover:underline"
              >
                Manage all
              </Link>
            ) : null}
          </div>

          {counts === null ? (
            <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-900">
              Your property portfolio could not be loaded. Refresh to try again.
            </div>
          ) : properties.length === 0 ? (
            <EmptyStateCard
              icon={<Building2 className="h-6 w-6" aria-hidden="true" />}
              title="Start your first HostelHelp listing"
              description="Create a draft, add room inventory and photos, then submit for verification."
              primaryAction={{ label: "Add Property", href: "/owner/properties/new" }}
            />
          ) : (
            <div className={properties.length > 1 ? "grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2" : "grid min-w-0 grid-cols-1 gap-3"}>
              {properties.slice(0, 6).map((property) => (
                <article key={property.id} className="min-w-0 rounded-2xl border border-border bg-card p-4 shadow-xs">
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="pointer-events-none relative isolate block size-14 shrink-0 overflow-hidden rounded-xl bg-secondary">
                      <PropertyImageWithFallback
                        src={property.coverSignedUrl}
                        alt=""
                        sizes="56px"
                        className="object-cover"
                        fallback={<span className="grid size-full place-items-center"><ImageOff className="size-4 text-muted-foreground" aria-hidden="true" /></span>}
                      />
                    </div>
                    <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                      <p className="text-xs font-semibold text-primary">{getPropertyTypeLabel(property.property_type)}</p>
                      <h3 className="text-base font-bold">{property.title}</h3>
                      <p className="text-xs text-muted-foreground">{property.locality}, {property.city_name}</p>
                    </div>
                  </div>
                  <div className="mt-3 flex min-w-0 flex-wrap items-center gap-2">
                    <PropertyStatusBadge status={property.status} archivedAt={property.archived_at} isVerified={property.is_verified} />
                    <span className="text-xs text-muted-foreground">
                      {!property.inventoryKnown ? "Availability unavailable" : property.publicAvailableBeds > 0 ? "Publicly available" : "No publicly available beds"}
                    </span>
                  </div>
                  <dl className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-muted/50 px-3 py-2.5 text-xs [&_dd]:mt-0.5 [&_dd]:text-sm [&_dd]:tabular-nums">
                    <div className="min-w-0"><dt className="text-muted-foreground">Beds</dt><dd className="font-bold">{property.inventoryKnown ? property.operationalAvailableBeds : "—"}</dd></div>
                    <div className="min-w-0"><dt className="text-muted-foreground">Inquiries</dt><dd className="font-bold">{property.inquiryCount ?? "—"}</dd></div>
                    <div className="min-w-0"><dt className="text-muted-foreground">Setup</dt><dd className="font-bold">{property.completionPercent === null ? "—" : property.completionPercent + "%"}</dd></div>
                  </dl>
                  {property.completionMissing.length > 0 && (
                    <p className="mt-2 text-xs text-muted-foreground">Missing: {property.completionMissing.join(", ")}</p>
                  )}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-muted-foreground">Updated <FormattedTimestamp value={property.updated_at} mode="date" /></p>
                    <Link href={"/owner/properties/" + property.id} className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-primary hover:underline">
                      {property.archived_at ? "View listing" : property.status === "draft" ? "Continue draft" : property.status === "rejected" ? "Edit & resubmit" : "Manage listing"}
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="grid min-w-0 grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.65fr)]">
          <div className="min-w-0 rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-foreground">
                Recent inquiries
              </h2>
              <Link
                href="/owner/inquiries"
                className="text-xs font-semibold text-primary hover:underline"
              >
                Open inbox
              </Link>
            </div>
            {recentInquiries.hasError ? (
              <p role="alert" className="mt-4 text-sm text-red-700">
                Inquiries could not be loaded. Refresh to try again.
              </p>
            ) : recentInquiries.items.length === 0 ? (
              <p className="mt-4 text-sm text-muted-foreground">
                No inquiries received yet.
              </p>
            ) : (
              <div className="mt-4 space-y-2">
                {recentInquiries.items.map((inquiry) => (
                  <Link
                    key={inquiry.id}
                    href={inquiry.conversationId ? "/owner/inquiries/" + inquiry.conversationId : "/owner/inquiries"}
                    className="flex min-w-0 flex-col gap-2 rounded-xl border border-border p-3 transition-colors hover:border-primary/40 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                      <p className="mb-0.5 text-xs font-medium text-foreground/75">{inquiry.counterparty?.displayName ?? "Stay seeker"}</p>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="min-w-0 text-sm font-semibold text-foreground">
                          {inquiry.property?.title ?? "Accommodation listing"}
                        </p>
                        <InquiryStatusBadge status={inquiry.status} />
                        {inquiry.unreadCount > 0 ? (
                          <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-primary-foreground">
                            {inquiry.unreadCount} unread
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                        Initial inquiry: {inquiry.initialMessage}
                      </p>
                    </div>
                    <span className="flex min-w-0 flex-wrap gap-x-3 gap-y-1 text-xs sm:max-w-32 sm:flex-col sm:text-right">
                      <FormattedTimestamp value={inquiry.lastMessageAt} className="text-muted-foreground" />
                      <span className="font-semibold text-primary">
                        {!inquiry.conversationId ? "Open inbox" : inquiry.status === "closed" || inquiry.status === "withdrawn" ? "View history" : inquiry.status === "open" ? "Reply" : "View conversation"}
                      </span>
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="min-w-0 space-y-4">
            <div id="owner-brand" className="scroll-mt-24">
              <HostBrandForm
                ownerName={user.fullName}
                initialHostDisplayName={user.hostDisplayName}
              />
            </div>
            <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
              <div className="flex items-center gap-2">
                <TicketCheck className="h-5 w-5 text-primary" aria-hidden="true" />
                <h2 className="text-sm font-bold text-foreground">
                  Owner support
                </h2>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                Get help with listing setup, verification decisions or account
                access.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button asChild variant="outline" size="sm">
                  <Link href="/owner/support">View tickets</Link>
                </Button>
                <Button asChild variant="ghost" size="sm">
                  <Link href="/contact">Contact support</Link>
                </Button>
              </div>
            </div>
          </div>
        </section>

        {pending > 0 ? (
          <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              {pending} property {pending === 1 ? "is" : "are"} pending admin
              verification. Material edits remain frozen until review completes.
            </span>
          </div>
        ) : null}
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
