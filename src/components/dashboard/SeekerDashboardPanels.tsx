"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Building2, LifeBuoy } from "lucide-react";
import { PropertyImageWithFallback } from "@/components/discovery/PropertyImageWithFallback";
import { SeekerProfileForm } from "@/components/dashboard/SeekerProfileForm";
import { SeekerProfileSummary } from "@/components/dashboard/SeekerProfileSummary";
import { FormattedTimestamp } from "@/components/inquiries/FormattedTimestamp";
import { InquiryStatusBadge } from "@/components/inquiries/InquiryStatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type {
  CachedCityItem,
  CachedCollegeItem,
} from "@/lib/discovery/catalogs";
import type { InquiryListItem } from "@/lib/inquiries/data";
import type { SeekerEditableProfileData } from "@/lib/seeker/data";
import {
  getContextualConversationAction,
  summarizeInquiryActivity,
} from "@/lib/seeker/dashboard";
import type { ProfileCompletionResult } from "@/lib/seeker/profile-completion";

export function SeekerDashboardPanels({
  profile,
  profileCompletion,
  cities,
  colleges,
  catalogHasError,
  inquiries,
}: {
  profile: SeekerEditableProfileData | null;
  profileCompletion: ProfileCompletionResult | null;
  cities: CachedCityItem[];
  colleges: CachedCollegeItem[];
  catalogHasError: boolean;
  inquiries: InquiryListItem[];
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const editorHeadingRef = useRef<HTMLHeadingElement>(null);
  const inquiryActivity = summarizeInquiryActivity(inquiries);
  const preferredCity = profile?.cityId
    ? cities.find(
        (city) => city.id.toLowerCase() === profile.cityId?.toLowerCase()
      )
    : null;
  const preferredCollege =
    profile?.collegeId && preferredCity
      ? colleges.find(
          (college) =>
            college.id.toLowerCase() === profile.collegeId?.toLowerCase() &&
            college.cityId.toLowerCase() === preferredCity.id.toLowerCase()
        )
      : null;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (window.location.hash === "#profile") setOpen(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const toggleEditor = () => {
    const next = !open;
    setOpen(next);
    requestAnimationFrame(() => {
      if (next) {
        editorHeadingRef.current?.focus({ preventScroll: true });
        editorHeadingRef.current?.scrollIntoView({
          block: "start",
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "auto"
            : "smooth",
        });
      } else {
        triggerRef.current?.focus();
      }
    });
  };

  const closeEditor = () => {
    setOpen(false);
    requestAnimationFrame(() => triggerRef.current?.focus());
  };

  return (
    <>
      <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-[minmax(0,1.55fr)_minmax(240px,.65fr)]">
        <Card className="overflow-hidden border-primary/15 bg-gradient-to-br from-card to-blue-50/40">
          <CardContent className="p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold">Recent conversations</h2>
              <Link href="/dashboard/inquiries" className="text-xs font-semibold text-primary hover:underline">
                View all
              </Link>
            </div>
            {inquiries.length > 0 ? (
              <p className="mt-2 text-[11px] text-muted-foreground">
                {inquiryActivity.label}
              </p>
            ) : null}
            {inquiries.length === 0 ? (
              <div className="mt-4 rounded-xl border border-dashed border-border p-5">
                <p className="font-semibold">No conversations yet</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Explore stays and contact a property owner to get started.
                </p>
                <Button asChild size="sm" className="mt-4">
                  <Link href="/search">Explore Stays</Link>
                </Button>
              </div>
            ) : (
              <ul className="mt-3 divide-y divide-border">
                {inquiries.slice(0, 3).map((item) => {
                  const action = getContextualConversationAction({
                    conversationId: item.conversationId,
                    unreadCount: item.unreadCount,
                    status: item.status,
                  });
                  return (
                  <li key={item.id}>
                    <Link
                      href={action.href}
                      className="flex min-h-14 items-start gap-2.5 rounded-xl px-2 py-3 motion-safe:transition-colors hover:bg-white/80 active:bg-info focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:gap-3"
                    >
                      <span className="relative isolate block size-12 shrink-0 overflow-hidden rounded-xl border border-border bg-secondary">
                        {item.property?.coverImageUrl ? (
                          <PropertyImageWithFallback
                            src={item.property.coverImageUrl}
                            alt={item.property.coverImageAlt ?? item.property.title}
                            sizes="48px"
                            className="object-cover"
                            fallback={
                              <span className="flex h-full items-center justify-center">
                                <Building2 className="size-5 text-primary" aria-hidden="true" />
                              </span>
                            }
                          />
                        ) : (
                          <span className="flex h-full items-center justify-center">
                            <Building2 className="h-5 w-5 text-primary" aria-hidden="true" />
                          </span>
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="min-w-0 break-words text-sm font-semibold text-foreground">
                            {item.property?.title ?? "Accommodation listing"}
                          </span>
                          <InquiryStatusBadge status={item.status} />
                        </span>
                        <span className="mt-1 line-clamp-2 break-words text-sm leading-snug text-muted-foreground">
                          Initial inquiry: {item.initialMessage}
                        </span>
                        <span className="mt-1 block text-[11px] text-muted-foreground">
                          <FormattedTimestamp value={item.createdAt} />
                        </span>
                        <span className="mt-1.5 inline-flex text-xs font-semibold text-primary sm:float-right sm:ml-2">
                          {action.label} →
                        </span>
                      </span>
                    </Link>
                  </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        <div className="min-w-0 space-y-4">
          <SeekerProfileSummary
            profile={profile}
            profileCompletion={profileCompletion}
            cityName={preferredCity?.name ?? null}
            collegeName={
              preferredCollege?.shortName ?? preferredCollege?.name ?? null
            }
            open={open}
            onToggle={toggleEditor}
            triggerRef={triggerRef}
          />
          <Card className="border-primary/15 bg-gradient-to-br from-card to-amber-50/40">
            <CardContent className="p-5">
              <LifeBuoy className="h-5 w-5 text-primary" aria-hidden="true" />
              <h2 className="mt-3 text-sm font-bold">Need help?</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Get assistance with your stay, inquiries or account.
              </p>
              <div className="mt-4 flex flex-col gap-2 sm:flex-row md:flex-col">
                <Button asChild variant="outline" size="sm">
                  <Link href="/dashboard/support">My support requests</Link>
                </Button>
                <Button asChild size="sm">
                  <Link href="/contact">Contact support</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <div hidden={!open} className="min-w-0">
        <Card id="seeker-profile-editor" className="mt-5 min-w-0">
          <CardContent className="p-5 sm:p-6">
            <h2
              ref={editorHeadingRef}
              tabIndex={-1}
              className="scroll-mt-24 text-xl font-bold focus:outline-none"
            >
              Edit profile
            </h2>
            {catalogHasError ? (
              <p role="alert" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                City and college options could not be loaded. Existing profile selections are preserved.
              </p>
            ) : profile ? (
              <div className="mt-5">
                <SeekerProfileForm
                  initialProfile={profile}
                  cities={cities}
                  colleges={colleges}
                  onCancel={closeEditor}
                  onSaved={closeEditor}
                />
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
