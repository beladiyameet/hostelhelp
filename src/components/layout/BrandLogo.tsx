"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  className?: string;
  invert?: boolean;
  onClick?: () => void;
}

/**
 * HostelHelp brand mark and wordmark.
 * Navigates home and smoothly scrolls to the top when already on the homepage.
 */
export function BrandLogo({
  className,
  invert = false,
  onClick,
}: BrandLogoProps) {
  const pathname = usePathname();

  const handleClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    onClick?.();
    if (pathname === "/") {
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: "smooth" });
      if (window.location.hash) {
        window.history.replaceState(null, "", "/");
      }
    }
  };

  return (
    <Link
      href="/"
      onClick={handleClick}
      className={cn(
        "inline-flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 rounded-lg",
        invert ? "focus-visible:ring-white" : "focus-visible:ring-ring",
        className
      )}
      aria-label="HostelHelp Home"
    >
      <span
        className={cn(
          "flex h-9 w-9 items-center justify-center rounded-xl shadow-xs",
          invert ? "bg-white/15 text-white" : "bg-primary text-primary-foreground"
        )}
        aria-hidden="true"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M3 10.5L12 3.5L21 10.5V19.5C21 20.0523 20.5523 20.5 20 20.5H4C3.44772 20.5 3 20.0523 3 19.5V10.5Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M9.5 20.5V13.5H14.5V20.5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="8.5" r="1.25" className="fill-warm-accent" />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            "text-lg font-bold tracking-tight",
            invert ? "text-white" : "text-foreground"
          )}
        >
          HostelHelp
        </span>
        <span
          className={cn(
            "text-[10px] font-medium tracking-wide uppercase",
            invert ? "text-secondary" : "text-muted-foreground"
          )}
        >
          Gujarat Stays
        </span>
      </span>
    </Link>
  );
}
