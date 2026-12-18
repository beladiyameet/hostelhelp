import { Suspense } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminSupportDirectoryView } from "@/components/admin/AdminSupportDirectoryView";
import { getAdminOverviewStats } from "@/lib/admin/data";
import { getAdminSidebarBadges } from "@/lib/admin/format";
import { sanitizeAdminSearchTerm } from "@/lib/admin/validation";
import { requireRole } from "@/lib/auth/session";
import {
  SUPPORT_TICKET_STATUSES,
  type SupportSenderRole,
  type SupportTicketStatus,
} from "@/lib/support/constants";
import { getAdminSupportTickets } from "@/lib/support/data";

interface AdminSupportPageProps {
  searchParams: Promise<{
    page?: string;
    search?: string;
    status?: string;
    senderRole?: string;
    fromDate?: string;
    toDate?: string;
    sort?: string;
  }>;
}

function parseSupportStatusParam(raw?: string): SupportTicketStatus | "all" {
  if (raw && (SUPPORT_TICKET_STATUSES as readonly string[]).includes(raw)) {
    return raw as SupportTicketStatus;
  }
  return "all";
}

function parseSenderRoleParam(raw?: string): SupportSenderRole | "all" {
  if (raw === "seeker" || raw === "owner") {
    return raw;
  }
  return "all";
}

async function AdminSupportContent({ searchParams }: AdminSupportPageProps) {
  const user = await requireRole(["admin"], "/admin/support");
  const params = await searchParams;

  const page = Number.parseInt(params.page ?? "1", 10);
  const search = sanitizeAdminSearchTerm(params.search);
  const status = parseSupportStatusParam(params.status);
  const senderRole = parseSenderRoleParam(params.senderRole);
  const sort = params.sort === "oldest" ? "oldest" : "recent";

  const [supportResult, stats] = await Promise.all([
    getAdminSupportTickets({
      page: Number.isFinite(page) && page >= 1 ? page : 1,
      status,
      senderRole,
      search,
      fromDate: params.fromDate,
      toDate: params.toDate,
      sort,
    }),
    getAdminOverviewStats({ lite: true }),
  ]);

  return (
    <AdminShell
      user={user}
      activeNav="support"
      title="Support Queries"
      description="Review Contact Us submissions from Stay Seekers and Property Owners, respond in-thread, and track resolution status."
      badges={getAdminSidebarBadges(stats)}
    >
      <AdminSupportDirectoryView
        result={supportResult}
        filters={{
          search,
          status,
          senderRole,
          fromDate: params.fromDate ?? "",
          toDate: params.toDate ?? "",
          sort,
        }}
      />
    </AdminShell>
  );
}

export default function AdminSupportPage(props: AdminSupportPageProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background p-6 lg:pl-72">
          <div className="mx-auto max-w-7xl space-y-6">
            <div className="h-20 animate-pulse rounded-2xl border border-border bg-card" />
            <div className="h-14 animate-pulse rounded-2xl border border-border bg-card" />
            <div className="h-64 animate-pulse rounded-2xl border border-border bg-card" />
          </div>
        </div>
      }
    >
      <AdminSupportContent searchParams={props.searchParams} />
    </Suspense>
  );
}
