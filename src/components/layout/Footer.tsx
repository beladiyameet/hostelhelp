import Link from "next/link";
import { ArrowUpRight, Mail, MapPin } from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";

const FOOTER_LINK_CLASS =
  "inline-flex items-center gap-1.5 text-sm leading-6 text-secondary transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white rounded-sm";

/**
 * Site footer with HostelHelp branding, platform navigation, support links, and copyright.
 */
export function Footer() {
  return (
    <footer className="border-t border-brand-secondary bg-brand-strong text-secondary">
      <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8 lg:py-9">
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-2 lg:grid-cols-12 lg:gap-8">
          {/* A. Brand column */}
          <div className="col-span-2 space-y-3 lg:col-span-4">
            <BrandLogo invert />
            <p className="max-w-sm text-sm leading-6 text-secondary">
              Find a hostel that feels like home. Helping students and working
              professionals discover hostels, PGs, and rental rooms across
              Gujarat.
            </p>
            <div className="inline-flex items-center gap-2 rounded-lg bg-white/8 px-3 py-1.5 text-xs font-medium text-secondary">
              <MapPin
                className="h-3.5 w-3.5 shrink-0 text-secondary"
                aria-hidden="true"
              />
              <span>Launching in Surat · Expanding across Gujarat</span>
            </div>
          </div>

          {/* B. Platform */}
          <div className="lg:col-span-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-white">
              Platform
            </h2>
            <ul className="mt-3 space-y-1.5">
              <li>
                <Link href="/" className={FOOTER_LINK_CLASS}>
                  Home
                </Link>
              </li>
              <li>
                <Link href="/search" className={FOOTER_LINK_CLASS}>
                  Explore Stays
                </Link>
              </li>
              <li>
                <Link href="/#why-hostelhelp" className={FOOTER_LINK_CLASS}>
                  About Us
                </Link>
              </li>
              <li>
                <Link
                  href="/owner/properties/new"
                  className={FOOTER_LINK_CLASS}
                >
                  List Your Property
                </Link>
              </li>
            </ul>
          </div>

          {/* C. Support */}
          <div className="lg:col-span-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-white">
              Support
            </h2>
            <ul className="mt-3 space-y-1.5">
              <li>
                <Link href="/contact" className={FOOTER_LINK_CLASS}>
                  <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Contact Us</span>
                </Link>
              </li>
              <li>
                <Link href="/terms" className={FOOTER_LINK_CLASS}>
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link href="/privacy" className={FOOTER_LINK_CLASS}>
                  Privacy Policy
                </Link>
              </li>
            </ul>
          </div>

          {/* D. Community */}
          <div className="lg:col-span-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-white">
              Community
            </h2>
            <p className="mt-3 text-[13px] leading-5 text-secondary">
              Serving student corridors across Surat, Ahmedabad, Vadodara,
              Rajkot, and Gandhinagar.
            </p>
            <div className="mt-4">
              <Link
                href="/#popular-cities"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-white transition-colors hover:text-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white rounded-sm"
              >
                <span>Explore Gujarat cities</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col items-start justify-between gap-2 border-t border-brand-secondary/75 pt-4 text-[11px] leading-5 text-secondary sm:flex-row sm:items-center">
          <p>© 2026 HostelHelp. All rights reserved.</p>
          <p>
            Verified hostels, PGs, and student rentals across Gujarat.
          </p>
        </div>
      </div>
    </footer>
  );
}
