import Image from "next/image";
import Link from "next/link";
import {
  Building2,
  FileCheck2,
  MessageSquare,
  PlusCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface OwnerCtaSectionProps {
  onListPropertyClick?: () => void;
}

const OWNER_BENEFITS = [
  {
    icon: Building2,
    text: "Add rooms and amenities.",
  },
  {
    icon: MessageSquare,
    text: "Reply to inquiries directly.",
  },
  {
    icon: FileCheck2,
    text: "Keep prices and availability up to date.",
  },
] as const;

/**
 * Call-to-action section inviting hostel, PG, and rental property owners to list on HostelHelp.
 */
export function OwnerCtaSection({ onListPropertyClick }: OwnerCtaSectionProps) {
  void onListPropertyClick;
  return (
    <section
      id="owner-cta"
      data-hh-cue
      aria-labelledby="owner-cta-heading"
      className="mx-auto max-w-7xl scroll-mt-20 px-4 py-6 sm:px-6 sm:py-8 lg:px-8"
    >
      <div className="relative isolate overflow-hidden rounded-2xl border border-white/10 bg-brand-strong p-5 text-white shadow-md sm:p-7 lg:px-9 lg:py-6">
        <Image
          src="/images/hostel-building.jpg"
          alt=""
          aria-hidden="true"
          fill
          sizes="(max-width: 767px) calc(100vw - 32px), (max-width: 1279px) calc(100vw - 64px), 1280px"
          className="pointer-events-none object-cover object-[62%_50%] lg:object-[68%_50%]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 hidden bg-gradient-to-r from-brand-strong/95 via-brand-strong/85 to-brand-strong/30 lg:block"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-brand-strong/90 lg:hidden"
        />

        <div aria-hidden="true" className="hh-owner-light pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-champagne-gold to-transparent opacity-0" />

        <div data-hh-reveal className="relative z-10 lg:max-w-[58%]">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/8 px-3 py-1 text-[11px] font-semibold text-white">
              <Building2 className="h-3.5 w-3.5 text-white" aria-hidden="true" />
              <span>For Property Owners</span>
            </div>

            <h2
              id="owner-cta-heading"
              className="mt-3 text-[22px] leading-tight font-bold tracking-tight text-white sm:text-[28px]"
            >
              Have a hostel or PG to list?
            </h2>

            <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-white/90 sm:text-sm">
              List your hostel, PG or rental rooms for students and working professionals across Gujarat.
            </p>

            <ul className="mt-4 grid gap-2 sm:grid-cols-3 sm:gap-3">
              {OWNER_BENEFITS.map((benefit) => {
                const Icon = benefit.icon;
                return (
                  <li
                    key={benefit.text}
                    className="flex min-w-0 items-start gap-2 text-[13px] text-white"
                  >
                    <span
                      className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/15 text-white"
                      aria-hidden="true"
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 leading-relaxed">{benefit.text}</span>
                  </li>
                );
              })}
            </ul>

            <div className="mt-4 flex flex-col items-start gap-2 sm:flex-row sm:items-center">
              <Button
                asChild
                size="lg"
                className="w-full bg-white text-brand-strong hover:bg-secondary motion-safe:transition-[color,background-color,transform,scale] motion-safe:active:scale-[0.98] sm:w-auto"
              >
                <Link href="/owner/properties/new">
                  <PlusCircle className="h-5 w-5" aria-hidden="true" />
                  <span>List Your Property</span>
                </Link>
              </Button>
              <p className="text-xs leading-snug text-white/90">
                Create a draft and submit it for verification.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
