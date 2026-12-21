// Only fixed labels and normalized outcomes may cross the diagnostic boundary.
type Stage =
  | "login" | "login.profile" | "session" | "session.profiles"
  | "proxy" | "proxy.user" | "proxy.access" | "proxy.profile" | "proxy.record"
  | "admin.role" | "admin.counts" | "admin.overview" | "admin.review"
  | "admin.rooms" | "admin.images" | "admin.history" | "admin.signing"
  | "catalog" | "listing" | "listing.count" | "metadata" | "image" | "public.fetch";

export function classify(error: unknown, status?: number) {
  const e = error as { name?: string; message?: string; code?: string; status?: number } | null;
  const http = status ?? e?.status;
  const text = [e?.name, e?.code, e?.message].filter(v => typeof v === "string").join(" ");
  if (e?.code === "PGRST002") return "schema";
  if (http === 429 || /rate limit|too many requests/i.test(text)) return "rate-limit";
  if (http === 408 || http === 504 || /timeout|timed out|ETIMEDOUT/i.test(text)) return "timeout";
  if (/abort|cancelled|canceled/i.test(text)) return "cancelled";
  if (http === 500) return "service-error";
  if (http && http >= 500) return "unavailable";
  if (/invalid_credentials|invalid login credentials/i.test(text)) return "credentials";
  if (/failed to fetch|fetch failed|network|ECONN|ENOTFOUND/i.test(text)) return "network";
  if (http === 0) return "transport";
  if (http && http >= 400) return "http";
  return error ? "failure" : "ok";
}

export function diagnose(stage: Stage, start: number, error?: unknown, status?: number,
  method?: string, attempt?: number, empty = false) {
  if (process.env.NODE_ENV !== "development") return;
  const ms = Math.round(performance.now() - start);
  const result = classify(error, status);
  if (ms < 1000 && result === "ok" && !attempt) return;
  console.warn("[runtime]", {
    time: new Date().toISOString(), stage, ms,
    outcome: result === "ok" && empty ? "empty" : result,
    status: Number.isInteger(status) ? status : undefined,
    method: method && ["GET", "HEAD", "POST", "OPTIONS"].includes(method) ? method : undefined,
    retry: Number.isSafeInteger(attempt) ? attempt : undefined,
  });
}

export async function timed<T>(stage: Stage, work: PromiseLike<T>): Promise<T> {
  if (process.env.NODE_ENV !== "development") return work;
  const start = performance.now();
  try {
    const result = await work;
    const r = result as { error?: unknown; status?: number; data?: unknown } | null;
    const failed = Array.isArray(result) && result.some(item => item?.error || item?.status === "rejected" || item?.value?.error);
    diagnose(stage, start, r?.error ?? (failed ? new Error("Stage failed") : undefined), r?.status, undefined, undefined,
      Array.isArray(r?.data) && !r.data.length);
    return result;
  } catch (error) {
    diagnose(stage, start, error);
    throw error;
  }
}

// Observe actual SDK attempts without cloning the request or reading its body.
export const publicFetch: typeof fetch = async (input, init) => {
  const start = performance.now();
  const request = input instanceof Request ? input : undefined;
  const method = init?.method ?? request?.method ?? "GET";
  const retry = new Headers(init?.headers ?? request?.headers).get("X-Retry-Count");
  const attempt = retry === null ? undefined : Number(retry);
  try {
    const response = await fetch(input, init);
    // A 416 is handled by the listing count recovery path.
    if (response.status !== 416) diagnose("public.fetch", start, null, response.status, method, attempt);
    return response;
  } catch (error) {
    diagnose("public.fetch", start, error, undefined, method, attempt);
    throw error;
  }
};

export function authFailureMessage(error: unknown) {
  switch (classify(error)) {
    case "credentials": return "Incorrect email or password. Please check your credentials and try again.";
    case "rate-limit": return "Too many authentication attempts. Please wait a moment and try again.";
    case "timeout": return "The authentication request timed out. Please try again.";
    case "cancelled": return "The authentication request was cancelled. Please try again.";
    case "service-error": return "The authentication service encountered a temporary error. Please try again shortly.";
    case "network":
    case "transport":
    case "schema":
    case "unavailable": return "Unable to reach the authentication service right now. Please try again.";
    default: return null;
  }
}
