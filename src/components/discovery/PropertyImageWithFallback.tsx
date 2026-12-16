"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

interface PropertyImageWithFallbackProps {
  src: string | null | undefined;
  alt: string;
  sizes: string;
  priority?: boolean;
  className?: string;
  fallback: React.ReactNode;
}

/**
 * Renders a public property image with automatic fallback to the existing
 * architectural placeholder when no photo exists or when loading fails.
 */
export function PropertyImageWithFallback({
  src,
  alt,
  sizes,
  priority = false,
  className,
  fallback,
}: PropertyImageWithFallbackProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);

  useEffect(() => {
    if (!src || failedSrc === src || loadedSrc === src) return;

    const timeoutId = window.setTimeout(() => {
      setFailedSrc(src);
    }, 12_000);

    return () => window.clearTimeout(timeoutId);
  }, [src, failedSrc, loadedSrc]);

  if (!src || failedSrc === src) {
    return <>{fallback}</>;
  }

  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      unoptimized
      onLoad={() => setLoadedSrc(src)}
      onError={() => setFailedSrc(src)}
      className={className}
    />
  );
}
