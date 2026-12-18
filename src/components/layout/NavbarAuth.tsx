import Link from "next/link";
import { ChevronDown, LayoutDashboard, LogOut, PlusCircle } from "lucide-react";
import { logoutAction } from "@/app/auth/actions";
import { NavbarAccountDisclosure } from "@/components/layout/NavbarAccountDisclosure";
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
 * Server component rendering role-appropriate portal/logout controls behind <Suspense>,
 * showing List Your Property only to Guests and Property Owners.
 */
export async function NavbarAuth({ layout }: NavbarAuthProps) {
  const user = await getCurrentUser();

  if (!user) {
    return <GuestAuthActions layout={layout} />;
  }

  const portalHref = getDashboardPathForRole(user.role);
  const portalLabel = PORTAL_LABELS[user.role];
  const canListProperty = user.role === "owner";

  if (layout === "mobile") {
    return (
      <div className="space-y-2">
        <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2">
          <Button asChild variant="outline">
            <Link href={portalHref}>
              <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
              <span>{portalLabel}</span>
            </Link>
          </Button>
          <form data-signout="" action={logoutAction} className="w-full">
            <Button type="submit" variant="secondary" className="w-full">
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Sign Out</span>
            </Button>
          </form>
        </div>
        {canListProperty ? (
          <Button asChild className="w-full">
            <Link href="/owner/properties/new">
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              <span>List Your Property</span>
            </Link>
          </Button>
        ) : null}
      </div>
    );
  }

  const initials = user.displayName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((name) => Array.from(name)[0])
    .join("")
    .toLocaleUpperCase() || "U";
  const accountAction =
    "flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-semibold text-foreground hover:bg-info focus-visible:hh-keyboard-focus";

  return (
    <NavbarAccountDisclosure
      trigger={
        <>
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-info text-xs font-bold text-brand-strong" aria-hidden="true">
              {initials}
            </span>
            <span className="sr-only">Account for </span>
            <span className="truncate text-sm font-semibold">{user.displayName}</span>
            <span className="rounded-sm bg-info px-1.5 py-0.5 text-[10px] font-bold text-brand-strong uppercase">
              {user.role}
            </span>
            <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        </>
      }
    >
      <Link href={portalHref} className={accountAction}>
        <LayoutDashboard className="size-4 shrink-0 text-primary" aria-hidden="true" />
        {portalLabel}
      </Link>
      {canListProperty ? (
        <Link href="/owner/properties/new" className={accountAction}>
          <PlusCircle className="size-4 shrink-0 text-primary" aria-hidden="true" />
          List Your Property
        </Link>
      ) : null}
      <form data-signout="" action={logoutAction} className="mt-1 border-t border-border pt-1">
        <button type="submit" className={accountAction + " cursor-pointer"}>
          <LogOut className="size-4 shrink-0 text-primary" aria-hidden="true" />
          Sign Out
        </button>
      </form>
    </NavbarAccountDisclosure>
  );
}
