import { Suspense } from "react";
import { RolePortalShell } from "@/components/auth/RolePortalShell";
import { requireRole } from "@/lib/auth/session";

async function AdminPortalContent() {
  const user = await requireRole(["admin"], "/admin");

  return (
    <RolePortalShell
      user={user}
      portalTitle="Admin Moderation Console"
      portalSubtitle="Authenticated platform moderator access verified against profiles.role = admin."
      upcomingScope={[
        "Property verification queue and document review decisions.",
        "Listing moderation, report resolution, and city catalog management.",
      ]}
    />
  );
}

export default function AdminPortalPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl px-4 py-12">
          <div className="h-64 animate-pulse rounded-2xl bg-muted/60" />
        </div>
      }
    >
      <AdminPortalContent />
    </Suspense>
  );
}
