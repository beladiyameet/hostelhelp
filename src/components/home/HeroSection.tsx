import { Check } from "lucide-react";
import { HeroImageSlider } from "@/components/home/HeroImageSlider";
import { HeroSearchForm } from "@/components/home/HeroSearchForm";
import type { CachedCityItem } from "@/lib/discovery/catalogs";

export function HeroSection({ cities }: { cities: CachedCityItem[] }) {
  return (
    <section
      id="top"
      aria-labelledby="home-hero-title"
      className="border-b border-border bg-background"
    >
      <div className="mx-auto grid w-full max-w-[84rem] items-center px-4 sm:px-6 lg:px-8 gap-y-5 pt-6 pb-7 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] md:gap-x-8 md:gap-y-6 md:py-8 lg:gap-x-10">
        <div className="min-w-0 py-1 md:pr-2">
          <p className="flex items-center gap-2.5 text-xs font-bold tracking-[0.12em] text-brand-strong uppercase">
            <span aria-hidden="true" className="hh-hero-rule h-px w-7 shrink-0 bg-champagne-gold" />
            Accommodation across Gujarat
          </p>
          <h1
            id="home-hero-title"
            className="mt-3.5 text-[clamp(1.95rem,1.3rem_+_1.75vw,3.15rem)] leading-[1.06] font-bold tracking-[-0.06em] text-brand-strong md:mt-4"
          >
            <span className="hh-hero-line inline-block">Find your stay.</span>{" "}
            <em className="hh-hero-line mt-0.5 block font-serif leading-[1.08] font-normal tracking-[-0.035em] text-primary">
              Focus on your future.
            </em>
          </h1>
          <p className="mt-3.5 max-w-[50ch] text-[0.9375rem] leading-relaxed text-muted-foreground lg:mt-4 lg:text-base">
            Browse hostels, paying guest (PG) accommodation and rooms across Gujarat.
            Compare rent and amenities, then contact the owner.
          </p>
          <ul className="mt-4 flex flex-wrap gap-x-3.5 gap-y-2 text-xs font-semibold text-brand-strong">
            {["Reviewed listings", "Monthly rent at a glance", "Direct inquiries"].map((benefit) => (
              <li key={benefit} className="inline-flex items-center gap-1.5">
                <Check className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                {benefit}
              </li>
            ))}
          </ul>
        </div>

        <HeroSearchForm cities={cities} />

        <div className="min-w-0 md:col-start-2 md:row-start-1">
          <HeroImageSlider />
        </div>
      </div>
    </section>
  );
}
