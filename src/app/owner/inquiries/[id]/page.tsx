import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ConversationThreadClient } from "@/components/inquiries/ConversationThreadClient";
import { OwnerPortalHeader } from "@/components/owner/OwnerPortalHeader";
import { requireRole } from "@/lib/auth/session";
import {
  getConversationDetailForParticipant,
  getConversationMessages,
} from "@/lib/inquiries/data";
import { isValidUuid } from "@/lib/inquiries/validation";

export const metadata: Metadata = {
  title: "Owner Conversation | HostelHelp",
  description:
    "Manage inquiry status and chat with prospective residents in real time.",
};

async function OwnerConversationContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, user] = await Promise.all([
    params,
    requireRole(["owner"], "/owner/inquiries"),
  ]);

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
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <ConversationThreadClient
          key={detail.id}
          initialDetail={detail}
          initialMessagesPage={messagesPage}
          currentUserId={user.id}
          backHref="/owner/inquiries"
        />
      </main>
    </div>
  );
}

export default function OwnerConversationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl space-y-6 px-4 py-12 sm:px-6 lg:px-8">
          <div className="h-32 animate-pulse rounded-2xl border border-border bg-card" />
          <div className="h-96 animate-pulse rounded-2xl border border-border bg-card" />
        </div>
      }
    >
      <OwnerConversationContent params={params} />
    </Suspense>
  );
}
