import Link from "next/link";
import { PlusCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

interface GuestAuthActionsProps {
  layout: "desktop" | "mobile";
}

/**
 * Unauthenticated Login/Register and Owner acquisition actions matching the Navbar layout.
 * Used both as the default guest UI and as the <Suspense> fallback under cacheComponents.
 */
export function GuestAuthActions({ layout }: GuestAuthActionsProps) {
  if (layout === "mobile") {
    return (
      <div className="space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <Button asChild variant="outline">
            <Link href="/login">Login</Link>
          </Button>
          <Button asChild variant="secondary">
            <Link href="/register">Register</Link>
          </Button>
        </div>
        <Button asChild className="w-full">
          <Link href="/owner/properties/new">
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            <span>List Your Property</span>
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="h-10 px-2.5 text-sm">
        <Link href="/login">Login</Link>
      </Button>
      <Button asChild variant="secondary" size="sm" className="h-10 border-transparent bg-decorative-accent text-sm hover:bg-secondary">
        <Link href="/register">Register</Link>
      </Button>
      <Button asChild size="sm" className="h-10 text-sm">
        <Link href="/owner/properties/new" className="whitespace-nowrap">
          <PlusCircle className="h-4 w-4" aria-hidden="true" />
          <span>List Your Property</span>
        </Link>
      </Button>
    </>
  );
}
