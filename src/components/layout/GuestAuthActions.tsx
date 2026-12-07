import Link from "next/link";
import { Button } from "@/components/ui/button";

interface GuestAuthActionsProps {
  layout: "desktop" | "mobile";
}

/**
 * Unauthenticated Login/Register action buttons matching the Navbar layout.
 * Used both as the default guest UI and as the <Suspense> fallback under cacheComponents.
 */
export function GuestAuthActions({ layout }: GuestAuthActionsProps) {
  if (layout === "mobile") {
    return (
      <div className="grid grid-cols-2 gap-2">
        <Button asChild variant="outline">
          <Link href="/login">Login</Link>
        </Button>
        <Button asChild variant="secondary">
          <Link href="/register">Register</Link>
        </Button>
      </div>
    );
  }

  return (
    <>
      <Button asChild variant="ghost" size="sm">
        <Link href="/login">Login</Link>
      </Button>
      <Button asChild variant="outline" size="sm">
        <Link href="/register">Register</Link>
      </Button>
    </>
  );
}
