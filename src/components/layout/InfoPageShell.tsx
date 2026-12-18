import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Footer } from "@/components/layout/Footer";
import { GuestAuthActions } from "@/components/layout/GuestAuthActions";
import { Navbar } from "@/components/layout/Navbar";
import { NavbarAuth } from "@/components/layout/NavbarAuth";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface InfoPageShellProps {
  badge: string;
  title: string;
  subtitle: string;
  hideHeader?: boolean;
  children: React.ReactNode;
}

/**
 * Shared layout shell for HostelHelp informational routes (/contact, /terms, /privacy).
 */
export function InfoPageShell({
  badge,
  title,
  subtitle,
  hideHeader = false,
  children,
}: InfoPageShellProps) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Navbar
        desktopAuthSlot={
          <Suspense fallback={<GuestAuthActions layout="desktop" />}>
            <NavbarAuth layout="desktop" />
          </Suspense>
        }
        mobileAuthSlot={
          <Suspense fallback={<GuestAuthActions layout="mobile" />}>
            <NavbarAuth layout="mobile" />
          </Suspense>
        }
      />

      <main
        className={cn(
          "mx-auto min-w-0 w-full flex-1 px-4 sm:px-6 lg:px-8",
          hideHeader ? "max-w-5xl py-6 sm:py-8" : "max-w-4xl py-10 sm:py-14"
        )}
      >
        <div className={hideHeader ? "mb-4" : "mb-6"}>
          <Button asChild variant="ghost" size="sm">
            <Link href="/">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Home</span>
            </Link>
          </Button>
        </div>

        {!hideHeader ? (
          <header className="border-b border-border/80 pb-6">
            <span className="inline-flex items-center rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground">
              {badge}
            </span>
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
              {title}
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground sm:text-base">
              {subtitle}
            </p>
          </header>
        ) : null}

        <div className={hideHeader ? "space-y-6" : "mt-8 space-y-6"}>
          {children}
        </div>
      </main>

      <Footer />
    </div>
  );
}
