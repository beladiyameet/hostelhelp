import Image from "next/image";
import {
  Check,
  GraduationCap,
  Images,
  IndianRupee,
  MessagesSquare,
  ShieldCheck,
} from "lucide-react";
import { FACILITY_SHOWCASE } from "@/data/facilities";
import { WHY_CHOOSE_BENEFITS } from "@/data/benefits";
import type { BenefitItem } from "@/types/accommodation";

const BENEFIT_ICONS: Record<BenefitItem["iconName"], typeof ShieldCheck> = {
  "shield-check": ShieldCheck,
  "indian-rupee": IndianRupee,
  "graduation-cap": GraduationCap,
  images: Images,
  "messages-square": MessagesSquare,
};

const BENEFIT_ICON_SURFACES: Record<string, string> = {
  "benefit-verified-listings": "bg-secondary text-primary",
  "benefit-pricing": "bg-warm-accent text-terracotta",
  "benefit-campus": "bg-decorative-accent text-primary",
  "benefit-property-insights": "bg-champagne-surface text-brand-strong",
  "benefit-inquiries": "bg-info text-info-foreground",
};

/**
 * Showcases realistic student hostel facilities alongside HostelHelp's core seeker benefits.
 */
export function WhyChooseSection() {
  return (
    <section
      id="why-hostelhelp"
      data-hh-cue
      aria-labelledby="why-hostelhelp-heading"
      className="scroll-mt-20 border-y border-border/70 bg-secondary/30 pb-3 pt-6 sm:pb-4 sm:pt-8 lg:pb-5 lg:pt-10"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">
            Facilities & Benefits
          </p>
          <h2
            id="why-hostelhelp-heading"
            className="mt-1 text-[22px] leading-tight font-bold tracking-tight text-foreground sm:text-[28px]"
          >
            Built around everyday student life
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground sm:text-sm">
            From well-lit study rooms and dining halls to transparent rent
            breakdowns, HostelHelp helps you judge a stay before stepping inside.
          </p>
        </div>

        {/* Visual facility showcase */}
        <div className="mt-4 grid grid-cols-1 gap-4 sm:mt-5 md:grid-cols-3">
          {FACILITY_SHOWCASE.map((item) => (
            <div
              key={item.id}
              className="group flex min-w-0 flex-col rounded-2xl border border-border/70 bg-card shadow-sm motion-safe:transition-shadow motion-safe:duration-200 motion-reduce:transition-none hover:shadow-md"
            >
              <div className="relative isolate h-[168px] w-full overflow-hidden rounded-t-[15px] bg-muted md:aspect-[16/10] md:h-auto">
                <Image
                  src={item.imageSrc}
                  alt={item.imageAlt}
                  fill
                  sizes="(max-width: 639px) calc(100vw - 32px), (max-width: 767px) calc(100vw - 48px), (max-width: 1023px) calc((100vw - 80px) / 3), (max-width: 1279px) calc((100vw - 96px) / 3), 395px"
                  className="object-cover motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-hover:scale-[1.02]"
                />
              </div>
              <div className="flex flex-1 flex-col p-3 sm:p-3.5">
                <h3 className="text-base leading-tight font-semibold text-foreground">
                  {item.title}
                </h3>
                <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
                  {item.subtitle}
                </p>
                <ul className="mt-auto flex flex-wrap gap-1.5 pt-3 md:flex-col md:gap-1.5 lg:flex-row lg:flex-wrap">
                  {item.highlights.map((highlight) => (
                    <li
                      key={highlight}
                      className="inline-flex min-w-0 items-center gap-1 rounded-md bg-secondary/70 px-2.5 py-1 text-[11px] font-medium leading-snug text-secondary-foreground md:w-full md:justify-start md:bg-transparent md:px-0 md:py-0 md:text-xs lg:w-auto lg:rounded-md lg:bg-secondary/70 lg:px-2.5 lg:py-1 lg:text-[11px]"
                    >
                      <Check
                        className="hh-cue-mark h-3 w-3 text-primary"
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

        <div className="mt-6 border-t border-border/70 pt-5 sm:mt-7 sm:pt-6 lg:mt-8 lg:pt-7">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">
              THE HOSTELHELP ADVANTAGE
            </p>
            <h2
              id="why-hostelhelp-advantage-heading"
              className="mt-1 text-[21px] leading-tight font-bold tracking-tight text-foreground sm:text-[26px]"
            >
              Find a stay that feels right for you.
            </h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground sm:text-sm">
              Explore accommodation with clear pricing, property information
              and direct access to owners.
            </p>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:mt-5 sm:gap-4 md:grid-cols-6 xl:grid-cols-5">
            {WHY_CHOOSE_BENEFITS.map((benefit, index) => {
              const Icon = BENEFIT_ICONS[benefit.iconName];
              const isTabletSecondRow = index > 2;
              const tabletSpanClass = isTabletSecondRow
                ? "md:col-span-3"
                : "md:col-span-2";

              return (
                <article
                  key={benefit.id}
                  className={`flex min-w-0 items-center gap-3 rounded-[14px] border border-border/70 bg-card p-4 motion-safe:transition-colors motion-safe:duration-200 motion-reduce:transition-none hover:bg-white ${tabletSpanClass} md:flex-col md:items-start xl:col-span-1`}
                >
                  <span
                    className={`hh-cue-mark inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                      BENEFIT_ICON_SURFACES[benefit.id] ?? "bg-info text-info-foreground"
                    }`}
                    aria-hidden="true"
                  >
                    <Icon className="h-[22px] w-[22px]" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-base leading-tight font-semibold text-foreground">
                      {benefit.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-[22px] text-muted-foreground">
                      {benefit.description}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
