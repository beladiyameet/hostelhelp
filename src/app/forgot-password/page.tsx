import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";
import {
  getCurrentUser,
  resolveRoleRedirectTarget,
} from "@/lib/auth/session";

async function ForgotPasswordContent() {
  const user = await getCurrentUser();
  if (user) {
    redirect(resolveRoleRedirectTarget(undefined, user.role));
  }

  return (
    <AuthShell
      title="Reset your password"
      subtitle="Enter the email address linked to your HostelHelp account and we'll send you a secure recovery link."
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense
      fallback={
        <AuthShell
          title="Reset your password"
          subtitle="Loading recovery form..."
        >
          <div className="h-44 animate-pulse rounded-xl bg-muted/60" />
        </AuthShell>
      }
    >
      <ForgotPasswordContent />
    </Suspense>
  );
}
