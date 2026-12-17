"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Building2,
  Search,
  ShieldCheck,
  Users,
} from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  variant?: "login" | "register" | "recovery";
}

/**
 * Shared centered card layout for login and registration pages.
 */
export function AuthShell({
  title,
  subtitle,
  children,
  variant = "login",
}: AuthShellProps) {
  const [marketingRole, setMarketingRole] = useState<"seeker" | "owner">("seeker");

  useEffect(() => {
    const handleRoleChange = (event: Event) => {
      const role = (event as CustomEvent<{ role?: "seeker" | "owner" }>).detail?.role;
      if (role === "seeker" || role === "owner") {
        setMarketingRole(role);
      }
    };
    window.addEventListener("hostelhelp-auth-role", handleRoleChange);
    return () => window.removeEventListener("hostelhelp-auth-role", handleRoleChange);
  }, []);

  const isOwnerRegistration =
    variant === "register" && marketingRole === "owner";
  const isRecovery = variant === "recovery";
  const isLogin = variant === "login";

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-border/80 bg-card/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1160px] items-center justify-between px-4 sm:h-14 sm:px-6">
          <BrandLogo />
          <Link
            href="/"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Back to Home</span>
            <span className="sm:hidden">Home</span>
          </Link>
        </div>
      </header>

      <main
        className={`flex flex-1 items-center justify-center px-4 py-3 sm:px-6 sm:py-4 lg:py-3 ${
          variant === "register" ? "[@media(min-width:64rem)_and_(max-height:720px)]:py-2" : ""
        }`}
      >
        <div
          className={`grid w-full overflow-hidden rounded-2xl border border-border bg-card shadow-md ${
            variant === "register"
              ? "max-w-[1160px] lg:grid-cols-[40%_60%]"
              : isRecovery
                ? "max-w-[960px] lg:grid-cols-[42%_58%]"
                : "max-w-[1040px] lg:grid-cols-[45%_55%]"
          }`}
        >
          <section className="relative hidden min-h-[420px] overflow-hidden lg:block">
            <Image
              src="/images/common-study-area.jpg"
              alt="Comfortable student study and accommodation space"
              fill
              sizes="(min-width: 1024px) 45vw, 0px"
              priority
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-900/55 to-slate-900/20" />
            <div className="absolute inset-x-0 bottom-0 p-8 xl:p-10">
              <BrandLogo invert />
              <h2 className="mt-5 max-w-sm text-2xl font-bold leading-tight text-white xl:text-3xl">
                {isOwnerRegistration
                  ? "List your property."
                  : isRecovery
                    ? "Get back to your account."
                    : isLogin
                      ? "Welcome back to HostelHelp."
                      : "Find your stay."}
                {!isOwnerRegistration && !isRecovery && isLogin ? null : isRecovery ? null : (
                  <>
                    <br />
                    <span className="text-white/95">
                      {isOwnerRegistration ? "Reach more students." : "Focus on your future."}
                    </span>
                  </>
                )}
              </h2>
              <p className="mt-2 max-w-sm text-sm leading-relaxed text-white/85">
                {isOwnerRegistration
                  ? "Showcase your accommodation and connect with students and working professionals."
                  : isRecovery
                    ? "Follow the recovery steps to regain access to your HostelHelp account."
                    : isLogin
                      ? "Continue your accommodation journey across Gujarat."
                      : "Explore verified hostels, PGs and student rooms across Gujarat."}
              </p>
              <ul className="mt-6 space-y-3 text-sm text-white/90">
                {isOwnerRegistration ? (
                  <>
                    <li className="flex items-center gap-2.5"><Building2 className="h-4 w-4 shrink-0" />Present rooms and facilities</li>
                    <li className="flex items-center gap-2.5"><Users className="h-4 w-4 shrink-0" />Receive direct inquiries</li>
                    <li className="flex items-center gap-2.5"><Search className="h-4 w-4 shrink-0" />Manage your listings</li>
                  </>
                ) : isRecovery ? (
                  <>
                    <li className="flex items-center gap-2.5"><ShieldCheck className="h-4 w-4 shrink-0" />Use your existing account email</li>
                    <li className="flex items-center gap-2.5"><Search className="h-4 w-4 shrink-0" />Follow the secure recovery steps</li>
                  </>
                ) : (
                  <>
                    <li className="flex items-center gap-2.5"><ShieldCheck className="h-4 w-4 shrink-0" />Discover verified stays</li>
                    <li className="flex items-center gap-2.5"><Search className="h-4 w-4 shrink-0" />Compare rent and facilities</li>
                    <li className="flex items-center gap-2.5"><Users className="h-4 w-4 shrink-0" />Connect directly with owners</li>
                  </>
                )}
              </ul>
            </div>
          </section>

          <section
            className={`min-w-0 px-5 py-7 sm:px-8 sm:py-9 ${
              variant === "register" ? "lg:px-8 lg:py-4 xl:px-10 [@media(min-width:64rem)_and_(max-height:720px)]:py-3" : "lg:px-10 lg:py-5"
            }`}
          >
            <div
              className={
                variant === "register"
                  ? "mx-auto w-full max-w-[620px]"
                  : "mx-auto w-full max-w-[420px]"
              }
            >
              <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-[28px]">
                {title}
              </h1>
              <p
                className={`mt-2 text-sm leading-relaxed text-muted-foreground ${
                  variant === "register" ? "[@media(min-width:64rem)_and_(max-height:720px)]:hidden" : ""
                }`}
              >
                {subtitle}
              </p>
              <div className={variant === "register" ? "mt-4 [@media(min-width:64rem)_and_(max-height:720px)]:mt-2.5" : "mt-4"}>
                {children}
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
