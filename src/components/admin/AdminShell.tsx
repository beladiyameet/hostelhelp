import type { AuthenticatedUser } from "@/lib/auth/session";
import {
  AdminSidebarNav,
  type AdminNavBadges,
  type AdminNavKey,
} from "@/components/admin/AdminSidebarNav";

interface AdminShellProps {
  user: AuthenticatedUser;
  activeNav: AdminNavKey;
  title: string;
  description?: string;
  actions?: React.ReactNode;
  badges?: AdminNavBadges;
  children: React.ReactNode;
}

/**
 * Shared layout shell for all authenticated Admin routes.
 */
export function AdminShell({
  user,
  activeNav,
  title,
  description,
  actions,
  badges,
  children,
}: AdminShellProps) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <AdminSidebarNav
        activeNav={activeNav}
        adminName={user.fullName}
        adminEmail={user.email}
        badges={badges}
      />

      <div className="lg:pl-64">
        <main className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="flex flex-col justify-between gap-4 border-b border-border/80 pb-5 sm:flex-row sm:items-end">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                Admin Moderation Console
              </p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                {title}
              </h1>
              {description ? (
                <p className="mt-1.5 text-sm text-muted-foreground">
                  {description}
                </p>
              ) : null}
            </div>
            {actions ? (
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                {actions}
              </div>
            ) : null}
          </div>

          {children}
        </main>
      </div>
    </div>
  );
}
