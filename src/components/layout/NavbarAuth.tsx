import Link from "next/link";
import { LayoutDashboard, LogOut } from "lucide-react";
import { logoutAction } from "@/app/auth/actions";
import { GuestAuthActions } from "@/components/layout/GuestAuthActions";
import { Button } from "@/components/ui/button";
import {
  getCurrentUser,
  getDashboardPathForRole,
} from "@/lib/auth/session";

interface NavbarAuthProps {
  layout: "desktop" | "mobile";
}

const PORTAL_LABELS = {
  seeker: "Dashboard",
  owner: "Owner Portal",
  admin: "Admin Console",
} as const;

/**
 * Server component rendering authenticated portal/logout controls behind <Suspense>,
 * or guest Login/Register links when unauthenticated.
 */
export async function NavbarAuth({ layout }: NavbarAuthProps) {
  const user = await getCurrentUser();

  if (!user) {
    return <GuestAuthActions layout={layout} />;
  }

  const portalHref = getDashboardPathForRole(user.role);
  const portalLabel = PORTAL_LABELS[user.role];

  if (layout === "mobile") {
    return (
      <div className="grid grid-cols-2 gap-2">
        <Button asChild variant="outline">
          <Link href={portalHref}>
            <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
            <span>{portalLabel}</span>
          </Link>
        </Button>
        <form action={logoutAction} className="w-full">
          <Button type="submit" variant="secondary" className="w-full">
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Sign Out</span>
          </Button>
        </form>
      </div>
    );
  }

  return (
    <>
      <Button asChild variant="outline" size="sm">
        <Link href={portalHref}>
          <LayoutDashboard className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="max-w-[110px] truncate">{user.displayName}</span>
          <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-semibold uppercase text-secondary-foreground">
            {user.role}
          </span>
        </Link>
      </Button>
      <form action={logoutAction}>
        <Button type="submit" variant="ghost" size="sm">
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Sign Out</span>
        </Button>
      </form>
    </>
  );
}
