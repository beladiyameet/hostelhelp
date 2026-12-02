import {
  FileText,
  IndianRupee,
  MessageSquare,
  Search,
  SlidersHorizontal,
} from "lucide-react";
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
 * Highlights HostelHelp's five core value propositions for accommodation seekers.
 */
export function WhyChooseSection() {
  return (
    <section
      id="why-hostelhelp"
      aria-labelledby="why-hostelhelp-heading"
      className="border-y border-border/70 bg-[#f4f7f5] py-14 sm:py-16"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            Why Choose HostelHelp
          </p>
          <h2
            id="why-hostelhelp-heading"
            className="mt-1.5 text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
          >
            Clarity before you pack your bags
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
            Moving to a new city for college or your first job should feel
            exciting, not stressful. HostelHelp brings structured stay details
            and direct communication into one place.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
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

