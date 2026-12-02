import { Building2, CheckCircle2, PlusCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

interface OwnerCtaSectionProps {
  onListPropertyClick: () => void;
}

const OWNER_HIGHLIGHTS = [
  "Reach students and working professionals relocating to Surat and Gujarat.",
  "Present monthly rent, room sharing options, and amenities cleanly.",
  "Receive direct inquiries without middleman confusion.",
] as const;

/**
 * Call-to-action section inviting hostel, PG, and rental property owners to join HostelHelp.
 */
export function OwnerCtaSection({ onListPropertyClick }: OwnerCtaSectionProps) {
  return (
    <section
      id="owner-cta"
      aria-labelledby="owner-cta-heading"
      className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8"
    >
      <div className="overflow-hidden rounded-3xl border border-emerald-900/15 bg-primary px-6 py-10 text-primary-foreground shadow-lg sm:px-10 sm:py-12 lg:px-14">
        <div className="grid items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/12 px-3 py-1 text-xs font-semibold text-emerald-100">
              <Building2 className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              <span>For Hostel, PG & Room Owners</span>
            </div>

            <h2
              id="owner-cta-heading"
              className="mt-4 text-2xl font-bold tracking-tight text-white sm:text-3xl"
            >
              Own a hostel, PG, or rental room in Gujarat?
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-emerald-100/90 sm:text-base">
              Showcase your rooms to genuine students and working professionals
              looking for long-term accommodation near campuses and transit hubs.
            </p>

            <ul className="mt-6 space-y-2.5 text-sm text-emerald-50">
              {OWNER_HIGHLIGHTS.map((point) => (
                <li key={point} className="flex items-start gap-2.5">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-amber-300"
                    aria-hidden="true"
                  />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-col items-start gap-3 lg:col-span-4 lg:items-end">
            <Button
              type="button"
              variant="accent"
              size="lg"
              onClick={onListPropertyClick}
              className="w-full sm:w-auto"
            >
              <PlusCircle className="h-5 w-5" aria-hidden="true" />
              <span>List Your Property</span>
            </Button>
            <p className="text-xs text-emerald-100/80 lg:text-right">
              Owner onboarding & listing dashboard open in upcoming phases.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

