import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { UserRole } from "@/types/accommodation";

export type SeekerUserType = "student" | "working_professional";

export interface AuthenticatedUser {
  id: string;
  email: string;
  role: UserRole;
  userType: SeekerUserType | null;
  fullName: string;
  displayName: string;
  hostDisplayName: string | null;
  isVerifiedOwner: boolean;
  isActive: boolean;
}

/**
 * Returns the default portal route for an authenticated user's verified role.
 */
export function getDashboardPathForRole(role: UserRole): string {
  switch (role) {
    case "owner":
      return "/owner";
    case "admin":
      return "/admin";
    case "seeker":
    default:
      return "/dashboard";
  }
}

/**
 * Allows only relative in-app redirect targets, falling back safely otherwise.
 */
export function sanitizeRedirectPath(
  nextPath: string | null | undefined,
  fallback: string
): string {
  if (!nextPath) return fallback;
  const trimmed = nextPath.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) {
    return fallback;
  }
  if (trimmed.startsWith("/auth/")) {
    return fallback;
  }
  return trimmed;
}

/**
 * Prevents cross-role portal redirect bounces after login/callback when a `next`
 * path points to a portal reserved for a different role.
 */
export function resolveRoleRedirectTarget(
  nextPath: string | null | undefined,
  role: UserRole
): string {
  const fallback = getDashboardPathForRole(role);
  const candidate = sanitizeRedirectPath(nextPath, fallback);

  const isOwnerPath = candidate === "/owner" || candidate.startsWith("/owner/");
  const isAdminPath = candidate === "/admin" || candidate.startsWith("/admin/");
  const isSeekerPath =
    candidate === "/dashboard" || candidate.startsWith("/dashboard/");

  if (
    (isOwnerPath && role !== "owner") ||
    (isAdminPath && role !== "admin") ||
    (isSeekerPath && role !== "seeker")
  ) {
    return fallback;
  }

  return candidate;
}

/**
 * Authoritatively retrieves the currently authenticated Supabase user along
 * with their PostgreSQL profile and role. Deduplicated per-request via React cache(),
 * short-circuits cleanly when no auth cookie exists, and loads profile tables in parallel.
 */
export const getCurrentUser = cache(
  async (): Promise<AuthenticatedUser | null> => {
    await connection();

    const cookieStore = await cookies();
    const hasAuthCookie = cookieStore
      .getAll()
      .some(
        (cookie) =>
          cookie.name.startsWith("sb-") && cookie.name.includes("-auth-token")
      );

    if (!hasAuthCookie) {
      return null;
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return null;
    }

    const [profileRes, publicProfileRes] = await Promise.all([
      supabase
        .from("profiles")
        .select(
          "id, full_name, email, role, user_type, is_verified_owner, is_active, deleted_at"
        )
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("public_profiles")
        .select("display_name, host_display_name")
        .eq("id", user.id)
        .maybeSingle(),
    ]);

    const profile = profileRes.data;
    if (
      profileRes.error ||
      !profile ||
      !profile.is_active ||
      profile.deleted_at !== null
    ) {
      return null;
    }

    const role = profile.role as UserRole;
    const userType =
      role === "seeker" &&
      (profile.user_type === "student" ||
        profile.user_type === "working_professional")
        ? profile.user_type
        : null;

    return {
      id: profile.id,
      email: profile.email,
      role,
      userType,
      fullName: profile.full_name,
      displayName: publicProfileRes.data?.display_name ?? profile.full_name,
      hostDisplayName: publicProfileRes.data?.host_display_name ?? null,
      isVerifiedOwner: Boolean(profile.is_verified_owner),
      isActive: Boolean(profile.is_active),
    };
  }
);

/**
 * Enforces an authenticated user session server-side, redirecting to /login if absent.
 */
export async function requireAuth(
  nextPath?: string
): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();
  if (!user) {
    const loginUrl = nextPath
      ? `/login?next=${encodeURIComponent(nextPath)}`
      : "/login";
    redirect(loginUrl);
  }
  return user;
}

/**
 * Enforces both authentication and an allowed role server-side using the DB profile role.
 */
export async function requireRole(
  allowedRoles: readonly UserRole[],
  nextPath?: string
): Promise<AuthenticatedUser> {
  const user = await requireAuth(nextPath);
  if (!allowedRoles.includes(user.role)) {
    redirect(getDashboardPathForRole(user.role));
  }
  return user;
}
