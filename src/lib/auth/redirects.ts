import type { UserRole } from "@/types/accommodation";

export const DEFAULT_LOCAL_APP_ORIGIN = "http://localhost:3000";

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
 * Allows only safe relative in-app redirect targets, blocking external origins,
 * protocol-relative // or /\ paths, control characters, and /auth/* routes.
 */
export function sanitizeRedirectPath(
  nextPath: string | null | undefined,
  fallback: string
): string {
  if (!nextPath) return fallback;
  const trimmed = nextPath.trim();

  if (
    !trimmed ||
    /[\r\n\t]/.test(trimmed) ||
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\")
  ) {
    return fallback;
  }

  try {
    const parsed = new URL(trimmed, DEFAULT_LOCAL_APP_ORIGIN);
    if (parsed.origin !== DEFAULT_LOCAL_APP_ORIGIN) {
      return fallback;
    }
    if (
      parsed.pathname === "/auth" ||
      parsed.pathname.startsWith("/auth/")
    ) {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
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
 * Checks whether a pathname belongs to a role-protected portal (/dashboard, /owner, /admin).
 */
export function isProtectedAppPath(pathname: string): boolean {
  return (
    pathname === "/dashboard" ||
    pathname.startsWith("/dashboard/") ||
    pathname === "/owner" ||
    pathname.startsWith("/owner/") ||
    pathname === "/admin" ||
    pathname.startsWith("/admin/")
  );
}

/**
 * Builds the /login redirect path preserving an intended in-app destination.
 */
export function buildLoginRedirectPath(
  pathname: string,
  search = ""
): string {
  const safeNext = sanitizeRedirectPath(`${pathname}${search}`, "");
  return safeNext ? `/login?next=${encodeURIComponent(safeNext)}` : "/login";
}

/**
 * Identifies Supabase Auth session cookies while excluding temporary PKCE
 * verifier/flow-index cookies so guests mid-verification do not look signed in.
 */
export function isSupabaseSessionCookieName(name: string): boolean {
  return (
    name.startsWith("sb-") &&
    name.includes("-auth-token") &&
    !name.includes("-code-verifier")
  );
}

const CONTROL_OR_SPACE_REGEX = /[\u0000-\u0020\u007f]/;
const STRICT_LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "0.0.0.0"]);

export interface AppOriginEnv {
  NODE_ENV?: string | undefined;
  NEXT_PUBLIC_SITE_URL?: string | undefined;
  NEXT_PUBLIC_APP_URL?: string | undefined;
  VERCEL_URL?: string | undefined;
  [key: string]: string | undefined;
}

function parseStrictOriginUrl(raw: string): URL | null {
  const trimmed = raw.trim();
  if (
    !trimmed ||
    CONTROL_OR_SPACE_REGEX.test(trimmed) ||
    trimmed.includes("\\") ||
    trimmed.includes("?") ||
    trimmed.includes("#")
  ) {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return null;
  }
  if (parsed.username !== "" || parsed.password !== "") {
    return null;
  }
  if (parsed.pathname !== "/" || parsed.search !== "" || parsed.hash !== "") {
    return null;
  }
  if (!parsed.hostname) {
    return null;
  }

  return parsed;
}

function normalizeLocalOrigin(parsed: URL): string {
  const host = parsed.hostname.toLowerCase();
  const normalizedHost = host === "0.0.0.0" ? "localhost" : host;
  return parsed.port
    ? `http://${normalizedHost}:${parsed.port}`
    : `http://${normalizedHost}`;
}

function buildTrustedOriginConfig(env: AppOriginEnv) {
  const isProduction = env.NODE_ENV === "production";
  const trustedProductionOrigins = new Set<string>();
  let preferredFallback: string | null = null;

  const registerEnvOrigin = (raw: string | undefined, isBareVercelHost = false) => {
    const trimmed = raw?.trim();
    if (!trimmed) return;

    const candidate =
      isBareVercelHost && !/^https?:\/\//i.test(trimmed)
        ? `https://${trimmed}`
        : trimmed;
    const parsed = parseStrictOriginUrl(candidate);
    if (!parsed) return;

    const host = parsed.hostname.toLowerCase();
    if (STRICT_LOCAL_HOSTS.has(host)) {
      if (isProduction || parsed.protocol !== "http:") return;
      const normalized = normalizeLocalOrigin(parsed);
      if (!preferredFallback) {
        preferredFallback = normalized;
      }
      return;
    }

    if (parsed.protocol !== "https:") return;
    trustedProductionOrigins.add(parsed.origin);
    if (!preferredFallback) {
      preferredFallback = parsed.origin;
    }
  };

  registerEnvOrigin(env.NEXT_PUBLIC_SITE_URL);
  registerEnvOrigin(env.NEXT_PUBLIC_APP_URL);
  registerEnvOrigin(env.VERCEL_URL, true);

  return {
    isProduction,
    trustedProductionOrigins,
    fallbackOrigin: preferredFallback ?? DEFAULT_LOCAL_APP_ORIGIN,
  };
}

function validateTrustedCandidateUrl(
  parsed: URL,
  config: ReturnType<typeof buildTrustedOriginConfig>
): string | null {
  const host = parsed.hostname.toLowerCase();

  if (STRICT_LOCAL_HOSTS.has(host)) {
    if (config.isProduction || parsed.protocol !== "http:") {
      return null;
    }
    return normalizeLocalOrigin(parsed);
  }

  if (parsed.protocol !== "https:") {
    return null;
  }

  return config.trustedProductionOrigins.has(parsed.origin)
    ? parsed.origin
    : null;
}

function resolveHostCandidate(
  rawHostHeader: string | null | undefined,
  rawProtoHeader: string | null | undefined,
  config: ReturnType<typeof buildTrustedOriginConfig>
): string | null {
  const rawHost = rawHostHeader?.split(",")[0]?.trim() ?? "";
  if (
    !rawHost ||
    CONTROL_OR_SPACE_REGEX.test(rawHost) ||
    /[/?#\\@]/.test(rawHost)
  ) {
    return null;
  }

  let proto: "http" | "https" | null = null;
  if (rawProtoHeader !== undefined && rawProtoHeader !== null && rawProtoHeader.trim() !== "") {
    const rawProto = rawProtoHeader.split(",")[0]?.trim().toLowerCase() ?? "";
    if (
      CONTROL_OR_SPACE_REGEX.test(rawProto) ||
      (rawProto !== "http" && rawProto !== "https")
    ) {
      return null;
    }
    proto = rawProto;
  }

  const probeProto =
    proto ??
    (rawHost.toLowerCase().startsWith("localhost") ||
    rawHost.toLowerCase().startsWith("127.0.0.1") ||
    rawHost.toLowerCase().startsWith("[::1]") ||
    rawHost.toLowerCase().startsWith("0.0.0.0")
      ? "http"
      : "https");

  const parsed = parseStrictOriginUrl(`${probeProto}://${rawHost}`);
  if (!parsed) return null;

  return validateTrustedCandidateUrl(parsed, config);
}

/**
 * Resolves the request's application origin strictly against local dev hosts
 * and configured production/preview origins, rejecting untrusted headers.
 */
export function resolveAppOrigin(
  headers: {
    origin?: string | null;
    forwardedHost?: string | null;
    forwardedProto?: string | null;
    host?: string | null;
    fallbackOrigin?: string | null;
  },
  env: AppOriginEnv = process.env
): string {
  const config = buildTrustedOriginConfig(env);

  if (headers.origin) {
    const parsedOrigin = parseStrictOriginUrl(headers.origin);
    if (parsedOrigin) {
      const trusted = validateTrustedCandidateUrl(parsedOrigin, config);
      if (trusted) return trusted;
    }
  }

  const fromForwarded = resolveHostCandidate(
    headers.forwardedHost,
    headers.forwardedProto,
    config
  );
  if (fromForwarded) return fromForwarded;

  const fromHost = resolveHostCandidate(
    headers.host,
    headers.forwardedProto,
    config
  );
  if (fromHost) return fromHost;

  if (headers.fallbackOrigin) {
    const parsedFallback = parseStrictOriginUrl(headers.fallbackOrigin);
    if (parsedFallback) {
      const trusted = validateTrustedCandidateUrl(parsedFallback, config);
      if (trusted) return trusted;
    }
  }

  return config.fallbackOrigin;
}

/**
 * Builds the verification resend redirect URL while preserving role/next context safely.
 */
export function buildResendVerificationRedirectUrl(params: {
  origin: string;
  role?: string | null;
  next?: string | null;
}): string {
  const baseOrigin = params.origin.replace(/\/+$/, "");
  const roleTarget =
    params.role === "owner"
      ? getDashboardPathForRole("owner")
      : params.role === "seeker"
        ? getDashboardPathForRole("seeker")
        : "";

  const resolvedNext = roleTarget || sanitizeRedirectPath(params.next, "");
  return resolvedNext
    ? `${baseOrigin}/auth/callback?next=${encodeURIComponent(resolvedNext)}`
    : `${baseOrigin}/auth/callback`;
}
