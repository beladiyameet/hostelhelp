import { record } from "@/lib/security/record";
import { terminalRequest } from "@/lib/security/events";
import { timed } from "@/lib/runtime-diagnostics";
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  buildLoginRedirectPath,
  isProtectedAppPath,
  isSupabaseSessionCookieName,
} from "@/lib/auth/redirects";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ADMIN_DETAIL_ROUTES = [
  {
    pattern: /^\/admin\/reports\/([^/]+)$/,
    table: "reports",
    notFoundPath: "/admin/report-not-found",
  },
  {
    pattern: /^\/admin\/support\/([^/]+)$/,
    table: "support_tickets",
    notFoundPath: "/admin/support-not-found",
  },
  {
    pattern: /^\/admin\/properties\/([^/]+)$/,
    table: "properties",
    notFoundPath: "/admin/property-not-found",
  },
  {
    pattern: /^\/admin\/verifications\/([^/]+)$/,
    table: "properties",
    notFoundPath: "/admin/verification-not-found",
  },
  {
    pattern: /^\/admin\/users\/([^/]+)$/,
    table: "profiles",
    notFoundPath: "/admin/user-not-found",
  },
] as const;

const INTERNAL_ADMIN_NOT_FOUND_PATHS: ReadonlySet<string> = new Set(
  ADMIN_DETAIL_ROUTES.map((route) => route.notFoundPath)
);

function copyResponseCookies(from: NextResponse, to: NextResponse) {
  for (const cookie of from.cookies.getAll()) {
    to.cookies.set(cookie);
  }
}

function hasSupabaseAuthCookie(request: NextRequest): boolean {
  return request.cookies
    .getAll()
    .some((cookie) => isSupabaseSessionCookieName(cookie.name));
}

/**
 * Refreshes the Supabase auth session on incoming requests and preserves
 * updated auth cookies and anti-caching headers across request/response.
 * Fast-paths anonymous requests when no auth session cookie is present.
 */
export async function updateSession(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  const isProtectedPath = isProtectedAppPath(pathname);

  // These public POSTs require no session refresh. Logout handles its own
  // revocation and cleanup. Never skip authorization for a protected path.
  if (!isProtectedPath && request.method === "POST" &&
      (pathname === "/suspended" || pathname === "/api/csp-report")) {
    return NextResponse.next({ request });
  }

  // Fast exit for visitors without any Supabase auth session cookie
  if (!hasSupabaseAuthCookie(request)) {
    if (isProtectedPath) {
      const loginPath = buildLoginRedirectPath(
        pathname,
        request.nextUrl.search
      );
      return NextResponse.redirect(new URL(loginPath, request.url));
    }
    return NextResponse.next({ request });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY environment variables."
    );
  }

  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headersToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
        if (headersToSet) {
          Object.entries(headersToSet).forEach(([key, value]) =>
            supabaseResponse.headers.set(key, value)
          );
        }
      },
    },
  });

  // Authoritatively validates and refreshes the JWT with Supabase Auth when an auth cookie exists.
  const {
    data: { user },
    error: authError,
  } = await timed("proxy.user", supabase.auth.getUser());
  const verifiedUser = !authError && user ? user : null;

  // A banned session may still have a signed JWT. The self-only RPC can deny
  // access with a useful reason, but never authorizes a request on its own.
  if (isProtectedPath && request.method === "GET") {
    const { data } = await timed("proxy.access", supabase.rpc("hh_access_status"));
    if (data?.state === "suspended" || data?.state === "reauth") {
      if (data.state === "suspended" && verifiedUser && terminalRequest(request.headers)) {
        await record("access.suspended_denied", verifiedUser.id, { surface: "protected" });
      }
      const target = data.state === "suspended" ? "/suspended" : "/login";
      const response = NextResponse.redirect(new URL(target, request.url));
      copyResponseCookies(supabaseResponse, response);
      return response;
    }
  }

  if (!verifiedUser && isProtectedPath) {
    const loginPath = buildLoginRedirectPath(pathname, request.nextUrl.search);
    const redirectRes = NextResponse.redirect(new URL(loginPath, request.url));
    copyResponseCookies(supabaseResponse, redirectRes);
    return redirectRes;
  }

  let matchedDetailRoute:
    | (typeof ADMIN_DETAIL_ROUTES)[number]
    | null = null;
  let matchedId = "";
  for (const route of ADMIN_DETAIL_ROUTES) {
    const match = route.pattern.exec(pathname);
    if (match) {
      matchedDetailRoute = route;
      matchedId = match[1].trim();
      break;
    }
  }
  const isInternalAdminNotFound = INTERNAL_ADMIN_NOT_FOUND_PATHS.has(pathname);

  if (verifiedUser && (matchedDetailRoute || isInternalAdminNotFound)) {
    const { data: callerProfile } = await timed("proxy.profile", supabase
      .from("profiles")
      .select("role, is_active, deleted_at")
      .eq("id", verifiedUser.id)
      .maybeSingle());

    if (
      !callerProfile ||
      callerProfile.role !== "admin" ||
      !callerProfile.is_active ||
      callerProfile.deleted_at !== null
    ) {
      if (callerProfile?.is_active && !callerProfile.deleted_at && callerProfile.role !== "admin" && terminalRequest(request.headers)) {
        await record("access.role_denied", verifiedUser.id, { surface: "admin" });
      }
      const target =
        callerProfile?.is_active && callerProfile.role === "owner"
          ? "/owner"
          : callerProfile?.is_active && callerProfile.role === "seeker"
            ? "/dashboard"
            : "/login";
      const redirectRes = NextResponse.redirect(new URL(target, request.url));
      copyResponseCookies(supabaseResponse, redirectRes);
      return redirectRes;
    }

    if (matchedDetailRoute) {
      let recordExists = false;

      if (UUID_REGEX.test(matchedId)) {
        const { data: recordRow, error: recordErr } = await timed("proxy.record", supabase
          .from(matchedDetailRoute.table)
          .select("id")
          .eq("id", matchedId)
          .maybeSingle());

        // Only rewrite to 404 when query succeeds cleanly without finding a row.
        if (recordErr) {
          return supabaseResponse;
        }
        recordExists = Boolean(recordRow?.id);
      }

      if (!recordExists) {
        const rewriteRes = NextResponse.rewrite(
          new URL(matchedDetailRoute.notFoundPath, request.url),
          { status: 404 }
        );
        copyResponseCookies(supabaseResponse, rewriteRes);
        return rewriteRes;
      }
    }
  }

  return supabaseResponse;
}
