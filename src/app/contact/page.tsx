import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  Flag,
  HelpCircle,
  KeyRound,
  LayoutDashboard,
  LifeBuoy,
  LogIn,
  MessageSquare,
  PlusCircle,
  Search,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Wrench,
} from "lucide-react";
import { InfoPageShell } from "@/components/layout/InfoPageShell";
import { ContactSupportForm } from "@/components/support/ContactSupportForm";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getCurrentUser } from "@/lib/auth/session";
import {
  SUPPORT_CATEGORIES,
  SUPPORT_CATEGORY_META,
  type SupportCategory,
} from "@/lib/support/constants";

export const metadata: Metadata = {
  title: "Contact & Support | HostelHelp",
  description:
    "Submit support queries to HostelHelp Support, track admin responses in your portal, and access role-specific support workflows.",
};

const CATEGORY_ICON_MAP: Record<SupportCategory, typeof HelpCircle> = {
  general: HelpCircle,
  account: KeyRound,
  listing_help: Building2,
  verification_question: ShieldCheck,
  technical_issue: Wrench,
  other: LifeBuoy,
};

function SupportHeroBanner({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string;
  title: string;
  description: string;
  actions: React.ReactNode;
}) {
  return (
    <section className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-primary to-brand-strong p-6 text-white shadow-sm sm:p-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-white/10 blur-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-16 right-16 h-40 w-40 rounded-full bg-terracotta/15 blur-2xl"
      />

      <div className="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
        <div className="max-w-2xl space-y-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold text-secondary backdrop-blur-xs">
            <Sparkles className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
            <span>{eyebrow}</span>
          </span>
          <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            {title}
          </h1>
          <p className="text-sm leading-relaxed text-secondary sm:text-base">
            {description}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {actions}
        </div>
      </div>
    </section>
  );
}

function QuickActionLink({
  href,
  icon: Icon,
  title,
  description,
}: {
  href: string;
  icon: typeof LifeBuoy;
  title: string;
  description: string;
}) {
  return (
    <Link
      href={href}
      className="group flex items-start justify-between gap-3 rounded-xl border border-border bg-card p-4 transition-all duration-150 hover:border-primary/45 hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="flex items-start gap-3 min-w-0">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 space-y-0.5">
          <p className="text-sm font-bold text-foreground group-hover:text-primary">
            {title}
          </p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {description}
          </p>
        </div>
      </div>
      <ArrowRight
        className="mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
        aria-hidden="true"
      />
    </Link>
  );
}

async function RoleScopedContactContent() {
  const user = await getCurrentUser();

  // 1. UNAUTHENTICATED GUEST
  if (!user) {
    return (
      <>
        <SupportHeroBanner
          eyebrow="Contact & Support"
          title="How can HostelHelp assist you?"
          description="Sign in as a Stay Seeker or Property Owner to submit general support queries, track admin replies in your portal, or list your hostel or PG across Gujarat."
          actions={
            <>
              <Button
                asChild
                size="sm"
                className="bg-card text-primary hover:bg-muted active:bg-secondary"
              >
                <Link href="/login?next=%2Fcontact">
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  <span>Sign In</span>
                </Link>
              </Button>
              <Button
                asChild
                size="sm"
                variant="outline"
                className="border-secondary bg-white/10 text-white hover:bg-brand-secondary hover:text-white active:bg-primary-hover"
              >
                <Link href="/register">
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  <span>Register</span>
                </Link>
              </Button>
              <Button
                asChild
                size="sm"
                variant="outline"
                className="border-warm-accent bg-warm-accent text-foreground hover:bg-accent-hover hover:text-foreground active:bg-accent-pressed"
              >
                <Link href="/owner/properties/new">
                  <PlusCircle className="h-4 w-4" aria-hidden="true" />
                  <span>List Your Property</span>
                </Link>
              </Button>
            </>
          }
        />

        <Card>
          <CardContent className="space-y-4 p-5 sm:p-6">
            <div className="space-y-1">
              <h2 className="text-base font-bold text-foreground">
                Support Categories We Cover
              </h2>
              <p className="text-xs text-muted-foreground sm:text-sm">
                Sign in to create a tracked support conversation for any of the
                topics below.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {SUPPORT_CATEGORIES.map((cat) => {
                const meta = SUPPORT_CATEGORY_META[cat];
                const Icon = CATEGORY_ICON_MAP[cat];
                return (
                  <div
                    key={cat}
                    className="flex items-start gap-3 rounded-xl border border-border/80 bg-muted/30 p-3.5"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="space-y-0.5">
                      <p className="text-sm font-semibold text-foreground">
                        {meta.label}
                      </p>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        {meta.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <section aria-label="Helpful Links" className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Explore HostelHelp
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <QuickActionLink
              href="/search"
              icon={Search}
              title="Browse Verified Stays"
              description="Discover verified hostels, PGs, and student rooms across Gujarat."
            />
            <QuickActionLink
              href="/owner/properties/new"
              icon={Building2}
              title="List Your Property"
              description="Register as a Property Owner to publish and verify your accommodation."
            />
          </div>
        </section>
      </>
    );
  }

  // 2. AUTHENTICATED ADMIN
  if (user.role === "admin") {
    return (
      <SupportHeroBanner
        eyebrow="Administrator Support"
        title={`Signed in as ${user.displayName}`}
        description="Administrators manage incoming Stay Seeker and Property Owner queries, reply in-thread, and track Open, In Progress, and Resolved statuses from the Admin console."
        actions={
          <>
            <Button
              asChild
              size="sm"
              className="bg-card text-primary hover:bg-muted active:bg-secondary"
            >
              <Link href="/admin/support">
                <LifeBuoy className="h-4 w-4" aria-hidden="true" />
                <span>Admin Support Management</span>
              </Link>
            </Button>
            <Button
              asChild
              size="sm"
              variant="outline"
              className="border-secondary bg-white/10 text-white hover:bg-brand-secondary hover:text-white active:bg-primary-hover"
            >
              <Link href="/admin">
                <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                <span>Admin Overview</span>
              </Link>
            </Button>
          </>
        }
      />
    );
  }

  // 3. AUTHENTICATED STAY SEEKER
  if (user.role === "seeker") {
    return (
      <>
        <SupportHeroBanner
          eyebrow="Stay Seeker Support"
          title={`Hi ${user.displayName}, how can we help?`}
          description="Send a support message to the HostelHelp team for account help, technical questions, or platform guidance, and follow all replies in your portal."
          actions={
            <>
              <Button
                asChild
                size="sm"
                className="bg-card text-primary hover:bg-muted active:bg-secondary"
              >
                <a href="#support-request-form">
                  <LifeBuoy className="h-4 w-4" aria-hidden="true" />
                  <span>Submit Support Request</span>
                </a>
              </Button>
              <Button
                asChild
                size="sm"
                variant="outline"
                className="border-secondary bg-white/10 text-white hover:bg-brand-secondary hover:text-white active:bg-primary-hover"
              >
                <Link href="/dashboard/support">
                  <MessageSquare className="h-4 w-4" aria-hidden="true" />
                  <span>My Support Requests</span>
                </Link>
              </Button>
            </>
          }
        />

        <ContactSupportForm
          senderRole="seeker"
          displayName={user.displayName}
          email={user.email}
          mySupportHref="/dashboard/support"
        />

        <section aria-label="Seeker Support Quick Links" className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Seeker Quick Links
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <QuickActionLink
              href="/search"
              icon={Flag}
              title="Report a Listing"
              description="Flag inaccurate pricing or safety concerns directly from any property page."
            />
            <QuickActionLink
              href="/dashboard/inquiries"
              icon={MessageSquare}
              title="My Inquiries"
              description="Check room availability or visit replies from property hosts."
            />
            <QuickActionLink
              href="/dashboard/support"
              icon={LifeBuoy}
              title="My Support Requests"
              description="View replies from HostelHelp Support or reopen resolved tickets."
            />
          </div>
        </section>
      </>
    );
  }

  // 4. AUTHENTICATED PROPERTY OWNER
  const ownerDisplayName = user.hostDisplayName ?? user.displayName;
  return (
    <>
      <SupportHeroBanner
        eyebrow="Property Owner Support"
        title={`Hi ${ownerDisplayName}, need host support?`}
        description="Get direct help from HostelHelp Support on property listings, room setup, or verification reviews, and track every response in your Owner Portal."
        actions={
          <>
            <Button
              asChild
              size="sm"
              className="bg-card text-primary hover:bg-muted active:bg-secondary"
            >
              <a href="#support-request-form">
                <LifeBuoy className="h-4 w-4" aria-hidden="true" />
                <span>Submit Support Request</span>
              </a>
            </Button>
            <Button
              asChild
              size="sm"
              variant="outline"
              className="border-secondary bg-white/10 text-white hover:bg-brand-secondary hover:text-white active:bg-primary-hover"
            >
              <Link href="/owner/support">
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
                <span>My Support Requests</span>
              </Link>
            </Button>
          </>
        }
      />

      <ContactSupportForm
        senderRole="owner"
        displayName={ownerDisplayName}
        email={user.email}
        mySupportHref="/owner/support"
      />

      <section aria-label="Owner Support Quick Links" className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Owner Quick Links
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <QuickActionLink
            href="/owner/properties"
            icon={Building2}
            title="Manage Properties"
            description="Update property details, rooms, pricing, photos, and availability."
          />
          <QuickActionLink
            href="/owner"
            icon={ShieldCheck}
            title="Verification Assistance"
            description="Review checklist status, verification notes, and resubmissions."
          />
          <QuickActionLink
            href="/owner/inquiries"
            icon={MessageSquare}
            title="Owner Inbox"
            description="Reply to stay inquiries and visit requests from Seekers."
          />
          <QuickActionLink
            href="/owner/support"
            icon={LifeBuoy}
            title="My Support Requests"
            description="Track admin replies and continue open support conversations."
          />
        </div>
      </section>
    </>
  );
}

export default function ContactPage() {
  return (
    <InfoPageShell
      badge="Contact & Support"
      title="Contact HostelHelp"
      subtitle="Submit a support request to the HostelHelp team and track responses in your portal."
      hideHeader
    >
      <Suspense
        fallback={
          <div className="space-y-6">
            <div className="h-44 animate-pulse rounded-2xl bg-muted" />
            <div className="h-80 animate-pulse rounded-2xl border border-border bg-card" />
          </div>
        }
      >
        <RoleScopedContactContent />
      </Suspense>
    </InfoPageShell>
  );
}
