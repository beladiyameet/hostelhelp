import Link from "next/link";
import { Suspense } from "react";
import { BrandLogo } from "@/components/layout/BrandLogo";

/**
 * Clean public footer for /search and /properties/[id] discovery routes.
 */
export function DiscoveryFooter() {
  return (
    <footer className="border-t border-border bg-[#0d1f1b] text-stone-200">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div>
            <Suspense
              fallback={
                <Link
                  href="/"
                  className="text-lg font-bold tracking-tight text-white"
                >
                  HostelHelp
                </Link>
              }
            >
              <BrandLogo invert />
            </Suspense>
            <p className="mt-3 max-w-md text-xs leading-relaxed text-stone-300">
              Verified student hostels, PGs, and rooms across Gujarat with
              transparent monthly rent, room options, and campus proximity.
            </p>
          </div>

          <nav
            aria-label="Discovery Footer Navigation"
            className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-stone-300"
          >
            <Link href="/" className="hover:text-white">
              Home
            </Link>
            <Link href="/search" className="hover:text-white">
              Explore Stays
            </Link>
            <Link href="/#why-hostelhelp" className="hover:text-white">
              About Us
            </Link>
            <Link href="/search?city=surat" className="hover:text-white">
              Surat
            </Link>
            <Link href="/search?city=ahmedabad" className="hover:text-white">
              Ahmedabad
            </Link>
            <Link href="/search?city=vadodara" className="hover:text-white">
              Vadodara
            </Link>
            <Link href="/owner/properties/new" className="hover:text-white">
              List Your Property
            </Link>
            <Link href="/contact" className="hover:text-white">
              Contact Us
            </Link>
            <Link href="/terms" className="hover:text-white">
              Terms
            </Link>
            <Link href="/privacy" className="hover:text-white">
              Privacy
            </Link>
          </nav>
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-2 border-t border-white/10 pt-5 text-xs text-stone-400 sm:flex-row sm:items-center">
          <span>© 2026 HostelHelp. All rights reserved.</span>
          <span>HostelHelp Gujarat · Verified student accommodation discovery</span>
        </div>
      </div>
    </footer>
  );
}
