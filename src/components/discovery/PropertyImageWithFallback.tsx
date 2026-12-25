"use client";

import Image from "next/image";
import { useEffect, useReducer, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import {
  createPropertyImageLoadState,
  reducePropertyImageLoadState,
} from "@/lib/discovery/property-image-state";

interface PropertyImageWithFallbackProps {
  src: string | null | undefined;
  alt: string;
  sizes: string;
  priority?: boolean;
  className?: string;
  fallback: React.ReactNode;
  errorFallback?: React.ReactNode;
  retryable?: boolean;
  onRetry?: () => void;
}

interface PropertyImageAttemptProps
  extends Omit<
    PropertyImageWithFallbackProps,
    "src" | "retryable" | "onRetry"
  > {
  src: string;
  retryable: boolean;
  onRetry: () => void;
}

function PropertyImageAttempt({
  src,
  alt,
  sizes,
  priority = false,
  className,
  fallback,
  errorFallback,
  retryable,
  onRetry,
}: PropertyImageAttemptProps) {
  const [state, dispatch] = useReducer(
    reducePropertyImageLoadState,
    src,
    createPropertyImageLoadState
  );
  const imageRef = useRef<HTMLImageElement>(null);
  const slowTimerRef = useRef<number | null>(null);
  const observerRef = useRef<IntersectionObserver | null>(null);

  const stopWaiting = () => {
    if (slowTimerRef.current !== null) {
      window.clearTimeout(slowTimerRef.current);
      slowTimerRef.current = null;
    }
    observerRef.current?.disconnect();
    observerRef.current = null;
  };

  useEffect(() => {
    if (state.status !== "pending") return;

    const image = imageRef.current;
    if (!image) return;

    let active = true;
    const startSlowTimer = () => {
      if (!active || slowTimerRef.current !== null) return;
      slowTimerRef.current = window.setTimeout(() => {
        slowTimerRef.current = null;
        if (active) dispatch({ type: "slow", source: src });
      }, 12_000);
    };

    if (image.complete) {
      if (image.naturalWidth > 0) {
        dispatch({ type: "loaded", source: src });
        return;
      }
      if (priority || image.loading === "eager") {
        dispatch({ type: "failed", source: src });
        return;
      }
    }

    if (
      priority ||
      image.loading === "eager" ||
      typeof IntersectionObserver === "undefined"
    ) {
      startSlowTimer();
    } else {
      const observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            startSlowTimer();
            observer.disconnect();
            observerRef.current = null;
          }
        },
        { rootMargin: "200px" }
      );
      observerRef.current = observer;
      observer.observe(image);
    }

    return () => {
      active = false;
      stopWaiting();
    };
  }, [priority, src, state.status]);

  return (
    <div className="pointer-events-none absolute inset-0">
      {state.status !== "failed" && <Image
        ref={imageRef}
        src={src}
        alt={alt}
        fill
        sizes={sizes}
        priority={priority}
        unoptimized
        onLoad={() => {
          stopWaiting();
          dispatch({ type: "loaded", source: src });
        }}
        onError={() => {
          stopWaiting();
          dispatch({ type: "failed", source: src });
        }}
        data-hh-image-ready={state.status === "loaded" ? "" : undefined}
        className={cn(className, state.status !== "loaded" && "opacity-0")}
      />}

      {state.status !== "failed" && (
        <div
          aria-hidden={state.status !== "slow"}
          className={cn(
            "pointer-events-none absolute inset-0 bg-secondary/60 motion-safe:transition-opacity motion-safe:duration-200",
            state.status === "loaded"
              ? "opacity-0"
              : "opacity-100 motion-safe:animate-pulse motion-reduce:animate-none"
          )}
        >
          {state.status === "slow" && (
            <span
              role="status"
              className="absolute inset-x-2 bottom-3 mx-auto w-fit rounded-full bg-background/90 px-3 py-1 text-center text-xs font-medium text-muted-foreground shadow-sm"
            >
              Photo is taking longer than usual
            </span>
          )}
        </div>
      )}

      {state.status === "failed" && (
        <>
          {errorFallback ?? fallback}
          {retryable && (
            <button
              type="button"
              onClick={onRetry}
              className="pointer-events-auto absolute bottom-3 left-1/2 z-20 min-h-10 -translate-x-1/2 rounded-full border border-border bg-background/95 px-4 text-xs font-semibold text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Try again
            </button>
          )}
        </>
      )}

      {state.status === "slow" && retryable && (
        <button
          type="button"
          onClick={onRetry}
          className="pointer-events-auto absolute bottom-3 left-1/2 z-20 min-h-10 -translate-x-1/2 rounded-full border border-border bg-background/95 px-4 text-xs font-semibold text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Retry photo
        </button>
      )}
    </div>
  );
}

export function PropertyImageWithFallback({
  src,
  retryable = false,
  onRetry: onRetryCallback,
  ...props
}: PropertyImageWithFallbackProps) {
  const [attempt, setAttempt] = useState(0);
  const initialState = createPropertyImageLoadState(src);

  if (initialState.status === "missing") {
    return <>{props.fallback}</>;
  }

  return (
    <PropertyImageAttempt
      key={`${initialState.source}:${attempt}`}
      src={initialState.source}
      {...props}
      retryable={retryable}
      onRetry={() => {
        setAttempt((current) => current + 1);
        onRetryCallback?.();
      }}
    />
  );
}
