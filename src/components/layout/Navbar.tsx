"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, PlusCircle, X } from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { Button } from "@/components/ui/button";

export type NavActionType = "login" | "register" | "list-property";

interface NavbarProps {
  onActionSelect: (action: NavActionType) => void;
}

const NAV_LINKS = [
  { label: "Home", href: "#top" },
  { label: "Explore Properties", href: "#featured-properties" },
  { label: "About Us", href: "#why-hostelhelp" },
] as const;

/**
 * Sticky responsive top navigation bar with desktop actions and mobile drawer.
 */
export function Navbar({ onActionSelect }: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleActionClick = (action: NavActionType) => {
    setMobileMenuOpen(false);
    onActionSelect(action);
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/80 bg-card/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <BrandLogo onClick={() => setMobileMenuOpen(false)} />

        {/* Desktop navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-6 lg:gap-7 lg:flex"
        >
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="whitespace-nowrap text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md px-1 py-0.5"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Desktop auth & CTA actions */}
        <div className="hidden items-center gap-2.5 lg:flex">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => handleActionClick("login")}
          >
            Login
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handleActionClick("register")}
          >
            Register
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => handleActionClick("list-property")}
          >
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            <span>List Your Property</span>
          </Button>
        </div>

        {/* Mobile & tablet hamburger toggle */}
        <button
          type="button"
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-card text-foreground hover:bg-muted lg:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
          aria-expanded={mobileMenuOpen}
          aria-controls="mobile-navigation-menu"
          aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
          onClick={() => setMobileMenuOpen((open) => !open)}
        >
          {mobileMenuOpen ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Menu className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Mobile & tablet dropdown menu */}
      {mobileMenuOpen && (
        <div
          id="mobile-navigation-menu"
          className="border-t border-border bg-card px-4 pb-5 pt-3 lg:hidden"
        >
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-foreground hover:bg-muted"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="mt-4 flex flex-col gap-2 border-t border-border pt-4">
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => handleActionClick("login")}
              >
                Login
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => handleActionClick("register")}
              >
                Register
              </Button>
            </div>
            <Button
              type="button"
              onClick={() => handleActionClick("list-property")}
              className="w-full"
            >
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              <span>List Your Property</span>
            </Button>
          </div>
        </div>
      )}
    </header>
  );
}

