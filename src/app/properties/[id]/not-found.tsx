import { ReturnToSearch } from "@/components/discovery/ReturnToSearch";
import Link from "next/link";
import { Building2, Search } from "lucide-react";
import { Suspense } from "react";
import { DiscoveryFooter } from "@/components/discovery/DiscoveryFooter";
import { DiscoveryNavbar } from "@/components/discovery/DiscoveryNavbar";
import { NavbarAuth } from "@/components/layout/NavbarAuth";
import { Button } from "@/components/ui/button";

export default function PropertyNotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <DiscoveryNavbar
        activeRoute="detail"
        desktopAuthSlot={
          <Suspense
            fallback={
              <div className="h-9 w-36 animate-pulse rounded-xl bg-muted" />
            }
          >
            <NavbarAuth layout="desktop" />
          </Suspense>
        }
        mobileAuthSlot={
          <Suspense
            fallback={
              <div className="h-9 w-full animate-pulse rounded-xl bg-muted" />
            }
          >
            <NavbarAuth layout="mobile" />
          </Suspense>
        }
      />

      <main className="flex flex-1 items-center justify-center px-4 py-16">
        <div className="max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-xs">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary text-primary">
            <Building2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-foreground">
            Listing not available
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            This accommodation may not exist, may still be pending review, or
            currently has no available rooms.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button asChild>
              <Link href="/search">
                <Search className="h-4 w-4" aria-hidden="true" />
                <span>Browse Verified Stays</span>
              </Link>
            </Button>
            <Suspense fallback={null}><ReturnToSearch /></Suspense>
            <Button asChild variant="outline">
              <Link href="/">Homepage</Link>
            </Button>
          </div>
        </div>
      </main>

      <DiscoveryFooter />
    </div>
  );
}
