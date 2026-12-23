import {publicLocation} from "@/lib/maps/data";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DiscoveryFooter } from "@/components/discovery/DiscoveryFooter";
import { DiscoveryNavbar } from "@/components/discovery/DiscoveryNavbar";
import { FavouriteButtonSlot } from "@/components/favourites/FavouriteButtonSlot";
import { PropertyInquirySection } from "@/components/inquiries/PropertyInquirySection";
import { NavbarAuth } from "@/components/layout/NavbarAuth";
import { PropertyDetailExperience } from "@/components/properties/PropertyDetailExperience";
import { PropertyViewTracker } from "@/components/properties/PropertyViewTracker";
import { LocationIntelligenceCard } from "@/components/properties/LocationIntelligenceCard";
import { isLocationIntelProviderEnabled } from "@/lib/maps/location-intel";
import { PropertyReportSection } from "@/components/reports/PropertyReportSection";
import { RoomAlertControls } from "@/components/properties/RoomAlertControls";
import { ListingRating, PropertyReviews } from "@/components/reviews/PropertyReviews";
import { getListingRatings } from "@/lib/reviews/data";
import { readReviewPage } from "@/lib/reviews/validation";
import { ScheduleVisitCard } from "@/components/properties/ScheduleVisitCard";
import { CompareButton, DeviceTools } from "@/components/discovery/DiscoveryTools";
import { PropertyListingCard } from "@/components/discovery/PropertyListingCard";
import { getMyRoomAlerts } from "@/lib/alerts/data";
import { getMyPropertyVisits } from "@/lib/visits/data";
import { recommendations, type PublicListingDetail, getPublicPropertyDetail } from "@/lib/discovery/data";
import { getSafePropertySearchReturn } from "@/lib/discovery/property-detail-helpers";
import { getCurrentUser } from "@/lib/auth/session";
import { getActiveInquiryForPropertyAndSeeker } from "@/lib/inquiries/data";

export const metadata: Metadata = {
  title: "Property Details | HostelHelp",
  description:
    "View room options, monthly rent, security deposit, amenities and college proximity for student accommodation on HostelHelp.",
};

interface PropertyDetailPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ from?: string | string[]; reviewPage?: string | string[] }>;
}

function PropertyDetailSkeleton() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="h-6 w-48 animate-pulse rounded bg-muted" />
      <div className="mt-6 h-28 animate-pulse rounded-2xl border border-border bg-card" />
      <div className="mt-6 grid gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <div className="aspect-[16/9] animate-pulse rounded-2xl border border-border bg-card" />
          <div className="h-56 animate-pulse rounded-2xl border border-border bg-card" />
        </div>
        <div className="h-96 animate-pulse rounded-2xl border border-border bg-card lg:col-span-4" />
      </div>
    </div>
  );
}

async function PropertyDetailContent({
  params,
  searchParams,
}: PropertyDetailPageProps) {
  const [{ id }, rawSearchParams] = await Promise.all([params, searchParams]);
  const property = await getPublicPropertyDetail(id);

  if (!property) notFound();

  const user = await getCurrentUser();
  const [activeInquiry, roomAlertsResult, visitsResult] = await Promise.all([
    user?.role === "seeker"
      ? getActiveInquiryForPropertyAndSeeker(property.id)
      : Promise.resolve(null),
    user?.role === "seeker"
      ? getMyRoomAlerts()
      : Promise.resolve({ status: "ready" as const, items: [] }),
    user?.role === "seeker"
      ? getMyPropertyVisits(1)
      : Promise.resolve({ status: "ready" as const, items: [] }),
  ]);
  const initialAlertsByRoomId: Record<string, { watchPriceDrop: boolean; watchAvailability: boolean }> = {};
  for (const alert of roomAlertsResult.items) {
    if (alert.propertyId === property.id) {
      initialAlertsByRoomId[alert.roomOptionId] = {
        watchPriceDrop: alert.watchPriceDrop,
        watchAvailability: alert.watchAvailability,
      };
    }
  }

  const inquiryAction =
    !user
      ? {
          label: "Sign in to inquire",
          href: `/login?next=${encodeURIComponent(`/properties/${property.id}`)}`,
        }
      : user.role === "seeker" && activeInquiry
        ? {
            label: "Open conversation",
            href: `/dashboard/inquiries/${activeInquiry.conversationId}`,
          }
        : user.role === "seeker"
          ? { label: "Inquire now", href: "#inquiry-panel" }
          : user.role === "owner"
            ? { label: "Open owner inquiries", href: "/owner/inquiries" }
            : { label: "Open admin console", href: "/admin" };

  const safeSearchReturn =
    getSafePropertySearchReturn(rawSearchParams.from) ??
    (property.citySlug ? `/search?city=${encodeURIComponent(property.citySlug)}` : "/search");
  const resolvedLocation = await publicLocation(
    property.id,
    new URL(safeSearchReturn, "http://localhost").searchParams.get("college")
  );

  return (
    <>
    <PropertyViewTracker propertyId={property.id} />
    <PropertyDetailExperience
      location={resolvedLocation}
      property={property}
      searchReturnPath={safeSearchReturn}
      inquiryAction={inquiryAction}
      tools={<><CompareButton id={property.id} title={property.title} /><DeviceTools propertyId={property.id} /></>}
      favouriteSlot={
        <Suspense fallback={null}>
          <FavouriteButtonSlot
            propertyId={property.id}
            loginRedirectPath={`/properties/${property.id}`}
            variant="full"
          />
        </Suspense>
      }
      visitSlot={
        <ScheduleVisitCard
          propertyId={property.id}
          viewerRole={!user ? "guest" : user.role}
          visitsAvailable={visitsResult.status === "ready"}
        />
      }
      alertSlot={
        <RoomAlertControls
          propertyId={property.id}
          viewerRole={!user ? "guest" : user.role}
          alertsAvailable={roomAlertsResult.status === "ready"}
          initialAlertsByRoomId={initialAlertsByRoomId}
        />
      }
      inquirySlot={
        <Suspense
          fallback={
            <div className="h-44 animate-pulse rounded-xl border border-border bg-muted/40" />
          }
        >
          <PropertyInquirySection
            propertyId={property.id}
            citySlug={property.citySlug}
            cityName={property.cityName}
            roomOptions={property.roomOptions}
          />
        </Suspense>
      }
      reportSlot={
        <Suspense fallback={null}>
          <PropertyReportSection propertyId={property.id} />
        </Suspense>
      }
    />
    <div className="mx-auto max-w-7xl px-4 pb-6 sm:px-6 lg:px-8">
      <LocationIntelligenceCard
        hasPublicPin={Boolean(resolvedLocation?.links)}
        providerEnabled={isLocationIntelProviderEnabled()}
      />
    </div>
    <Suspense fallback={null}>
      <PropertyReviews propertyId={property.id} page={readReviewPage(rawSearchParams.reviewPage)} returnPath={safeSearchReturn} canReport={Boolean(user?.isActive)} />
    </Suspense>
    <Suspense fallback={null}><Similar property={property} /></Suspense>
    </>
  );
}

async function Similar({property}:{property:PublicListingDetail}) {
  const stays = await recommendations(property).catch(()=>[]);
  if (!stays.length) return null;
  const ratings = await getListingRatings(stays.map(({ id }) => id));
  const gridCols =
    stays.length === 1
      ? "grid gap-4 max-w-md"
      : stays.length === 2
        ? "grid gap-4 sm:grid-cols-2 max-w-3xl"
        : stays.length === 3
          ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          : "grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4";
  return <section aria-label="Similar stays" className="mx-auto max-w-7xl px-4 pb-28 sm:px-6 lg:px-8 lg:pb-8">
    <h2 className="mb-4 text-xl font-bold">Similar stays in {property.cityName}</h2>
    <div className={gridCols}>
      {stays.map(listing=><PropertyListingCard key={listing.id} listing={listing} variant="search" ratingSlot={<ListingRating summary={ratings ? ratings.get(listing.id) ?? null : undefined} />} />)}
    </div>
  </section>;
}

export default function PropertyDetailPage(props: PropertyDetailPageProps) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <DiscoveryNavbar
        activeRoute="detail"
        desktopAuthSlot={
          <Suspense
            fallback={<div className="h-9 w-36 animate-pulse rounded-xl bg-muted" />}
          >
            <NavbarAuth layout="desktop" />
          </Suspense>
        }
        mobileAuthSlot={
          <Suspense
            fallback={<div className="h-9 w-full animate-pulse rounded-xl bg-muted" />}
          >
            <NavbarAuth layout="mobile" />
          </Suspense>
        }
      />
      <main className="flex-1">
        <Suspense fallback={<PropertyDetailSkeleton />}>
          <PropertyDetailContent {...props} />
        </Suspense>
      </main>
      <DiscoveryFooter />
    </div>
  );
}
