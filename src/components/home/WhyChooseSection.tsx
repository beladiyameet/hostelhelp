import Image from "next/image";
import {
  Check,
  FileText,
  IndianRupee,
  MessageSquare,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { WHY_CHOOSE_BENEFITS } from "@/data/benefits";
import { FACILITY_SHOWCASE } from "@/data/facilities";
import type { BenefitItem } from "@/types/accommodation";

const BENEFIT_ICONS: Record<BenefitItem["iconName"], typeof Search> = {
  search: Search,
  "indian-rupee": IndianRupee,
  "file-text": FileText,
  "message-square": MessageSquare,
  sliders: SlidersHorizontal,
};

/**
 * Showcases realistic student hostel facilities alongside HostelHelp's core seeker benefits.
 */
export function WhyChooseSection() {
  return (
    <section
      id="why-hostelhelp"
      aria-labelledby="why-hostelhelp-heading"
      className="border-y border-border/70 bg-secondary/30 py-14 sm:py-16"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            Facilities & Benefits
          </p>
          <h2
            id="why-hostelhelp-heading"
            className="mt-1.5 text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
          >
            Built around everyday student life
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
            From well-lit study rooms and dining halls to transparent rent
            breakdowns, HostelHelp helps you judge a stay before stepping inside.
          </p>
        </div>

        {/* Visual facility showcase */}
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {FACILITY_SHOWCASE.map((item) => (
            <div
              key={item.id}
              className="overflow-hidden rounded-2xl border border-border bg-card shadow-2xs"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-muted">
                <Image
                  src={item.imageSrc}
                  alt={item.imageAlt}
                  fill
                  sizes="(max-width: 768px) 100vw, 33vw"
                  className="object-cover"
                />
              </div>
              <div className="p-5">
                <h3 className="text-base font-bold text-foreground">
                  {item.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {item.subtitle}
                </p>
                <ul className="mt-3.5 flex flex-wrap gap-1.5">
                  {item.highlights.map((highlight) => (
                    <li
                      key={highlight}
                      className="inline-flex items-center gap-1 rounded-md bg-secondary/75 px-2.5 py-1 text-[11px] font-semibold text-secondary-foreground"
                    >
                      <Check
                        className="h-3 w-3 text-primary"
                        aria-hidden="true"
                      />
                      <span>{highlight}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>

        {/* Core platform benefits */}
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {WHY_CHOOSE_BENEFITS.map((benefit) => {
            const Icon = BENEFIT_ICONS[benefit.iconName];

            return (
              <div
                key={benefit.id}
                className="rounded-2xl border border-border bg-card p-6 shadow-2xs"
              >
                <span
                  className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-secondary text-primary"
                  aria-hidden="true"
                >
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-lg font-bold text-foreground">
                  {benefit.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {benefit.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
