"use client";

import { Suspense, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronDown,
  Compass,
  FileText,
  HelpCircle,
  Home,
  Info,
  Mail,
  MapPin,
  Menu,
  Shield,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { GuestAuthActions } from "@/components/layout/GuestAuthActions";
import { cn } from "@/lib/utils";

interface NavbarProps {
  desktopAuthSlot?: React.ReactNode;
  mobileAuthSlot?: React.ReactNode;
  activeRoute?: "home" | "search" | "detail" | "contact";
}

const SECONDARY_PUBLIC_LINKS = [
  {
    label: "Popular Cities",
    href: "/#popular-cities",
    icon: MapPin,
    description: "Browse stays across Gujarat student hubs",
  },
  {
    label: "About HostelHelp",
    href: "/#why-hostelhelp",
    icon: Info,
    description: "Why students trust verified listings",
  },
  {
    label: "How It Works",
    href: "/#how-it-works",
    icon: HelpCircle,
    description: "From discovery to owner conversation",
  },
  {
    label: "Terms of Service",
    href: "/terms",
    icon: FileText,
    description: "Platform rules and usage guidelines",
  },
  {
    label: "Privacy Policy",
    href: "/privacy",
    icon: Shield,
    description: "How we handle your account data",
  },
] as const;

/**
 * Unified sticky public navigation bar shared across Home, Search, Property Detail,
 * Contact, Terms, and Privacy pages. Prioritizes Explore Stays while grouping
 * secondary informational routes cleanly and preserving role-aware auth controls.
 */
export function Navbar({
  desktopAuthSlot,
  mobileAuthSlot,
  activeRoute,
}: NavbarProps) {
  const pathname = usePathname();
  const [openMenu, setOpenMenu] = useState<{
    kind: "more" | "mobile";
    path: string | null;
  } | null>(null);

  const mobileMenuOpen =
    openMenu?.kind === "mobile" && openMenu.path === pathname;
  const moreMenuOpen =
    openMenu?.kind === "more" && openMenu.path === pathname;

  const moreMenuId = useId();
  const mobileDrawerId = useId();
  const moreContainerRef = useRef<HTMLDivElement | null>(null);
  const moreTriggerRef = useRef<HTMLButtonElement | null>(null);
  const mobileToggleRef = useRef<HTMLButtonElement | null>(null);

  const isExploreActive =
    activeRoute === "search" ||
    activeRoute === "detail" ||
    pathname === "/search" ||
    Boolean(pathname?.startsWith("/properties/"));
  const isHomeActive = activeRoute === "home" || pathname === "/";
  const isContactActive = activeRoute === "contact" || pathname === "/contact";
  const isInfoPageActive =
    pathname === "/terms" || pathname === "/privacy";

  useEffect(() => {
    if (!moreMenuOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        moreContainerRef.current &&
        !moreContainerRef.current.contains(event.target as Node)
      ) {
        setOpenMenu(null);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpenMenu(null);
        moreTriggerRef.current?.focus();
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [moreMenuOpen]);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpenMenu(null);
        mobileToggleRef.current?.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileMenuOpen]);

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/80 bg-card/95 backdrop-blur-md">
      <div className="hh-shell-container flex h-16 items-center justify-between gap-4">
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
          <BrandLogo onClick={() => setOpenMenu(null)} />
        </Suspense>

        {/* Desktop navigation: Explore Stays prominent + Home + grouped Info + Contact */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-1.5 lg:flex"
        >
          <Link
            href="/search"
            aria-current={
              activeRoute === "search" || pathname === "/search"
                ? "page"
                : undefined
            }
            className={cn(
              "inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              isExploreActive
                ? "bg-primary text-primary-foreground shadow-2xs"
                : "bg-secondary text-secondary-foreground hover:bg-primary hover:text-primary-foreground"
            )}
          >
            <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Explore Stays</span>
          </Link>

          <Link
            href="/"
            aria-current={isHomeActive ? "page" : undefined}
            className={cn(
              "whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              isHomeActive
                ? "bg-muted font-semibold text-foreground"
                : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
            )}
          >
            Home
          </Link>

          <div
            ref={moreContainerRef}
            className="relative"
            onBlur={(event) => {
              if (
                !event.currentTarget.contains(event.relatedTarget as Node | null)
              ) {
                setOpenMenu((prev) => (prev?.kind === "more" ? null : prev));
              }
            }}
          >
            <button
              ref={moreTriggerRef}
              type="button"
              aria-expanded={moreMenuOpen}
              aria-controls={moreMenuId}
              onClick={() =>
                setOpenMenu((prev) =>
                  prev?.kind === "more" && prev.path === pathname
                    ? null
                    : { kind: "more", path: pathname }
                )
              }
              className={cn(
                "inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                moreMenuOpen || isInfoPageActive
                  ? "bg-muted font-semibold text-foreground"
                  : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
              )}
            >
              <span>Guide</span>
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 transition-transform",
                  moreMenuOpen && "rotate-180"
                )}
                aria-hidden="true"
              />
            </button>

            {moreMenuOpen ? (
              <div
                id={moreMenuId}
                aria-label="Guides and platform information"
                className="absolute left-0 mt-2 w-72 origin-top-left rounded-2xl border border-border bg-card p-2 shadow-lg"
              >
                <ul className="space-y-0.5">
                  {SECONDARY_PUBLIC_LINKS.map((item) => {
                    const Icon = item.icon;
                    const itemActive = pathname === item.href;
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          aria-current={itemActive ? "page" : undefined}
                          onClick={() => setOpenMenu(null)}
                          className={cn(
                            "flex items-start gap-3 rounded-xl px-3 py-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            itemActive
                              ? "bg-secondary text-secondary-foreground"
                              : "text-foreground hover:bg-muted"
                          )}
                        >
                          <Icon
                            className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                            aria-hidden="true"
                          />
                          <span className="min-w-0">
                            <span className="block text-sm font-semibold leading-tight">
                              {item.label}
                            </span>
                            <span className="mt-0.5 block text-xs text-muted-foreground">
                              {item.description}
                            </span>
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}
          </div>

          <Link
            href="/contact"
            aria-current={isContactActive ? "page" : undefined}
            className={cn(
              "whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              isContactActive
                ? "bg-muted font-semibold text-foreground"
                : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
            )}
          >
            Contact
          </Link>
        </nav>

        {/* Desktop auth & role-scoped CTA actions */}
        <div className="hidden items-center gap-2.5 lg:flex">
          {desktopAuthSlot ?? <GuestAuthActions layout="desktop" />}
        </div>

        {/* Mobile & tablet hamburger toggle */}
        <button
          ref={mobileToggleRef}
          type="button"
          className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-border bg-card text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
          aria-expanded={mobileMenuOpen}
          aria-controls={mobileDrawerId}
          aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
          onClick={() =>
            setOpenMenu((prev) =>
              prev?.kind === "mobile" && prev.path === pathname
                ? null
                : { kind: "mobile", path: pathname }
            )
          }
        >
          {mobileMenuOpen ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Menu className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Grouped mobile & tablet dropdown menu */}
      {mobileMenuOpen ? (
        <div
          id={mobileDrawerId}
          className="max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-border bg-card px-4 py-4 shadow-md lg:hidden"
        >
          <nav aria-label="Mobile navigation" className="space-y-4">
            <div>
              <p className="mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Discover
              </p>
              <div className="flex flex-col gap-1">
                <Link
                  href="/search"
                  aria-current={
                    activeRoute === "search" || pathname === "/search"
                      ? "page"
                      : undefined
                  }
                  onClick={() => setOpenMenu(null)}
                  className={cn(
                    "flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isExploreActive
                      ? "bg-primary text-primary-foreground"
                      : "bg-secondary text-secondary-foreground hover:bg-primary hover:text-primary-foreground"
                  )}
                >
                  <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Explore Stays</span>
                </Link>

                <Link
                  href="/"
                  aria-current={isHomeActive ? "page" : undefined}
                  onClick={() => setOpenMenu(null)}
                  className={cn(
                    "flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isHomeActive
                      ? "bg-muted font-semibold text-foreground"
                      : "text-foreground hover:bg-muted"
                  )}
                >
                  <Home
                    className="h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span>Home</span>
                </Link>

                <Link
                  href="/contact"
                  aria-current={isContactActive ? "page" : undefined}
                  onClick={() => setOpenMenu(null)}
                  className={cn(
                    "flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isContactActive
                      ? "bg-muted font-semibold text-foreground"
                      : "text-foreground hover:bg-muted"
                  )}
                >
                  <Mail
                    className="h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span>Contact &amp; Support</span>
                </Link>
              </div>
            </div>

            <div className="border-t border-border/80 pt-3">
              <p className="mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Guide &amp; Info
              </p>
              <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                {SECONDARY_PUBLIC_LINKS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setOpenMenu(null)}
                      className="flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <Icon
                        className="h-4 w-4 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          </nav>

          <div className="mt-4 flex flex-col gap-2 border-t border-border pt-4">
            {mobileAuthSlot ?? <GuestAuthActions layout="mobile" />}
          </div>
        </div>
      ) : null}
    </header>
  );
}
