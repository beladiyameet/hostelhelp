import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";

export const metadata: Metadata = {
  title: "My Workspace",
};
import {
  ArrowRight,
  Bell,
  Compass,
  Heart,
  MessageSquare,
  UserRound,
} from "lucide-react";
import { SeekerPortalHeader } from "@/components/dashboard/SeekerPortalHeader";
import { DashboardQuickSearch } from "@/components/dashboard/DashboardQuickSearch";
import { SeekerDashboardPanels } from "@/components/dashboard/SeekerDashboardPanels";
import { PropertyImageWithFallback } from "@/components/discovery/PropertyImageWithFallback";
import { PortalLoadingShell } from "@/components/layout/PortalLoadingShell";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { requireRole } from "@/lib/auth/session";
import { getPublicCatalogsWithFallbackResult } from "@/lib/discovery/catalogs";
import { getSeekerSavedThumbnailData } from "@/lib/favourites/data";
import {
  getSeekerInquiries,
  getUnreadInboxCounts,
} from "@/lib/inquiries/data";
import { getUnreadNotificationCountResult } from "@/lib/notifications/data";
import {
  getSeekerEditableProfile,
  getSeekerSavedCountResult,
} from "@/lib/seeker/data";
import { buildPersonalizedSeekerSearchUrl } from "@/lib/seeker/dashboard";
import { calculateProfileCompletion } from "@/lib/seeker/profile-completion";

async function SeekerDashboardContent() {
  const user = await requireRole(["seeker"], "/dashboard");
  const [savedResult, savedThumbnails, unreadCounts, notificationResult, profile, inquiries, catalogResult] =
    await Promise.all([
      getSeekerSavedCountResult(user.id),
      getSeekerSavedThumbnailData(user.id, 3),
      getUnreadInboxCounts(),
      getUnreadNotificationCountResult(),
      getSeekerEditableProfile(user.id),
      getSeekerInquiries({ limit: 3 }),
      getPublicCatalogsWithFallbackResult(),
    ]);

  const searchHref = buildPersonalizedSeekerSearchUrl({
    cityId: profile?.cityId ?? null,
    collegeId: profile?.collegeId ?? null,
    cities: catalogResult.catalogs.cities,
    colleges: catalogResult.catalogs.colleges,
  });
  const preferredCity = profile?.cityId
    ? catalogResult.catalogs.cities.find(
        (city) => city.id.toLowerCase() === profile.cityId?.toLowerCase()
      )
    : null;
  const preferredCollege =
    profile?.collegeId && preferredCity
      ? catalogResult.catalogs.colleges.find(
          (college) =>
            college.id.toLowerCase() === profile.collegeId?.toLowerCase() &&
            college.cityId.toLowerCase() === preferredCity.id.toLowerCase()
        )
      : null;
  const displayName = profile?.displayName || user.displayName || user.fullName;
  const statusLabel =
    (profile?.userType ?? user.userType) === "working_professional"
      ? "Working Professional"
      : "Student";
  const profileCompletion = profile
    ? calculateProfileCompletion(profile)
    : null;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SeekerPortalHeader user={user} activeTab="overview" />
      <main className="hh-portal-main">
        <nav aria-label="Breadcrumb" className="text-xs text-muted-foreground">
          <Link href="/dashboard" className="font-semibold text-primary">Seeker dashboard</Link>
          <span aria-hidden="true"> / </span>
          <span>Overview</span>
        </nav>

        <section className="relative overflow-hidden rounded-3xl border border-primary/15 bg-gradient-to-br from-[#eef3f8] via-[#f6f8fb] to-[#eeedf7] p-4 shadow-sm sm:p-6">
          <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-20 size-72 rounded-full border-[42px] border-primary/5" />
          <div aria-hidden="true" className="pointer-events-none absolute bottom-[-70px] right-24 size-48 rotate-12 rounded-[48px] bg-white/40" />
          <div aria-hidden="true" className="pointer-events-none absolute right-52 top-8 size-3 rounded-full bg-primary/15" />
          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-primary">Stay Seeker Dashboard</p>
              <h1 className="mt-2 break-words text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Welcome back, {displayName}!
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                Review saved stays and check for replies from owners.
              </p>
              {(preferredCity || preferredCollege) && (
                <p className="mt-2 flex min-w-0 flex-wrap items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <UserRound className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span>{statusLabel}</span>
                  {preferredCity ? <span className="min-w-0 break-words">· {preferredCity.name}</span> : null}
                  {preferredCollege ? <span className="min-w-0 break-words">· {preferredCollege.shortName ?? preferredCollege.name}</span> : null}
                </p>
              )}
            </div>
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
              <Button asChild className="w-full sm:w-auto">
                <Link href={searchHref}>
                  <Compass className="h-4 w-4" aria-hidden="true" />
                  Explore stays
                </Link>
              </Button>
              <Button asChild variant="outline" className="w-full bg-card sm:w-auto">
                <Link href="/dashboard/inquiries">
                  <MessageSquare className="h-4 w-4" aria-hidden="true" />
                  My inquiries
                </Link>
              </Button>
            </div>
          </div>
          <div className="relative mt-4 max-w-xl">
            <DashboardQuickSearch />
          </div>
        </section>

        <section aria-label="Seeker dashboard summary" className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {[
            {
              href: "/dashboard/favourites",
              label: "Saved stays",
              action: "View shortlist",
              count: savedResult.hasError ? null : savedResult.count,
              Icon: Heart,
              tone: "bg-blue-50 text-primary",
              thumbnails: savedThumbnails.thumbnails,
            },
            {
              href: "/dashboard/inquiries",
              label: "Unread messages",
              action: "Open inbox",
              count: unreadCounts.hasError ? null : unreadCounts.totalUnread,
              Icon: MessageSquare,
              tone: "bg-violet-50 text-violet-700",
              thumbnails: [],
            },
            {
              href: "/dashboard/notifications",
              label: "Notifications",
              action: "View updates",
              count: notificationResult.hasError ? null : notificationResult.count,
              Icon: Bell,
              tone: "bg-amber-50 text-amber-700",
              thumbnails: [],
            },
          ].map(({ href, label, action, count, Icon, tone, thumbnails }) => (
            <Link
              key={href}
              href={href}
              aria-label={label + ": " + (count ?? "Count unavailable")}
              className="group flex min-h-14 min-w-0 items-center gap-2.5 rounded-2xl border border-border bg-card px-3 py-2 shadow-xs transition-colors hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:grid md:grid-rows-[auto_1fr_auto] md:gap-2 md:px-4 md:py-3"
            >
              <span className="flex min-w-0 flex-1 items-center gap-2.5">
                <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", tone)}>
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 break-words text-sm font-semibold">{label}</span>
              </span>
              <span className="flex items-center gap-2 md:flex-wrap md:justify-between">
                <span className={cn("font-bold tabular-nums", count === null ? "text-xs" : "text-sm md:text-2xl")}>
                  {count ?? "Unavailable"}
                </span>
                {thumbnails.length > 0 && (
                  <span aria-hidden="true" className="hidden items-center gap-1 md:flex">
                    {thumbnails.slice(0, 3).map((thumbnail) => (
                      <span
                        key={thumbnail.propertyId}
                        data-saved-thumbnail
                        className="pointer-events-none relative isolate block size-10 shrink-0 overflow-hidden rounded-lg bg-secondary"
                      >
                        <PropertyImageWithFallback
                          src={thumbnail.coverImageUrl}
                          alt=""
                          sizes="40px"
                          className="object-cover"
                          fallback={<span className="grid size-full place-items-center"><Heart className="size-4 text-primary" /></span>}
                        />
                      </span>
                    ))}
                  </span>
                )}
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
                <span className="hidden md:inline">{action}</span>
                <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
              </span>
            </Link>
          ))}
        </section>

        <SeekerDashboardPanels
          profile={profile}
          profileCompletion={profileCompletion}
          cities={catalogResult.catalogs.cities}
          colleges={catalogResult.catalogs.colleges}
          catalogHasError={catalogResult.hasError}
          inquiries={inquiries}
        />
      </main>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<PortalLoadingShell variant="overview" />}>
      <SeekerDashboardContent />
    </Suspense>
  );
}
