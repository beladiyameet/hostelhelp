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
  },
  {
    label: "About HostelHelp",
    href: "/#why-hostelhelp",
    icon: Info,
  },
  {
    label: "How It Works",
    href: "/#how-it-works",
    icon: HelpCircle,
  },
  {
    label: "Terms of Service",
    href: "/terms",
    icon: FileText,
  },
  {
    label: "Privacy Policy",
    href: "/privacy",
    icon: Shield,
  },
] as const;

const desktopNavLink =
  "relative inline-flex min-h-11 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 text-sm font-medium text-muted-foreground motion-safe:transition-colors hover:bg-muted hover:text-foreground focus-visible:hh-keyboard-focus xl:px-3.5";
const desktopNavActive =
  "font-semibold text-primary after:absolute after:inset-x-2.5 after:bottom-1.5 after:h-0.5 after:rounded-full after:bg-primary forced-colors:after:bg-[LinkText] xl:after:inset-x-3.5";
export function Navbar({
  desktopAuthSlot,
  mobileAuthSlot,
  activeRoute,
}: NavbarProps) {
  const pathname = usePathname();
  const [mobileMenuPath, setMobileMenuPath] = useState<string | null>(null);
  const mobileMenuOpen = mobileMenuPath !== null && mobileMenuPath === pathname;

  const mobileDrawerId = useId();
  const guideRef = useRef<HTMLDetailsElement>(null);
  const guideTriggerRef = useRef<HTMLElement>(null);
  const mobileToggleRef = useRef<HTMLButtonElement | null>(null);
  const mobileMenuRef = useRef<HTMLDivElement>(null);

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
    const handlePointerDown = (event: PointerEvent) => {
      const guide = guideRef.current;
      if (guide?.open && !guide.contains(event.target as Node)) {
        guide.open = false;
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (
        !mobileMenuRef.current?.contains(target) &&
        !mobileToggleRef.current?.contains(target)
      ) {
        setMobileMenuPath(null);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      const toggle = mobileToggleRef.current;
      if (event.key === "Escape" && !event.defaultPrevented && toggle?.getClientRects().length) {
        event.preventDefault();
        setMobileMenuPath(null);
        toggle.focus();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileMenuOpen]);

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border bg-card">
      <div
        className={cn(
          "hh-shell-container flex h-16 items-center justify-between gap-3 min-[70rem]:grid min-[70rem]:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]",
          isHomeActive && "max-w-[84rem]",
        )}
      >
        <Suspense
          fallback={
            <Link
              href="/"
              className="shrink-0 justify-self-start rounded-lg text-lg font-bold tracking-tight text-foreground focus-visible:hh-keyboard-focus"
            >
              HostelHelp
            </Link>
          }
        >
          <BrandLogo className="shrink-0 justify-self-start" onClick={() => setMobileMenuPath(null)} />
        </Suspense>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-0.5 min-[70rem]:flex xl:gap-1.5"
        >
          <Link
            href="/"
            aria-current={isHomeActive ? "page" : undefined}
            className={cn(desktopNavLink, isHomeActive && desktopNavActive)}
          >
            Home
          </Link>

          <Link
            href="/search"
            aria-current={
              activeRoute === "search" || pathname === "/search"
                ? "page"
                : undefined
            }
            className={cn(desktopNavLink, isExploreActive && desktopNavActive)}
          >
            Explore Stays
          </Link>

          <details
            ref={guideRef}
            className="group relative"
            onKeyDown={(event) => {
              if (event.key === "Escape" && event.currentTarget.open) {
                event.preventDefault();
                event.currentTarget.open = false;
                guideTriggerRef.current?.focus();
              }
            }}
            onBlur={(event) => {
              if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
                event.currentTarget.open = false;
              }
            }}
          >
            <summary
              ref={guideTriggerRef}
              className={cn(
                desktopNavLink,
                "cursor-pointer list-none group-open:bg-decorative-accent group-open:text-brand-strong [&::-webkit-details-marker]:hidden",
                isInfoPageActive && desktopNavActive,
              )}
            >
              Guide
              <ChevronDown
                className="size-3.5 group-open:rotate-180 motion-safe:transition-transform"
                aria-hidden="true"
              />
            </summary>
            <div className="absolute top-full left-0 mt-2 max-h-[calc(100dvh-5rem)] w-56 overflow-y-auto rounded-xl border border-border bg-card p-1.5 shadow-lg shadow-brand-strong/8">
              <ul className="space-y-0.5">
                {SECONDARY_PUBLIC_LINKS.map((item) => {
                  const Icon = item.icon;
                  const itemActive = pathname === item.href;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={itemActive ? "page" : undefined}
                        onClick={() => {
                          if (guideRef.current) guideRef.current.open = false;
                        }}
                        className={cn(
                          "flex min-h-11 items-center gap-3 rounded-lg px-3 motion-safe:transition-colors focus-visible:hh-keyboard-focus",
                          itemActive
                            ? "bg-secondary text-secondary-foreground"
                            : "text-foreground hover:bg-decorative-accent"
                        )}
                      >
                        <Icon
                          className="h-4 w-4 shrink-0 text-primary"
                          aria-hidden="true"
                        />
                        <span className="text-sm font-medium">{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          </details>

          <Link
            href="/contact"
            aria-current={isContactActive ? "page" : undefined}
            className={cn(desktopNavLink, isContactActive && desktopNavActive)}
          >
            Contact
          </Link>
        </nav>

        {/* Desktop auth & role-scoped CTA actions */}
        <div className="hidden shrink-0 items-center justify-self-end gap-1.5 min-[70rem]:flex xl:gap-2">
          {desktopAuthSlot ?? <GuestAuthActions layout="desktop" />}
        </div>

        {/* Mobile & tablet hamburger toggle */}
        <button
          ref={mobileToggleRef}
          type="button"
          className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-input bg-card text-foreground motion-safe:transition-colors hover:bg-muted active:bg-secondary focus-visible:hh-keyboard-focus min-[70rem]:hidden"
          aria-expanded={mobileMenuOpen}
          aria-controls={mobileMenuOpen ? mobileDrawerId : undefined}
          aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
          title={mobileMenuOpen ? "Close menu" : "Open menu"}
          onClick={() =>
            setMobileMenuPath((previousPath) =>
              previousPath === pathname ? null : pathname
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
          ref={mobileMenuRef}
          id={mobileDrawerId}
          className="hh-dropdown-in max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain border-t border-border bg-card px-4 py-4 shadow-sm sm:px-6 min-[70rem]:hidden"
          onBlur={(event) => {
            const nextTarget = event.relatedTarget;
            if (
              nextTarget instanceof Node &&
              !event.currentTarget.contains(nextTarget) &&
              !mobileToggleRef.current?.contains(nextTarget)
            ) {
              setMobileMenuPath(null);
            }
          }}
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
                  onClick={() => setMobileMenuPath(null)}
                  className={cn(
                    "flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold motion-safe:transition-colors focus-visible:hh-keyboard-focus",
                    isExploreActive
                      ? "bg-secondary text-secondary-foreground"
                      : "text-foreground hover:bg-muted"
                  )}
                >
                  <Compass className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <span>Explore Stays</span>
                </Link>

                <Link
                  href="/"
                  aria-current={isHomeActive ? "page" : undefined}
                  onClick={() => setMobileMenuPath(null)}
                  className={cn(
                    "flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium motion-safe:transition-colors focus-visible:hh-keyboard-focus",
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
                  onClick={() => setMobileMenuPath(null)}
                  className={cn(
                    "flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium motion-safe:transition-colors focus-visible:hh-keyboard-focus",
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
                Guide and policies
              </p>
              <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                {SECONDARY_PUBLIC_LINKS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileMenuPath(null)}
                      className="flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-foreground motion-safe:transition-colors motion-safe:duration-150 hover:bg-muted focus-visible:hh-keyboard-focus"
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
