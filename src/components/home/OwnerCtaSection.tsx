import Image from "next/image";
import Link from "next/link";
import {
  Building2,
  FileCheck2,
  MessageSquare,
  PlusCircle,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface OwnerCtaSectionProps {
  onListPropertyClick?: () => void;
}

const OWNER_BENEFITS = [
  {
    icon: Users,
    text: "Reach students and working professionals relocating across Gujarat.",
  },
  {
    icon: FileCheck2,
    text: "Present monthly rent, room-sharing types, and facilities clearly.",
  },
  {
    icon: MessageSquare,
    text: "Receive direct seeker inquiries without middleman confusion.",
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
      aria-labelledby="owner-cta-heading"
      className="mx-auto max-w-7xl scroll-mt-20 px-4 py-6 sm:px-6 sm:py-8 lg:px-8"
    >
      <div className="overflow-hidden rounded-xl border border-brand-secondary/40 bg-brand-strong p-4 shadow-sm sm:p-6">
        <div className="grid items-center gap-5 lg:grid-cols-12 lg:gap-6">
          {/* Left column: clear message, 3 concise benefits, and primary CTA */}
          <div className="lg:col-span-7">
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

            <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-secondary sm:text-sm">
              Connect your property with students and working professionals
              searching for comfortable accommodation across Gujarat.
            </p>

            <ul className="mt-4 space-y-2">
              {OWNER_BENEFITS.map((benefit) => {
                const Icon = benefit.icon;
                return (
                  <li
                    key={benefit.text}
                    className="flex items-start gap-2.5 text-[13px] text-white"
                  >
                    <span
                      className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/10 text-white"
                      aria-hidden="true"
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="leading-relaxed">{benefit.text}</span>
                  </li>
                );
              })}
            </ul>

            <div className="mt-4 flex flex-col items-start gap-2 sm:flex-row sm:items-center">
              <Button asChild size="lg" className="w-full sm:w-auto bg-white text-brand-strong hover:bg-secondary">
                <Link href="/owner/properties/new">
                  <PlusCircle className="h-5 w-5" aria-hidden="true" />
                  <span>List Your Property</span>
                </Link>
              </Button>
              <p className="text-[11px] text-secondary">
                Create a draft, add rooms and photos, and submit for verification.
              </p>
            </div>
          </div>

          {/* Right column: framed accommodation photograph */}
          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-xl border border-white/10 bg-white/5">
              <div className="relative aspect-[16/9] w-full overflow-hidden bg-muted">
                <Image
                  src="/images/hostel-building.jpg"
                  alt="Modern multi-storey student hostel building in Gujarat"
                  fill
                  sizes="(max-width: 1024px) 100vw, 40vw"
                  className="object-cover object-center"
                />
              </div>
              <div className="flex items-center justify-between px-3 py-2 text-[11px]">
                <span className="font-semibold text-white">
                  Hostels, PGs & Student Rooms
                </span>
                <span className="text-secondary">Surat & Gujarat</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
