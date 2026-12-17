import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DiscoveryFooter } from "@/components/discovery/DiscoveryFooter";
import { DiscoveryNavbar } from "@/components/discovery/DiscoveryNavbar";
import { FavouriteButtonSlot } from "@/components/favourites/FavouriteButtonSlot";
import { PropertyInquirySection } from "@/components/inquiries/PropertyInquirySection";
import { NavbarAuth } from "@/components/layout/NavbarAuth";
import { PropertyDetailExperience } from "@/components/properties/PropertyDetailExperience";
import { PropertyReportSection } from "@/components/reports/PropertyReportSection";
import { getPublicPropertyDetail } from "@/lib/discovery/data";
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
  searchParams: Promise<{ from?: string | string[] }>;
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
  const activeInquiry =
    user?.role === "seeker"
      ? await getActiveInquiryForPropertyAndSeeker(property.id)
      : null;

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

  return (
    <PropertyDetailExperience
      property={property}
      searchReturnPath={safeSearchReturn}
      inquiryAction={inquiryAction}
      favouriteSlot={
        <Suspense fallback={null}>
          <FavouriteButtonSlot
            propertyId={property.id}
            loginRedirectPath={`/properties/${property.id}`}
            variant="full"
          />
        </Suspense>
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
  );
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
