import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SeekerPortalHeader } from "@/components/dashboard/SeekerPortalHeader";
import { ConversationThreadClient } from "@/components/inquiries/ConversationThreadClient";
import { PortalLoadingShell } from "@/components/layout/PortalLoadingShell";
import { requireRole } from "@/lib/auth/session";
import {
  getConversationDetailForParticipant,
  getConversationMessages,
} from "@/lib/inquiries/data";
import { isValidUuid } from "@/lib/inquiries/validation";
import { getSafeInquiryInboxReturn } from "@/lib/inquiries/validation";

export const metadata: Metadata = {
  title: "Conversation | HostelHelp",
  description:
    "Real-time conversation with a verified hostel or PG property owner.",
};

async function SeekerConversationContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const rawSearchParams = await searchParams;
  const backHref = getSafeInquiryInboxReturn(rawSearchParams.returnTo);
  const user = await requireRole(["seeker"], `/dashboard/inquiries/${id}`);

  if (!isValidUuid(id)) {
    notFound();
  }

  const [detail, messagesPage] = await Promise.all([
    getConversationDetailForParticipant(id),
    getConversationMessages(id),
  ]);

  if (!detail || detail.viewerRole !== "seeker") {
    notFound();
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SeekerPortalHeader user={user} activeTab="inquiries" />
      <main className="hh-portal-main-narrow">
        <ConversationThreadClient
          key={detail.id}
          initialDetail={detail}
          initialMessagesPage={messagesPage}
          currentUserId={user.id}
          backHref={backHref}
        />
      </main>
    </div>
  );
}

export default function SeekerConversationPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<PortalLoadingShell variant="detail" />}>
      <SeekerConversationContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
