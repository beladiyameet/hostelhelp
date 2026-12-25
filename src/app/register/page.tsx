import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { getCurrentUser, getDashboardPathForRole } from "@/lib/auth/session";

async function RegisterPageContent() {
  const user = await getCurrentUser();
  if (user) {
    redirect(getDashboardPathForRole(user.role));
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="Choose an account to find a stay or list a property."
      variant="register"
    >
      <RegisterForm />
    </AuthShell>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <AuthShell
          title="Create your account"
          subtitle="Preparing registration..."
          variant="register"
        >
          <div className="h-64 animate-pulse rounded-xl bg-muted/60" />
        </AuthShell>
      }
    >
      <RegisterPageContent />
    </Suspense>
  );
}
