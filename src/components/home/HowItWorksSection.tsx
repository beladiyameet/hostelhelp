import {
  KeyRound,
  MessageSquare,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { HOW_IT_WORKS_STEPS } from "@/data/how-it-works";
import type { HowItWorksStep } from "@/types/accommodation";

const STEP_ICONS: Record<HowItWorksStep["iconName"], typeof Search> = {
  search: Search,
  sliders: SlidersHorizontal,
  "message-square": MessageSquare,
  "key-round": KeyRound,
};

/**
 * Explains the end-to-end accommodation discovery journey on HostelHelp.
 */
export function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
      className="mx-auto max-w-7xl scroll-mt-20 px-4 py-6 sm:px-6 sm:py-8 lg:px-8"
    >
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">
            How HostelHelp Works
          </p>
          <h2
            id="how-it-works-heading"
            className="mt-1 text-[22px] leading-tight font-bold tracking-tight text-foreground sm:text-[28px]"
          >
            From city search to owner inquiry, simplified
          </h2>
        </div>
        <p className="max-w-md text-xs leading-relaxed text-muted-foreground sm:text-sm">
          A straightforward process designed for students arriving in a new city
          and owners listing their stays.
        </p>
      </div>

      <ol className="mt-4 grid grid-cols-1 gap-2.5 sm:mt-5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
        {HOW_IT_WORKS_STEPS.map((step) => {
          const Icon = STEP_ICONS[step.iconName];

          return (
            <li
              key={step.stepNumber}
              className="relative flex min-w-0 items-start gap-3 rounded-xl border border-border bg-card p-3 shadow-2xs sm:flex-col sm:p-4"
            >
              <div className="flex shrink-0 items-center gap-2 sm:w-full sm:justify-between">
                <span
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-secondary text-primary sm:h-10 sm:w-10"
                  aria-hidden="true"
                >
                  <Icon className="h-5 w-5" />
                </span>
                <span className="font-mono text-[11px] font-bold text-primary sm:text-xs">
                  Step {step.stepNumber}
                </span>
              </div>

              <div className="min-w-0">
                <h3 className="text-[15px] leading-tight font-bold text-foreground sm:mt-3 sm:text-base">
                  {step.title}
                </h3>
                <p className="mt-1 text-[13px] leading-[1.35] text-muted-foreground">
                  {step.description}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

