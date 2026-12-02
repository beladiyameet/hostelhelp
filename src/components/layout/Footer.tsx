import Link from "next/link";
import { Mail, MapPin } from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";
import type { NavActionType } from "@/components/layout/Navbar";

interface FooterProps {
  onActionSelect: (action: NavActionType | "terms" | "privacy" | "contact") => void;
}

/**
 * Site footer with HostelHelp branding, quick links, policy placeholders, and copyright.
 */
export function Footer({ onActionSelect }: FooterProps) {
  return (
    <footer className="border-t border-border bg-[#0f241f] text-emerald-50">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Brand summary */}
          <div className="space-y-4 lg:col-span-1">
            <BrandLogo invert />
            <p className="text-sm leading-relaxed text-emerald-100/80">
              Find your stay. Focus on your future. A student and young-professional
              accommodation discovery platform starting in Surat, Gujarat.
            </p>
            <div className="flex items-center gap-2 text-xs text-emerald-100/75">
              <MapPin className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
              <span>Launching in Surat · Expanding across Gujarat</span>
            </div>
          </div>

          {/* Platform Links */}
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-emerald-200/70">
              Platform
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link
                  href="#top"
                  className="text-emerald-50/85 transition-colors hover:text-white"
                >
                  Home
                </Link>
              </li>
              <li>
                <Link
                  href="#featured-properties"
                  className="text-emerald-50/85 transition-colors hover:text-white"
                >
                  Explore Properties
                </Link>
              </li>
              <li>
                <Link
                  href="#why-hostelhelp"
                  className="text-emerald-50/85 transition-colors hover:text-white"
                >
                  About Us
                </Link>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onActionSelect("list-property")}
                  className="text-emerald-50/85 transition-colors hover:text-white cursor-pointer"
                >
                  List Your Property
                </button>
              </li>
            </ul>
          </div>

          {/* Support & Legal Placeholders */}
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-emerald-200/70">
              Support & Legal
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => onActionSelect("contact")}
                  className="inline-flex items-center gap-1.5 text-emerald-50/85 transition-colors hover:text-white cursor-pointer"
                >
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Contact Us</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onActionSelect("terms")}
                  className="text-emerald-50/85 transition-colors hover:text-white cursor-pointer"
                >
                  Terms of Service (Placeholder)
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onActionSelect("privacy")}
                  className="text-emerald-50/85 transition-colors hover:text-white cursor-pointer"
                >
                  Privacy Policy (Placeholder)
                </button>
              </li>
            </ul>
          </div>

          {/* Social Placeholders */}
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-emerald-200/70">
              Community
            </h2>
            <p className="mt-4 text-sm text-emerald-100/75">
              Official social channels will open ahead of our Surat student launch.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {["Instagram", "LinkedIn", "X / Twitter"].map((network) => (
                <span
                  key={network}
                  className="inline-flex items-center rounded-lg border border-emerald-700/70 bg-emerald-950/50 px-3 py-1.5 text-xs font-medium text-emerald-100/80"
                >
                  {network}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-emerald-800/60 pt-6 text-xs text-emerald-100/70 sm:flex-row sm:items-center">
          <p>© 2026 HostelHelp. All rights reserved.</p>
          <p>
            Phase 1 Foundation Preview · Sample demo listings shown for layout demonstration.
          </p>
        </div>
      </div>
    </footer>
  );
}

