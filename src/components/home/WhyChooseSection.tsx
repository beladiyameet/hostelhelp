import Image from "next/image";
import {
  Check,
  FileText,
  IndianRupee,
  MessageSquare,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { FACILITY_SHOWCASE } from "@/data/facilities";
import { WHY_CHOOSE_BENEFITS } from "@/data/benefits";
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
      className="scroll-mt-20 border-y border-border/70 bg-secondary/30 py-6 sm:py-8"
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
        <div className="mt-4 grid gap-3 sm:mt-5 sm:grid-cols-3 sm:gap-4">
          {FACILITY_SHOWCASE.map((item) => (
            <div
              key={item.id}
              className="overflow-hidden rounded-xl border border-border bg-card shadow-2xs"
            >
              <div className="relative aspect-[16/9] w-full overflow-hidden bg-muted">
                <Image
                  src={item.imageSrc}
                  alt={item.imageAlt}
                  fill
                  sizes="(max-width: 768px) 100vw, 33vw"
                  className="object-cover"
                />
              </div>
              <div className="p-3 sm:p-3.5">
                <h3 className="text-[15px] leading-tight font-bold text-foreground sm:text-[17px]">
                  {item.title}
                </h3>
                <p className="mt-1 text-[13px] leading-[1.35] text-muted-foreground">
                  {item.subtitle}
                </p>
                <ul className="mt-2.5 flex flex-wrap gap-1.5">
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

        <div className="mt-6 border-t border-border/70 pt-5">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">
              The HostelHelp Advantage
            </p>
            <h2 className="mt-1 text-[21px] leading-tight font-bold tracking-tight text-foreground sm:text-[26px]">
              A smarter way to find your next stay.
            </h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground sm:text-sm">
              Everything you need to make an informed accommodation decision,
              in one place.
            </p>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-2.5 min-[480px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 lg:gap-3">
            {WHY_CHOOSE_BENEFITS.map((benefit) => {
              const Icon = BENEFIT_ICONS[benefit.iconName];
              const spansBothMobileColumns =
                benefit.id === "benefit-comparison";

              return (
                <article
                  key={benefit.id}
                  className={[
                    "flex min-w-0 items-start gap-3 rounded-xl border border-border/80 bg-card p-3 transition-colors min-[480px]:block",
                    "hover:border-primary/30 hover:bg-white",
                    spansBothMobileColumns
                      ? "min-[480px]:col-span-2 md:col-span-1"
                      : "",
                  ].join(" ")}
                >
                  <span
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary"
                    aria-hidden="true"
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-[15px] leading-tight font-bold text-foreground min-[480px]:mt-2.5 sm:text-[16px]">
                      {benefit.title}
                    </h3>
                    <p className="mt-0.5 text-[12px] leading-[1.4] text-muted-foreground min-[480px]:mt-1 sm:text-[13px]">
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
