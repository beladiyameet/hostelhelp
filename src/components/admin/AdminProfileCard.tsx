import { LogOut, Mail, ShieldCheck, UserCheck } from "lucide-react";
import { logoutAction } from "@/app/auth/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import type { AuthenticatedUser } from "@/lib/auth/session";

interface AdminProfileCardProps {
  user: AuthenticatedUser;
}

/**
 * Displays authenticated Admin account details and session sign-out control.
 */
export function AdminProfileCard({ user }: AdminProfileCardProps) {
  return (
    <div className="grid min-w-0 gap-4 xl:grid-cols-3">
      <Card className="min-w-0 xl:col-span-2">
        <CardHeader className="pb-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-primary">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-lg font-bold text-foreground">
                  {user.fullName}
                </h2>
                <p className="text-xs text-muted-foreground">
                  Platform Administrator Account
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
              <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{user.isActive ? "Active Session" : "Inactive"}</span>
            </span>
          </div>
        </CardHeader>

        <CardContent>
          <dl className="grid gap-4 rounded-xl border border-border/80 bg-muted/35 p-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Full Name
              </dt>
              <dd className="mt-1 text-sm font-semibold text-foreground">
                {user.fullName}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Public Display Name
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {user.displayName}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Email Address
              </dt>
              <dd className="mt-1 flex items-center gap-1.5 text-sm font-medium text-foreground">
                <Mail className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                <span className="min-w-0 [overflow-wrap:anywhere]">{user.email}</span>
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Account Status
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {user.isActive ? "Active" : "Suspended"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Role
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground uppercase">
                {user.role}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Account ID
              </dt>
              <dd className="mt-1 truncate font-mono text-xs text-muted-foreground">
                {user.id}
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <h2 className="text-base font-bold text-foreground">
            Session &amp; Security
          </h2>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm leading-relaxed text-muted-foreground">
            Admin access is verified server-side against your active PostgreSQL
            profile role on every request and moderation mutation.
          </p>
          <p className="text-xs text-muted-foreground">
            Private property verification evidence URLs expire automatically
            after 5 minutes and are never stored in browser persistence.
          </p>
          <form data-signout="" action={logoutAction}>
            <Button type="submit" variant="outline" className="w-full">
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Logout from Admin Console</span>
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
