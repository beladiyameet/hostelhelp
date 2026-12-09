import { Suspense } from "react";
import Link from "next/link";
import { AlertCircle } from "lucide-react";
import { connection } from "next/server";
import { AuthShell } from "@/components/auth/AuthShell";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";

async function ResetPasswordContent() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <AuthShell
        title="Reset link expired or missing"
        subtitle="For your security, password recovery links are temporary and single-use."
      >
        <div className="space-y-4">
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs font-medium text-amber-900"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>
              Your recovery session is missing or has expired. Request a fresh
              password reset email to continue.
            </span>
          </div>

          <Button asChild className="h-11 w-full">
            <Link href="/forgot-password">Request New Reset Link</Link>
          </Button>

          <p className="text-center text-sm text-muted-foreground">
            <Link
              href="/login"
              className="font-semibold text-primary hover:underline"
            >
              Return to sign in
            </Link>
          </p>
        </div>
      </AuthShell>
    );
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_active, deleted_at")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || !profile.is_active || profile.deleted_at !== null) {
    return (
      <AuthShell
        title="Account unavailable"
        subtitle="We could not verify an active HostelHelp profile for this recovery session."
      >
        <div className="space-y-4">
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs font-medium text-red-800"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>
              This account is inactive or suspended. Please contact HostelHelp
              support if you need help regaining access.
            </span>
          </div>

          <Button asChild variant="outline" className="h-11 w-full">
            <Link href="/login">Back to Sign In</Link>
          </Button>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Choose a new password"
      subtitle="Enter a new password for your HostelHelp account below. Once saved, you will sign in with your new password."
    >
      <ResetPasswordForm />
    </AuthShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <AuthShell
          title="Choose a new password"
          subtitle="Verifying your password recovery session..."
        >
          <div className="h-48 animate-pulse rounded-xl bg-muted/60" />
        </AuthShell>
      }
    >
      <ResetPasswordContent />
    </Suspense>
  );
}
