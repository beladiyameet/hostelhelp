"use client";

import Link from "next/link";
import { Menu, PlusCircle, Search, X } from "lucide-react";
import { Suspense, useState } from "react";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { Button } from "@/components/ui/button";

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
          className="hidden items-center gap-5 lg:flex xl:gap-6"
        >
          <Link
            href="/"
            className="whitespace-nowrap text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            Home
          </Link>
          <Link
            href="/search"
            aria-current={activeRoute === "search" ? "page" : undefined}
            className={
              activeRoute === "search"
                ? "inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-semibold text-primary"
                : "inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            }
          >
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Explore Stays</span>
          </Link>
          <Link
            href="/#popular-cities"
            className="whitespace-nowrap text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            Cities
          </Link>
          <Link
            href="/#why-hostelhelp"
            className="whitespace-nowrap text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            About Us
          </Link>
          <Link
            href="/#how-it-works"
            className="whitespace-nowrap text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            How It Works
          </Link>
        </nav>

        <div className="hidden items-center gap-2.5 lg:flex">
          {desktopAuthSlot}
          <Button asChild size="sm">
            <Link href="/owner/properties/new" className="whitespace-nowrap">
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              <span>List Your Property</span>
            </Link>
          </Button>
        </div>

        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-card text-foreground lg:hidden"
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
        <div className="border-t border-border bg-card px-4 py-4 lg:hidden">
          <nav
            aria-label="Mobile Discovery Navigation"
            className="flex flex-col gap-1.5"
          >
            <Link
              href="/"
              onClick={() => setMobileMenuOpen(false)}
              className="flex min-h-11 items-center rounded-lg px-2.5 py-2 text-sm font-medium text-foreground hover:bg-muted"
            >
              Home
            </Link>
            <Link
              href="/search"
              onClick={() => setMobileMenuOpen(false)}
              aria-current={activeRoute === "search" ? "page" : undefined}
              className={
                activeRoute === "search"
                  ? "flex min-h-11 items-center rounded-lg bg-secondary/70 px-2.5 py-2 text-sm font-semibold text-primary"
                  : "flex min-h-11 items-center rounded-lg px-2.5 py-2 text-sm font-medium text-foreground hover:bg-muted"
              }
            >
              Explore Stays
            </Link>
            <Link
              href="/#popular-cities"
              onClick={() => setMobileMenuOpen(false)}
              className="flex min-h-11 items-center rounded-lg px-2.5 py-2 text-sm font-medium text-foreground hover:bg-muted"
            >
              Cities
            </Link>
            <Link
              href="/#why-hostelhelp"
              onClick={() => setMobileMenuOpen(false)}
              className="flex min-h-11 items-center rounded-lg px-2.5 py-2 text-sm font-medium text-foreground hover:bg-muted"
            >
              About Us
            </Link>
            <Link
              href="/#how-it-works"
              onClick={() => setMobileMenuOpen(false)}
              className="flex min-h-11 items-center rounded-lg px-2.5 py-2 text-sm font-medium text-foreground hover:bg-muted"
            >
              How It Works
            </Link>
          </nav>
          <div className="mt-4 flex flex-col gap-2 border-t border-border pt-4">
            {mobileAuthSlot}
            <Button asChild className="w-full">
              <Link
                href="/owner/properties/new"
                onClick={() => setMobileMenuOpen(false)}
              >
                <PlusCircle className="h-4 w-4" aria-hidden="true" />
                <span>List Your Property</span>
              </Link>
            </Button>
          </div>
        </div>
      )}
    </header>
  );
}
