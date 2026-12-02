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
      className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8"
    >
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            How HostelHelp Works
          </p>
          <h2
            id="how-it-works-heading"
            className="mt-1.5 text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
          >
            From city search to moving in, simplified
          </h2>
        </div>
        <p className="max-w-md text-sm text-muted-foreground">
          A straightforward process designed for students arriving in a new city
          and owners listing their stays.
        </p>
      </div>

      <ol className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {HOW_IT_WORKS_STEPS.map((step) => {
          const Icon = STEP_ICONS[step.iconName];

          return (
            <li
              key={step.stepNumber}
              className="relative flex flex-col rounded-2xl border border-border bg-card p-6 shadow-2xs"
            >
              <div className="flex items-center justify-between">
                <span
                  className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-secondary text-primary"
                  aria-hidden="true"
                >
                  <Icon className="h-5 w-5" />
                </span>
                <span className="font-mono text-sm font-bold text-amber-700">
                  Step {step.stepNumber}
                </span>
              </div>

              <h3 className="mt-5 text-base font-bold text-foreground">
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {step.description}
              </p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

