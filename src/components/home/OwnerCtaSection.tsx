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
      className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8"
    >
      <div className="overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-card via-card to-secondary/60 p-6 shadow-sm sm:p-8 lg:p-10">
        <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Left column: clear message, 3 concise benefits, and primary CTA */}
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-primary">
              <Building2 className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
              <span>For Property Owners</span>
            </div>

            <h2
              id="owner-cta-heading"
              className="mt-4 text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
            >
              Have a hostel or PG to list?
            </h2>

            <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
              Connect your property with students and working professionals
              searching for comfortable accommodation across Gujarat.
            </p>

            <ul className="mt-6 space-y-3">
              {OWNER_BENEFITS.map((benefit) => {
                const Icon = benefit.icon;
                return (
                  <li
                    key={benefit.text}
                    className="flex items-start gap-3 text-sm text-foreground"
                  >
                    <span
                      className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary"
                      aria-hidden="true"
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="leading-relaxed">{benefit.text}</span>
                  </li>
                );
              })}
            </ul>

            <div className="mt-7 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
              <Button asChild size="lg" className="w-full sm:w-auto">
                <Link href="/owner/properties/new">
                  <PlusCircle className="h-5 w-5" aria-hidden="true" />
                  <span>List Your Property</span>
                </Link>
              </Button>
              <p className="text-xs text-muted-foreground">
                Create a draft, add rooms and photos, and submit for verification.
              </p>
            </div>
          </div>

          {/* Right column: framed accommodation photograph */}
          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-2xl border border-border bg-card p-2 shadow-xs">
              <div className="relative aspect-[16/11] w-full overflow-hidden rounded-xl bg-muted">
                <Image
                  src="/images/hostel-building.jpg"
                  alt="Modern multi-storey student hostel building in Gujarat"
                  fill
                  sizes="(max-width: 1024px) 100vw, 40vw"
                  className="object-cover object-center"
                />
              </div>
              <div className="flex items-center justify-between px-2.5 pt-2.5 pb-1 text-xs">
                <span className="font-semibold text-foreground">
                  Hostels, PGs & Student Rooms
                </span>
                <span className="text-muted-foreground">Surat & Gujarat</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
