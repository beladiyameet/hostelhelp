import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ConversationThreadClient } from "@/components/inquiries/ConversationThreadClient";
import { PortalLoadingShell } from "@/components/layout/PortalLoadingShell";
import { OwnerPortalHeader } from "@/components/owner/OwnerPortalHeader";
import { requireRole } from "@/lib/auth/session";
import {
  getConversationDetailForParticipant,
  getConversationMessages,
} from "@/lib/inquiries/data";
import {
  getSafeInquiryInboxReturn,
  isValidUuid,
} from "@/lib/inquiries/validation";

export const metadata: Metadata = {
  title: "Owner Conversation | HostelHelp",
  description:
    "Manage inquiry status and chat with prospective residents in real time.",
};

async function OwnerConversationContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const rawSearchParams = await searchParams;
  const backHref = getSafeInquiryInboxReturn(
    rawSearchParams.returnTo,
    "/owner/inquiries"
  );
  const user = await requireRole(["owner"], `/owner/inquiries/${id}`);

  if (!isValidUuid(id)) {
    notFound();
  }

  const [detail, messagesPage] = await Promise.all([
    getConversationDetailForParticipant(id),
    getConversationMessages(id),
  ]);

  if (!detail || detail.viewerRole !== "owner") {
    notFound();
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <OwnerPortalHeader user={user} activeTab="inquiries" />
      <main className="hh-portal-main">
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

export default function OwnerConversationPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<PortalLoadingShell variant="detail" />}>
      <OwnerConversationContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
