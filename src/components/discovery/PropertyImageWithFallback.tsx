"use client";

import Image from "next/image";
import { useState } from "react";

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
      onError={() => setFailedSrc(src)}
      className={className}
    />
  );
}
