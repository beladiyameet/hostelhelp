import { timed } from "@/lib/runtime-diagnostics";
import "server-only";

import { record } from "@/lib/security/record";
import { terminalRequest } from "@/lib/security/events";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import {
  getDashboardPathForRole,
  isSupabaseSessionCookieName,
  resolveRoleRedirectTarget,
  sanitizeRedirectPath,
} from "@/lib/auth/redirects";
import type { UserRole } from "@/types/accommodation";

export {
  getDashboardPathForRole,
  resolveRoleRedirectTarget,
  sanitizeRedirectPath,
};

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
      .some((cookie) => isSupabaseSessionCookieName(cookie.name));

    if (!hasAuthCookie) {
      return null;
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await timed("session", supabase.auth.getUser());

    if (authError || !user) {
      return null;
    }

    const [profileRes, publicProfileRes] = await timed("session.profiles", Promise.all([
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
    ]));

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
    if (terminalRequest(await headers())) await record("access.role_denied", user.id, { surface: "role" });
    redirect(getDashboardPathForRole(user.role));
  }
  return user;
}
