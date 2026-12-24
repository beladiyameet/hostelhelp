import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Welcome Back",
};
import { AuthShell } from "@/components/auth/AuthShell";
import { LoginForm } from "@/components/auth/LoginForm";
import {
  getCurrentUser,
  resolveRoleRedirectTarget,
} from "@/lib/auth/session";

async function LoginPageContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const nextRaw = typeof params.next === "string" ? params.next : undefined;
  const errorParam =
    typeof params.error === "string" ? params.error : undefined;
  const messageParam =
    typeof params.message === "string" ? params.message : undefined;

  const user = await getCurrentUser();
  if (user) {
    redirect(resolveRoleRedirectTarget(nextRaw, user.role));
  }

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to continue your HostelHelp journey."
      variant="login"
    >
      <LoginForm
        nextPath={nextRaw}
        initialError={errorParam}
        initialMessage={messageParam}
      />
    </AuthShell>
  );
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <Suspense
      fallback={
        <AuthShell
          title="Welcome back"
          subtitle="Loading authentication..."
        >
          <div className="h-48 animate-pulse rounded-xl bg-muted/60" />
        </AuthShell>
      }
    >
      <LoginPageContent searchParams={searchParams} />
    </Suspense>
  );
}
