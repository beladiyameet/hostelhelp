"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Building2, ChevronLeft, ChevronRight, X } from "lucide-react";
import { PropertyImageWithFallback } from "@/components/discovery/PropertyImageWithFallback";
import type { PublicPropertyGalleryImage } from "@/lib/discovery/image-metadata";

interface PropertyPhotoGalleryProps {
  images: readonly PublicPropertyGalleryImage[];
  propertyTitle: string;
  locality: string;
  cityName: string;
}

export function PropertyPhotoGallery({
  images,
  propertyTitle,
  locality,
  cityName,
}: PropertyPhotoGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isExpanded, setIsExpanded] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openerRef = useRef<HTMLButtonElement>(null);
  const touchStartX = useRef<number | null>(null);
  const suppressClickRef = useRef(false);
  const activeImage = images[activeIndex];
  const imageCount = images.length;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (isExpanded && dialog && !dialog.open) {
      dialog.showModal();
    }
  }, [isExpanded]);

  const showPrevious = () => {
    setActiveIndex((index) => (index - 1 + imageCount) % imageCount);
  };
  const showNext = () => {
    setActiveIndex((index) => (index + 1) % imageCount);
  };
  const closeGallery = () => {
    const dialog = dialogRef.current;
    if (dialog?.open) dialog.close();
    setIsExpanded(false);
    requestAnimationFrame(() => openerRef.current?.focus());
  };
  const openGallery = (button: HTMLButtonElement) => {
    openerRef.current = button;
    setIsExpanded(true);
  };
  const handleSwipeStart = (event: React.TouchEvent<HTMLButtonElement>) => {
    touchStartX.current = event.touches[0]?.clientX ?? null;
  };
  const handleSwipeEnd = (event: React.TouchEvent<HTMLButtonElement>) => {
    const startX = touchStartX.current;
    const endX = event.changedTouches[0]?.clientX;
    touchStartX.current = null;
    if (startX === null || endX === undefined || imageCount < 2) return;
    const delta = endX - startX;
    if (Math.abs(delta) < 48) return;
    suppressClickRef.current = true;
    window.setTimeout(() => {
      suppressClickRef.current = false;
    }, 350);
    if (delta > 0) showPrevious();
    else showNext();
  };
  const imageAlt = (image: PublicPropertyGalleryImage, index: number) =>
    image.altText ??
    `${propertyTitle} in ${locality}, ${cityName} photo ${index + 1}`;

  return (
    <>
      <div className="relative aspect-video overflow-hidden bg-secondary/60 sm:aspect-auto sm:h-full">
        {activeImage ? (
          <button
            ref={openerRef}
            type="button"
            className="absolute inset-0 block h-full w-full touch-pan-y text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            aria-label={`Open photo ${activeIndex + 1} of ${imageCount} for ${propertyTitle}`}
            onClick={(event) => {
              if (suppressClickRef.current) {
                event.preventDefault();
                return;
              }
              openGallery(event.currentTarget);
            }}
            onTouchStart={handleSwipeStart}
            onTouchEnd={handleSwipeEnd}
          >
            <PropertyImageWithFallback
              src={activeImage.imageUrl}
              alt={imageAlt(activeImage, activeIndex)}
              sizes="(max-width: 639px) calc(100vw - 32px), (max-width: 1023px) 40vw, (max-width: 1599px) 30vw, 23vw"
              className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
              fallback={
                <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-secondary via-muted to-warm-accent/65 text-primary">
                  <Building2 className="h-7 w-7" aria-hidden="true" />
                  <span className="text-xs font-medium text-muted-foreground">
                    Photo unavailable
                  </span>
                </div>
              }
            />
          </button>
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-secondary via-muted to-warm-accent/65 text-primary">
            <Building2 className="h-7 w-7" aria-hidden="true" />
            <span className="text-xs font-medium text-muted-foreground">
              No property photos
            </span>
          </div>
        )}

        {imageCount > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous photo"
              onClick={showPrevious}
              className="absolute left-1 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-foreground shadow-sm transition hover:bg-white">
                <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              </span>
            </button>
            <button
              type="button"
              aria-label="Next photo"
              onClick={showNext}
              className="absolute right-1 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-foreground shadow-sm transition hover:bg-white">
                <ChevronRight className="h-5 w-5" aria-hidden="true" />
              </span>
            </button>
            <div
              className="pointer-events-none absolute right-2 top-2 rounded-full bg-foreground/75 px-2.5 py-1 text-[11px] font-semibold tabular-nums text-white"
              aria-live="polite"
              aria-atomic="true"
            >
              {activeIndex + 1} / {imageCount}
            </div>
            <div className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center gap-1.5">
              {images.map((image, index) => (
                <span
                  key={image.id}
                  className={`h-1.5 w-1.5 rounded-full shadow-sm ${
                    index === activeIndex ? "bg-white" : "bg-white/55"
                  }`}
                  aria-hidden="true"
                />
              ))}
            </div>
          </>
        )}
      </div>

      <dialog
        ref={dialogRef}
        aria-label={`${propertyTitle} photo gallery`}
        onCancel={(event) => {
          event.preventDefault();
          closeGallery();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) closeGallery();
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            closeGallery();
          } else if (event.key === "ArrowLeft" && imageCount > 1) {
            event.preventDefault();
            showPrevious();
          } else if (event.key === "ArrowRight" && imageCount > 1) {
            event.preventDefault();
            showNext();
          }
        }}
        onClose={() => setIsExpanded(false)}
        className="fixed inset-0 m-auto max-h-[92vh] w-[min(96vw,1280px)] max-w-none overflow-hidden rounded-2xl border border-white/15 bg-slate-950 p-0 text-white shadow-2xl backdrop:bg-black/85"
      >
        <div className="flex items-center justify-between gap-4 px-4 py-3">
          <p className="min-w-0 truncate text-sm font-semibold">
            {propertyTitle}
            <span className="ml-2 font-normal tabular-nums text-white/70">
              {activeIndex + 1} / {imageCount}
            </span>
          </p>
          <button
            type="button"
            autoFocus
            onClick={closeGallery}
            aria-label="Close photo gallery"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="relative mx-auto h-[min(76vh,760px)] w-full">
          {activeImage && (
            <Image
              key={activeImage.id}
              src={activeImage.imageUrl}
              alt={imageAlt(activeImage, activeIndex)}
              fill
              sizes="96vw"
              unoptimized
              className="object-contain"
            />
          )}
          {imageCount > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous photo"
                onClick={showPrevious}
                className="absolute left-3 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white transition hover:bg-black/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <ChevronLeft className="h-6 w-6" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Next photo"
                onClick={showNext}
                className="absolute right-3 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white transition hover:bg-black/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <ChevronRight className="h-6 w-6" aria-hidden="true" />
              </button>
            </>
          )}
        </div>
      </dialog>
    </>
  );
}
