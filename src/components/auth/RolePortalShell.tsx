import Link from "next/link";
import { ArrowLeft, LogOut, ShieldCheck } from "lucide-react";
import { logoutAction } from "@/app/auth/actions";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { Button } from "@/components/ui/button";
import type { AuthenticatedUser } from "@/lib/auth/session";

interface RolePortalShellProps {
  user: AuthenticatedUser;
  portalTitle: string;
  portalSubtitle: string;
  upcomingScope: string[];
}

const ROLE_LABELS: Record<AuthenticatedUser["role"], string> = {
  seeker: "Stay Seeker",
  owner: "Property Owner",
  admin: "Platform Admin",
};

/**
 * Shared server-verified portal shell for /dashboard, /owner, and /admin.
 */
export function RolePortalShell({
  user,
  portalTitle,
  portalSubtitle,
  upcomingScope,
}: RolePortalShellProps) {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="border-b border-border/80 bg-card/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <BrandLogo />
          <div className="flex items-center gap-3">
            <Button asChild variant="outline" size="sm">
              <Link href="/">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Homepage</span>
              </Link>
            </Button>
            <form data-signout="" action={logoutAction}>
              <Button type="submit" variant="ghost" size="sm">
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Sign Out</span>
              </Button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground">
              <ShieldCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>{ROLE_LABELS[user.role]}</span>
            </span>
            <span className="text-xs font-mono text-muted-foreground">
              Verified Server Session
            </span>
          </div>

          <h1 className="mt-4 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {portalTitle}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">
            {portalSubtitle}
          </p>

          <dl className="mt-6 grid gap-4 rounded-xl border border-border/80 bg-muted/40 p-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Signed In As
              </dt>
              <dd className="mt-1 text-sm font-semibold text-foreground">
                {user.fullName}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Email
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {user.email}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Account Role
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {ROLE_LABELS[user.role]}
                {user.userType
                  ? ` (${user.userType === "student" ? "Student" : "Working Professional"})`
                  : ""}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {user.role === "owner" ? "Host Brand" : "Public Display Name"}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {user.role === "owner"
                  ? user.hostDisplayName ?? "Not set yet"
                  : user.displayName}
              </dd>
            </div>
          </dl>

          <div className="mt-6 rounded-xl bg-secondary/60 p-4">
            <h2 className="text-sm font-semibold text-foreground">
              Scheduled for Upcoming Feature Phases
            </h2>
            <ul className="mt-2.5 space-y-1.5 text-sm text-muted-foreground">
              {upcomingScope.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span
                    className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </main>
    </div>
  );
}
