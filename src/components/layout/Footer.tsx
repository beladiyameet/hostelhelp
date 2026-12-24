import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { ArrowUpRight, Mail, MapPin } from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";
import {
  getSocialSectionCopy,
  resolveFooterSocialProfiles,
  type SocialPlatform,
} from "@/lib/social-links";

const links = [
  { label: "Home", href: "/" },
  { label: "Explore Stays", href: "/search" },
  { label: "About Us", href: "/#why-hostelhelp" },
  { label: "Contact Us", href: "/contact" },
  { label: "List Your Property", href: "/owner/properties/new" },
];

const cities = [
  { label: "Surat", slug: "surat" },
  { label: "Ahmedabad", slug: "ahmedabad" },
  { label: "Vadodara", slug: "vadodara" },
  { label: "Rajkot", slug: "rajkot" },
  { label: "Gandhinagar", slug: "gandhinagar" },
];

function SocialIcon({ platform }: { platform: SocialPlatform }) {
  switch (platform) {
    case "instagram":
      return (
        <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.5" cy="6.5" r="0.9" fill="currentColor" stroke="none" />
        </svg>
      );
    case "linkedin":
      return (
        <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z" />
          <rect width="4" height="12" x="2" y="9" />
          <circle cx="4" cy="4" r="2" />
        </svg>
      );
    case "facebook":
      return (
        <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
        </svg>
      );
    case "youtube":
      return (
        <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect width="20" height="14" x="2" y="5" rx="4" />
          <polygon points="10 9.5 15.5 12 10 14.5 10 9.5" fill="currentColor" stroke="none" />
        </svg>
      );
  }
}

const supportEmail = "hostelhelp.support@gmail.com";
const focusClass = "motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-brand-strong";
const linkClass = "inline-flex min-h-9 max-w-full items-center gap-1.5 rounded-sm py-1 text-sm leading-5 text-secondary hover:text-white " + focusClass;

async function Copyright() {
  await connection();
  return <p>© {new Date().getUTCFullYear()} HostelHelp. All rights reserved.</p>;
}

export function Footer({ discovery = false }: { discovery?: boolean }) {
  const profiles = resolveFooterSocialProfiles();
  const socialCopy = getSocialSectionCopy(profiles);

  return (
    <footer className="border-t border-brand-secondary bg-brand-strong text-secondary">
      <div className="hh-shell-container py-7 sm:py-9">
        <div className="grid gap-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-8 xl:gap-12">
          <div className="min-w-0 space-y-3">
            <BrandLogo invert />
            <p className="text-sm font-semibold text-white">Find your stay. Focus on your future.</p>
            <p className="max-w-sm text-sm leading-6">
              {discovery
                ? "Verified student hostels, PGs, and rooms across Gujarat with transparent monthly rent, room options, and campus proximity."
                : "Find a hostel that feels like home. Helping students and working professionals discover hostels, PGs, and rental rooms across Gujarat."}
            </p>
            <div className="inline-flex max-w-full items-center gap-2 rounded-lg bg-white/8 px-3 py-1.5 text-xs font-medium">
              <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
              <span>Launching in Surat · Expanding across Gujarat</span>
            </div>
          </div>

          <nav aria-label="Explore HostelHelp" className="grid min-w-0 grid-cols-2 gap-x-4 sm:gap-x-6">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-white">Explore HostelHelp</h2>
              <ul className="mt-1.5">
                {links.map(({ href, label }) => (
                  <li key={href}><Link href={href} className={linkClass}>{label}</Link></li>
                ))}
              </ul>
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-white">Popular Cities</h2>
              <ul className="mt-1.5">
                {cities.map(({ label, slug }) => (
                  <li key={slug}><Link href={"/search?city=" + slug} className={linkClass}>{label}</Link></li>
                ))}
              </ul>
              <Link href="/#popular-cities" className={linkClass}>
                <span>Explore Gujarat cities</span>
                <ArrowUpRight className="size-3.5 shrink-0" aria-hidden="true" />
              </Link>
            </div>
          </nav>

          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-white">Support &amp; Connect</h2>
            <a href={"mailto:" + supportEmail} className={"mt-1.5 " + linkClass}>
              <Mail className="size-4 shrink-0" aria-hidden="true" />
              <span className="min-w-0 wrap-anywhere">{supportEmail}</span>
            </a>
            <div className="mt-4">
              <h3 className="text-sm font-semibold text-white">{socialCopy.heading}</h3>
              <ul className="mt-2 flex flex-wrap gap-2">
                {profiles.map(({ platform, label, href, isOfficial }) => {
                  const accessibleLabel = isOfficial
                    ? `Follow HostelHelp on ${label}`
                    : `Visit ${label} (official HostelHelp profile coming soon)`;
                  return (
                    <li key={platform}>
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={accessibleLabel}
                        title={accessibleLabel}
                        className={
                          "inline-flex size-10 items-center justify-center rounded-lg border border-white/20 text-secondary hover:bg-white/10 hover:text-white active:scale-95 active:bg-white/15 motion-safe:transition " +
                          focusClass
                        }
                      >
                        <SocialIcon platform={platform} />
                      </a>
                    </li>
                  );
                })}
              </ul>
              {socialCopy.note && (
                <p className="mt-2 text-xs leading-5 text-secondary/80">{socialCopy.note}</p>
              )}
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2 border-t border-brand-secondary/75 pt-4 text-xs leading-5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <div>
            <Suspense fallback={<p>© HostelHelp. All rights reserved.</p>}><Copyright /></Suspense>
            <p>{discovery ? "HostelHelp Gujarat · Verified student accommodation discovery" : "Verified hostels, PGs, and student rentals across Gujarat."}</p>
          </div>
          <nav aria-label="Legal" className="flex flex-wrap gap-x-4">
            <Link href="/terms" className={linkClass}>Terms and Conditions</Link>
            <Link href="/privacy" className={linkClass}>Privacy Policy</Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
