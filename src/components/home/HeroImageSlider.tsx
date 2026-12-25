"use client";

import { useRef, useState, type KeyboardEvent, type TouchEvent } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

const HERO_SLIDES = [
  {
    category: "Common study areas",
    title: "Shared study and reading spaces",
    imageSrc: "/images/common-study-area.jpg",
    imageAlt: "Shared study area with wooden tables, chairs and bookshelves",
    imagePosition: "50% 50%",
  },
  {
    category: "Student bedrooms",
    title: "Furnished rooms with study desks",
    imageSrc: "/images/hero-stay.jpg",
    imageAlt: "Sunlit bedroom with green bedding and a desk by the window",
    imagePosition: "50% 80%",
  },
  {
    category: "Hostel buildings",
    title: "Student residences near campuses",
    imageSrc: "/images/hostel-building.jpg",
    imageAlt: "Exterior of a multi-storey student hostel",
    imagePosition: "50% 50%",
  },
  {
    category: "Dining and recreation",
    title: "Dining halls and shared lounges",
    imageSrc: "/images/dining-recreation.jpg",
    imageAlt: "Hostel dining and recreation space with shared seating",
    imagePosition: "50% 50%",
  },
] as const;

const SWIPE_THRESHOLD_PX = 40;
const slideCount = HERO_SLIDES.length;
const arrowClassName =
  "inline-flex size-11 shrink-0 cursor-pointer items-center justify-center absolute top-1/2 z-10 -translate-y-1/2 rounded-full border border-border bg-card shadow-sm text-brand-strong motion-safe:transition-colors hover:bg-info active:bg-secondary focus-visible:hh-keyboard-focus";

export function HeroImageSlider() {
  const [activeIndex, setActiveIndex] = useState(0);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const currentSlide = HERO_SLIDES[activeIndex];

  function stepSlide(direction: -1 | 1) {
    setActiveIndex((index) => (index + direction + slideCount) % slideCount);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    switch (event.key) {
      case "ArrowLeft":
        stepSlide(-1);
        break;
      case "ArrowRight":
        stepSlide(1);
        break;
      case "Home":
        setActiveIndex(0);
        break;
      case "End":
        setActiveIndex(slideCount - 1);
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  function handleTouchStart(event: TouchEvent<HTMLDivElement>) {
    const touch = event.touches[0];
    touchStart.current =
      event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
  }

  function handleTouchEnd(event: TouchEvent<HTMLDivElement>) {
    const start = touchStart.current;
    touchStart.current = null;
    const touch = event.changedTouches[0];
    if (!start || !touch) return;

    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    if (Math.abs(deltaX) >= SWIPE_THRESHOLD_PX && Math.abs(deltaX) > Math.abs(deltaY)) {
      stepSlide(deltaX < 0 ? 1 : -1);
    }
  }

  return (
    <section
      aria-label="Accommodation photos"
      aria-roledescription="carousel"
      onKeyDown={handleKeyDown}
      className="min-w-0 rounded-2xl border border-border bg-champagne-surface shadow-[0_6px_18px_rgba(32,54,75,0.07)] lg:ml-auto lg:max-w-xl"
    >
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={() => {
          touchStart.current = null;
        }}
        className="relative aspect-[43/24] touch-pan-y touch-pinch-zoom overflow-hidden rounded-t-[calc(var(--radius-2xl)_-_1px)] bg-muted"
      >
        <div
          className="flex h-full motion-safe:transition-transform motion-safe:duration-300"
          style={{ transform: "translateX(-" + activeIndex * 100 + "%)" }}
        >
          {HERO_SLIDES.map((slide, index) => (
            <div
              key={slide.imageSrc}
              aria-hidden={index !== activeIndex}
              className="relative h-full shrink-0 basis-full"
            >
              <Image
                src={slide.imageSrc}
                alt={slide.imageAlt}
                fill
                preload={index === 0}
                loading={index === 0 ? undefined : "lazy"}
                sizes="(min-width: 1152px) 576px, (min-width: 768px) 53vw, (min-width: 640px) calc(100vw - 48px), calc(100vw - 32px)"
                className={cn("object-cover", index === 0 && "hh-hero-photo")}
                style={{ objectPosition: slide.imagePosition }}
              />
            </div>
          ))}
        </div>
        <button
          type="button"
          aria-label="Previous accommodation photo"
          onClick={() => stepSlide(-1)}
          className={cn(arrowClassName, "left-2.5 sm:left-4")}
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Next accommodation photo"
          onClick={() => stepSlide(1)}
          className={cn(arrowClassName, "right-2.5 sm:right-4")}
        >
          <ChevronRight className="size-4" aria-hidden="true" />
        </button>
      </div>

      <div className="flex min-h-14 items-center justify-between gap-1 px-2 py-1 sm:gap-2 sm:px-3">
        <div className="min-w-0 flex-1 pl-1.5 sm:pl-2" aria-live="polite" aria-atomic="true">
          <p className="text-xs font-semibold text-brand-strong sm:text-sm">{currentSlide.category}</p>
          <p className="hidden text-xs text-muted-foreground lg:block">{currentSlide.title}</p>
        </div>

        <div className="flex shrink-0 items-center pr-1 sm:pr-2">
          <div className="flex items-center" role="group" aria-label="Choose an accommodation photo">
            {HERO_SLIDES.map((slide, index) => (
              <button
                key={slide.imageSrc}
                type="button"
                aria-label={slide.category + ", " + (index + 1) + " of " + slideCount}
                aria-current={index === activeIndex ? "true" : undefined}
                onClick={() => setActiveIndex(index)}
                className="group flex h-11 w-6 md:w-7 cursor-pointer items-center justify-center rounded-lg focus-visible:hh-keyboard-focus"
              >
                <span
                  className={cn(
                    "h-2 rounded-full forced-colors:bg-[CanvasText]",
                    index === activeIndex
                      ? "w-2 bg-primary"
                      : "w-2 bg-brand-secondary/75 group-hover:bg-brand-strong group-focus-visible:bg-brand-strong",
                  )}
                />
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
