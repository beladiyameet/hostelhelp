import { Suspense } from "react";
import { AdminProfileCard } from "@/components/admin/AdminProfileCard";
import { AdminShell } from "@/components/admin/AdminShell";
import { requireRole } from "@/lib/auth/session";

async function AdminProfileContent() {
  const user = await requireRole(["admin"], "/admin/profile");

  return (
    <AdminShell
      user={user}
      activeNav="profile"
      title="Admin Profile"
      description="Authenticated administrator account identity and active session controls."
    >
      <AdminProfileCard user={user} />
    </AdminShell>
  );
}

export default function AdminProfilePage() {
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
      <AdminProfileContent />
    </Suspense>
  );
}
