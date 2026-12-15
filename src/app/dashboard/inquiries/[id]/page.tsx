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

export const metadata: Metadata = {
  title: "Conversation | HostelHelp",
  description:
    "Real-time conversation with a verified hostel or PG property owner.",
};

async function SeekerConversationContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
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
      <main className="hh-portal-main">
        <ConversationThreadClient
          key={detail.id}
          initialDetail={detail}
          initialMessagesPage={messagesPage}
          currentUserId={user.id}
          backHref="/dashboard/inquiries"
        />
      </main>
    </div>
  );
}

export default function SeekerConversationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<PortalLoadingShell variant="detail" />}>
      <SeekerConversationContent params={params} />
    </Suspense>
  );
}
