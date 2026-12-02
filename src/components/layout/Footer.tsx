import Link from "next/link";
import { ArrowUpRight, Mail, MapPin } from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";
import type { NavActionType } from "@/components/layout/Navbar";

interface FooterProps {
  onActionSelect: (action: NavActionType | "terms" | "privacy" | "contact") => void;
}

const FOOTER_LINK_CLASS =
  "inline-flex items-center gap-1.5 text-sm leading-6 text-emerald-100/80 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 rounded-sm cursor-pointer";

/**
 * Site footer with HostelHelp branding, platform navigation, support links, and copyright.
 */
export function Footer({ onActionSelect }: FooterProps) {
  return (
    <footer className="border-t border-emerald-950/30 bg-[#0f241f] text-emerald-50">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-14">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-12 lg:gap-10">
          {/* A. Brand column */}
          <div className="space-y-4 sm:col-span-2 lg:col-span-4">
            <BrandLogo invert />
            <p className="max-w-sm text-sm leading-6 text-emerald-100/80">
              Find a hostel that feels like home. Helping students and working
              professionals discover hostels, PGs, and rental rooms across
              Gujarat.
            </p>
            <div className="inline-flex items-center gap-2 rounded-lg bg-white/8 px-3 py-1.5 text-xs font-medium text-emerald-100/90">
              <MapPin
                className="h-3.5 w-3.5 shrink-0 text-amber-400"
                aria-hidden="true"
              />
              <span>Launching in Surat · Expanding across Gujarat</span>
            </div>
          </div>

          {/* B. Platform */}
          <div className="lg:col-span-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-emerald-200/75">
              Platform
            </h2>
            <ul className="mt-4 space-y-2.5">
              <li>
                <Link href="#top" className={FOOTER_LINK_CLASS}>
                  Home
                </Link>
              </li>
              <li>
                <Link href="#featured-properties" className={FOOTER_LINK_CLASS}>
                  Explore Properties
                </Link>
              </li>
              <li>
                <Link href="#why-hostelhelp" className={FOOTER_LINK_CLASS}>
                  About Us
                </Link>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onActionSelect("list-property")}
                  className={FOOTER_LINK_CLASS}
                >
                  List Your Property
                </button>
              </li>
            </ul>
          </div>

          {/* C. Support */}
          <div className="lg:col-span-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-emerald-200/75">
              Support
            </h2>
            <ul className="mt-4 space-y-2.5">
              <li>
                <button
                  type="button"
                  onClick={() => onActionSelect("contact")}
                  className={FOOTER_LINK_CLASS}
                >
                  <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Contact Us</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onActionSelect("terms")}
                  className={FOOTER_LINK_CLASS}
                >
                  Terms of Service
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onActionSelect("privacy")}
                  className={FOOTER_LINK_CLASS}
                >
                  Privacy Policy
                </button>
              </li>
            </ul>
          </div>

          {/* D. Community */}
          <div className="lg:col-span-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-emerald-200/75">
              Community
            </h2>
            <p className="mt-4 text-sm leading-6 text-emerald-100/80">
              Serving student corridors across Surat, Ahmedabad, Vadodara,
              Rajkot, and Gandhinagar. Official social channels will be added at
              launch.
            </p>
            <div className="mt-4">
              <Link
                href="#popular-cities"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-amber-300 transition-colors hover:text-amber-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 rounded-sm"
              >
                <span>Explore Gujarat cities</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-emerald-800/60 pt-6 text-xs leading-5 text-emerald-100/70 sm:flex-row sm:items-center">
          <p>© 2026 HostelHelp. All rights reserved.</p>
          <p>
            Sample demo listings are displayed for layout and discovery preview.
          </p>
        </div>
      </div>
    </footer>
  );
}
