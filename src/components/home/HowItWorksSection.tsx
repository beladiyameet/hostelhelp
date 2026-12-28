import {
  KeyRound,
  MapPin,
  MessageSquare,
  SlidersHorizontal,
} from "lucide-react";
import { HomeDiscoveryWalkthrough } from "@/components/home/HomeDiscoveryWalkthrough";
import { HOW_IT_WORKS_STEPS } from "@/data/how-it-works";
import type { HowItWorksStep } from "@/types/accommodation";

const STEP_ICONS: Record<HowItWorksStep["iconName"], typeof MapPin> = {
  search: MapPin,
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
      className="mx-auto max-w-7xl scroll-mt-20 px-4 pb-2 pt-4 sm:px-6 sm:pb-2 sm:pt-5 lg:px-8 lg:pb-3 lg:pt-6"
    >
      <div data-hh-reveal className="mx-auto max-w-3xl text-center">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">
          How HostelHelp Works
        </p>
        <h2
          id="how-it-works-heading"
          className="mt-1 text-[22px] leading-tight font-bold tracking-tight text-foreground sm:text-[28px]"
        >
          From search to property visit
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-[13px] leading-relaxed text-muted-foreground sm:text-sm">
          Compare your options online and confirm the details with the owner before you decide.
        </p>
      </div>

      <ol data-hh-cue className="hh-cue-connector relative mt-6 grid grid-cols-1 gap-y-4 md:mt-8 md:grid-cols-2 md:gap-x-8 md:gap-y-8 lg:grid-cols-4 lg:gap-8 lg:before:absolute lg:before:left-[12.5%] lg:before:right-[12.5%] lg:before:top-7 lg:before:z-0 lg:before:block lg:before:h-0.5 lg:before:w-auto lg:before:bg-border">
        {HOW_IT_WORKS_STEPS.map((step) => {
          const Icon = STEP_ICONS[step.iconName];

          return (
            <li
              key={step.stepNumber}
              data-hh-reveal="card"
              className="relative flex min-w-0 items-start gap-4 after:absolute after:bottom-[-44px] after:left-7 after:top-7 after:w-px after:bg-border last:after:hidden md:flex-col md:items-center md:gap-0 md:after:hidden md:text-center"
            >
              <div className="hh-cue-mark relative z-10 inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">
                <Icon className="h-6 w-6" aria-hidden="true" />
              </div>

              <div className="min-w-0 md:mt-3 md:max-w-[16rem]">
                <p className="text-[11px] font-semibold tracking-wider text-primary">
                  STEP {step.stepNumber}
                </p>
                <h3 className="mt-1 text-[17px] leading-tight font-semibold text-foreground">
                  {step.title}
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  {step.description}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
      <HomeDiscoveryWalkthrough />
    </section>
  );
}

