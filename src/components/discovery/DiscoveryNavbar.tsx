"use client";

import Link from "next/link";
import { Menu, Search, X } from "lucide-react";
import { Suspense, useState } from "react";
import { BrandLogo } from "@/components/layout/BrandLogo";

interface DiscoveryNavbarProps {
  desktopAuthSlot: React.ReactNode;
  mobileAuthSlot: React.ReactNode;
  activeRoute?: "search" | "detail";
}

/**
 * Sticky top navigation shared by public Search & Property Detail routes.
 */
export function DiscoveryNavbar({
  desktopAuthSlot,
  mobileAuthSlot,
  activeRoute = "search",
}: DiscoveryNavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Suspense
          fallback={
            <Link
              href="/"
              className="text-lg font-bold tracking-tight text-foreground"
            >
              HostelHelp
            </Link>
          }
        >
          <BrandLogo onClick={() => setMobileMenuOpen(false)} />
        </Suspense>

        <nav
          aria-label="Discovery Navigation"
          className="hidden items-center gap-6 md:flex"
        >
          <Link
            href="/"
            className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            Home
          </Link>
          <Link
            href="/search"
            className={
              activeRoute === "search"
                ? "inline-flex items-center gap-1.5 text-sm font-semibold text-primary"
                : "inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            }
          >
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Explore Stays</span>
          </Link>
          <Link
            href="/#cities"
            className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            Cities
          </Link>
          <Link
            href="/#how-it-works"
            className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            How It Works
          </Link>
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {desktopAuthSlot}
        </div>

        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-card text-foreground md:hidden"
          aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
          aria-expanded={mobileMenuOpen}
        >
          {mobileMenuOpen ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Menu className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </div>

      {mobileMenuOpen && (
        <div className="border-t border-border bg-card px-4 py-4 md:hidden">
          <nav
            aria-label="Mobile Discovery Navigation"
            className="flex flex-col gap-3"
          >
            <Link
              href="/"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-2 py-1.5 text-sm font-medium text-foreground hover:bg-muted"
            >
              Home
            </Link>
            <Link
              href="/search"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-2 py-1.5 text-sm font-semibold text-primary hover:bg-muted"
            >
              Explore Stays
            </Link>
            <Link
              href="/#cities"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-2 py-1.5 text-sm font-medium text-foreground hover:bg-muted"
            >
              Cities
            </Link>
          </nav>
          <div className="mt-4 border-t border-border pt-4">
            {mobileAuthSlot}
          </div>
        </div>
      )}
    </header>
  );
}
