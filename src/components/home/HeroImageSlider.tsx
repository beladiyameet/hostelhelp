"use client";

import { useCallback, useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface HeroSlide {
  id: string;
  category: string;
  title: string;
  subtitle: string;
  imageSrc: string;
  imageAlt: string;
}

const HERO_SLIDES: HeroSlide[] = [
  {
    id: "student-bedrooms",
    category: "Student Bedrooms",
    title: "Furnished bedrooms & study desks",
    subtitle: "Compare single and shared setups with clear monthly rent.",
    imageSrc: "/images/hero-stay.jpg",
    imageAlt:
      "Sunlit student bedroom with study desk, chair, and neat bedding",
  },
  {
    id: "hostel-buildings",
    category: "Hostel Buildings",
    title: "Dedicated residences near campuses",
    subtitle: "Explore hostels and PGs across Surat and major Gujarat cities.",
    imageSrc: "/images/hostel-building.jpg",
    imageAlt: "Modern multi-storey student hostel building exterior in Gujarat",
  },
  {
    id: "common-study-areas",
    category: "Common Study Areas",
    title: "Quiet study rooms & reading spaces",
    subtitle: "Built for focused exam preparation and remote coursework.",
    imageSrc: "/images/common-study-area.jpg",
    imageAlt:
      "Bright common student study area with wooden tables, chairs, and bookshelves",
  },
  {
    id: "dining-recreation",
    category: "Dining & Recreation",
    title: "Clean dining halls & shared lounges",
    subtitle: "Review meal options, RO water, and everyday common amenities.",
    imageSrc: "/images/dining-recreation.jpg",
    imageAlt:
      "Clean student hostel dining hall and recreational lounge with seating",
  },
];

const SWIPE_THRESHOLD_PX = 40;

/**
 * Accessible, swipe-enabled accommodation showcase slider for the Hero section.
 */
export function HeroImageSlider() {
  const [activeIndex, setActiveIndex] = useState(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const totalSlides = HERO_SLIDES.length;

  const goToSlide = useCallback(
    (index: number) => {
      const normalized = ((index % totalSlides) + totalSlides) % totalSlides;
      setActiveIndex(normalized);
    },
    [totalSlides]
  );

  const goToPrevious = useCallback(() => {
    goToSlide(activeIndex - 1);
  }, [activeIndex, goToSlide]);

  const goToNext = useCallback(() => {
    goToSlide(activeIndex + 1);
  }, [activeIndex, goToSlide]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      goToPrevious();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      goToNext();
    } else if (event.key === "Home") {
      event.preventDefault();
      goToSlide(0);
    } else if (event.key === "End") {
      event.preventDefault();
      goToSlide(totalSlides - 1);
    }
  };

  const handleTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    const touch = event.touches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (event: React.TouchEvent<HTMLDivElement>) => {
    if (!touchStartRef.current) return;
    const touch = event.changedTouches[0];
    const deltaX = touch.clientX - touchStartRef.current.x;
    const deltaY = touch.clientY - touchStartRef.current.y;
    touchStartRef.current = null;

    if (
      Math.abs(deltaX) >= SWIPE_THRESHOLD_PX &&
      Math.abs(deltaX) > Math.abs(deltaY)
    ) {
      if (deltaX < 0) {
        goToNext();
      } else {
        goToPrevious();
      }
    }
  };

  const currentSlide = HERO_SLIDES[activeIndex];

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label="Student accommodation spaces showcase"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      className="w-full min-w-0 rounded-3xl border border-border bg-card p-2.5 shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-3"
    >
      {/* Viewport frame with controlled height across mobile, tablet, and desktop */}
      <div
        className="relative h-[220px] w-full overflow-hidden rounded-2xl bg-muted sm:h-[290px] lg:h-[340px]"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {/* Sliding track: explicit total width keeps every slide aligned at exact 1/N fractions */}
        <div
          className="flex h-full transition-transform duration-500 ease-out motion-reduce:transition-none"
          style={{
            width: `${totalSlides * 100}%`,
            transform: `translate3d(-${(activeIndex * 100) / totalSlides}%, 0, 0)`,
          }}
        >
          {HERO_SLIDES.map((slide, index) => (
            <div
              key={slide.id}
              className="relative h-full shrink-0 grow-0 overflow-hidden"
              style={{ width: `${100 / totalSlides}%` }}
              aria-hidden={index !== activeIndex}
            >
              <Image
                src={slide.imageSrc}
                alt={slide.imageAlt}
                fill
                loading={index === 0 ? "eager" : "lazy"}
                priority={index === 0}
                sizes="(max-width: 1024px) 100vw, 48vw"
                className="object-cover object-center"
              />
              <span className="absolute left-3 top-3 rounded-full bg-black/65 px-3 py-1 text-xs font-semibold text-white backdrop-blur-xs">
                {slide.category}
              </span>
            </div>
          ))}
        </div>

        {/* Previous / Next arrow buttons */}
        <button
          type="button"
          onClick={goToPrevious}
          aria-label="Previous accommodation photo"
          className="absolute left-2.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-border/70 bg-card/90 text-foreground shadow-md backdrop-blur-xs transition-colors hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer sm:left-3 sm:h-10 sm:w-10"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={goToNext}
          aria-label="Next accommodation photo"
          className="absolute right-2.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-border/70 bg-card/90 text-foreground shadow-md backdrop-blur-xs transition-colors hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer sm:right-3 sm:h-10 sm:w-10"
        >
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Caption, slide indicators, and counter */}
      <div className="mt-2.5 flex flex-col gap-2.5 rounded-2xl bg-secondary/75 px-3.5 py-3 sm:mt-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
        <div className="min-w-0" aria-live="polite">
          <p className="truncate text-xs font-semibold text-foreground sm:text-sm">
            {currentSlide.title}
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {currentSlide.subtitle}
          </p>
        </div>

        <div className="flex items-center justify-between gap-3 sm:justify-end">
          {/* Slide indicators */}
          <div
            className="flex items-center gap-1.5"
            role="group"
            aria-label="Choose accommodation slide"
          >
            {HERO_SLIDES.map((slide, index) => {
              const isCurrent = index === activeIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => goToSlide(index)}
                  aria-label={`Slide ${index + 1} of ${totalSlides}: ${slide.category}`}
                  aria-current={isCurrent ? "true" : undefined}
                  className={cn(
                    "h-2 rounded-full transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
                    isCurrent
                      ? "w-6 bg-primary"
                      : "w-2 bg-primary/25 hover:bg-primary/50"
                  )}
                />
              );
            })}
          </div>

          <span className="shrink-0 rounded-full bg-card px-2.5 py-0.5 font-mono text-[11px] font-semibold text-primary shadow-2xs">
            {activeIndex + 1}/{totalSlides}
          </span>
        </div>
      </div>
    </div>
  );
}

