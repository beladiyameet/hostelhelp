import { Suspense } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import {
  UserDirectoryView,
  type UserActiveFilter,
} from "@/components/admin/UserDirectoryView";
import {
  USER_ACCOUNT_ROLES,
  type UserAccountRole,
} from "@/lib/admin/constants";
import { getAdminOverviewStats, getAdminUserDirectory } from "@/lib/admin/data";
import { getAdminSidebarBadges } from "@/lib/admin/format";
import { sanitizeAdminSearchTerm } from "@/lib/admin/validation";
import { requireRole } from "@/lib/auth/session";

interface AdminUsersPageProps {
  searchParams: Promise<{
    page?: string;
    search?: string;
    role?: string;
    status?: string;
    ownerVerified?: string;
  }>;
}

function parseRoleParam(raw?: string): UserAccountRole | "all" {
  if (raw && (USER_ACCOUNT_ROLES as readonly string[]).includes(raw)) {
    return raw as UserAccountRole;
  }
  return "all";
}

function parseActiveStatusParam(raw?: string): UserActiveFilter {
  if (raw === "active") return "active";
  if (raw === "suspended") return "suspended";
  if (raw === "deleted") return "deleted";
  return "all";
}

async function AdminUsersContent({ searchParams }: AdminUsersPageProps) {
  const user = await requireRole(["admin"], "/admin/users");
  const params = await searchParams;

  const page = Number.parseInt(params.page ?? "1", 10);
  const search = sanitizeAdminSearchTerm(params.search);
  const role = parseRoleParam(params.role);
  const status = parseActiveStatusParam(params.status);
  const ownerVerified =
    params.ownerVerified === "verified" ||
    params.ownerVerified === "standard"
      ? params.ownerVerified
      : "all";
  const isActive =
    status === "active"
      ? true
      : status === "suspended"
        ? false
        : null;

  const [directoryResult, stats] = await Promise.all([
    getAdminUserDirectory({
      page: Number.isFinite(page) && page >= 1 ? page : 1,
      role,
      isActive,
      deleted:
        status === "deleted" ? true : status === "all" ? null : false,
      isVerifiedOwner:
        ownerVerified === "verified"
          ? true
          : ownerVerified === "standard"
            ? false
            : null,
      search,
    }),
    getAdminOverviewStats({ lite: true }),
  ]);

  return (
    <AdminShell
      user={user}
      activeNav="users"
      title="User Management"
      description="Find seeker, owner and administrator accounts. View account details and status."
      badges={getAdminSidebarBadges(stats)}
    >
      <UserDirectoryView
        result={directoryResult}
        filters={{ search, role, status, ownerVerified }}
        currentAdminId={user.id}
      />
    </AdminShell>
  );
}

export default function AdminUsersPage(props: AdminUsersPageProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background p-6 lg:pl-72">
          <div className="mx-auto max-w-7xl space-y-6">
            <div className="h-20 animate-pulse rounded-2xl border border-border bg-card" />
            <div className="h-64 animate-pulse rounded-2xl border border-border bg-card" />
          </div>
        </div>
      }
    >
      <AdminUsersContent searchParams={props.searchParams} />
    </Suspense>
  );
}
