import { Suspense } from "react";
import Link from "next/link";
import AdminSupportNotFound from "./not-found";
import { ArrowLeft, Mail, Phone, ShieldCheck, User } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminAccountActiveBadge } from "@/components/admin/AdminStatusBadge";
import { AdminSupportStatusControls } from "@/components/admin/AdminSupportStatusControls";
import { FormattedTimestamp } from "@/components/inquiries/FormattedTimestamp";
import { SupportMessageComposer } from "@/components/support/SupportMessageComposer";
import {
  SupportCategoryBadge,
  SupportSenderRoleBadge,
  SupportStatusBadge,
} from "@/components/support/SupportStatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { getAdminOverviewStats } from "@/lib/admin/data";
import {
  formatAdminDateTime,
  getAdminSidebarBadges,
  sanitizeAdminReturnPath,
} from "@/lib/admin/format";
import { requireRole } from "@/lib/auth/session";
import { getAdminSupportTicketDetail } from "@/lib/support/data";
import { cn } from "@/lib/utils";

interface AdminSupportDetailPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ returnTo?: string }>;
}

async function AdminSupportDetailContent({
  params,
  searchParams,
}: AdminSupportDetailPageProps) {
  const { id } = await params;
  const { returnTo } = await searchParams;
  const user = await requireRole(["admin"], `/admin/support/${id}`);

  const [detail, stats] = await Promise.all([
    getAdminSupportTicketDetail(id),
    getAdminOverviewStats({ lite: true }),
  ]);

  if (!detail) {
    return <AdminSupportNotFound />;
  }

  const backHref = sanitizeAdminReturnPath(returnTo, "/admin/support");

  return (
    <AdminShell
      user={user}
      activeNav="support"
      title={detail.subject}
      description={`Submitted on ${formatAdminDateTime(detail.createdAt)} · ${detail.senderName}`}
      badges={getAdminSidebarBadges(stats)}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href={backHref}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Support</span>
            </Link>
          </Button>
          <Button asChild variant="secondary" size="sm">
            <Link
              href={`/admin/users/${detail.senderId}?returnTo=${encodeURIComponent(
                `/admin/support/${detail.id}`
              )}`}
            >
              <User className="h-4 w-4" aria-hidden="true" />
              <span>Inspect User</span>
            </Link>
          </Button>
        </div>
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        <SupportStatusBadge status={detail.status} />
        <SupportSenderRoleBadge role={detail.senderRole} />
        <SupportCategoryBadge category={detail.category} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader className="border-b border-border/70 pb-4">
              <h2 className="text-base font-bold text-foreground">
                Conversation History ({detail.messages.length})
              </h2>
            </CardHeader>
            <CardContent className="space-y-6 p-5 sm:p-6">
              <div className="space-y-4">
                {detail.messages.map((msg) => {
                  const isAdmin = msg.senderRole === "admin";
                  return (
                    <div
                      key={msg.id}
                      className={cn(
                        "rounded-2xl border p-4",
                        isAdmin
                          ? "border-primary/25 bg-secondary/40"
                          : "border-border bg-background"
                      )}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-foreground">
                          {isAdmin ? (
                            <ShieldCheck
                              className="h-4 w-4 text-primary"
                              aria-hidden="true"
                            />
                          ) : (
                            <User
                              className="h-4 w-4 text-muted-foreground"
                              aria-hidden="true"
                            />
                          )}
                          <span>{msg.senderLabel}</span>
                        </span>
                        <span className="text-xs text-muted-foreground">
                          <FormattedTimestamp value={msg.createdAt} />
                        </span>
                      </div>
                      <p className="mt-2.5 whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                        {msg.body}
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="border-t border-border/70 pt-5">
                <SupportMessageComposer
                  ticketId={detail.id}
                  ticketStatus={detail.status}
                  viewerRole="admin"
                />
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader className="border-b border-border/70 pb-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                Ticket Status
              </h2>
            </CardHeader>
            <CardContent className="space-y-4 p-5">
              <AdminSupportStatusControls
                ticketId={detail.id}
                currentStatus={detail.status}
              />

              <div className="space-y-1.5 border-t border-border/70 pt-3 text-xs text-muted-foreground">
                <p>
                  Created: <FormattedTimestamp value={detail.createdAt} />
                </p>
                <p>
                  Last activity:{" "}
                  <FormattedTimestamp value={detail.lastMessageAt} />
                </p>
                {detail.resolvedAt ? (
                  <p>
                    Resolved: <FormattedTimestamp value={detail.resolvedAt} />
                    {detail.resolvedByName
                      ? ` by ${detail.resolvedByName}`
                      : ""}
                  </p>
                ) : null}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="border-b border-border/70 pb-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                Sender Profile
              </h2>
            </CardHeader>
            <CardContent className="space-y-3 p-5 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <SupportSenderRoleBadge role={detail.senderRole} />
                <AdminAccountActiveBadge isActive={detail.senderIsActive} />
              </div>

              <div>
                <p className="font-bold text-foreground">{detail.senderName}</p>
                {detail.senderDisplayName !== detail.senderName ? (
                  <p className="text-xs text-muted-foreground">
                    Display name: {detail.senderDisplayName}
                  </p>
                ) : null}
              </div>

              {detail.senderEmail ? (
                <p className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="break-all">{detail.senderEmail}</span>
                </p>
              ) : null}

              {detail.senderPhone ? (
                <p className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{detail.senderPhone}</span>
                </p>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </div>
    </AdminShell>
  );
}

export default function AdminSupportDetailPage(
  props: AdminSupportDetailPageProps
) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background p-6 lg:pl-72">
          <div className="mx-auto max-w-7xl space-y-6">
            <div className="h-20 animate-pulse rounded-2xl border border-border bg-card" />
            <div className="h-96 animate-pulse rounded-2xl border border-border bg-card" />
          </div>
        </div>
      }
    >
      <AdminSupportDetailContent
        params={props.params}
        searchParams={props.searchParams}
      />
    </Suspense>
  );
}
