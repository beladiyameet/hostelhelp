import { timed } from "@/lib/runtime-diagnostics";
import type { NextRequest } from "next/server";
import { documentPolicy } from "@/lib/document-policy";
import { updateSession } from "@/lib/supabase/proxy";

/**
 * Next.js 16 Request Proxy keeping Supabase auth session cookies fresh.
 */
export async function proxy(request: NextRequest) {
  if (request.method !== "GET" || !request.headers.get("accept")?.includes("text/html")) {
    return timed("proxy", updateSession(request));
  }

  // Forward only a server-generated policy to the renderer. Next reads this
  // request header to nonce streamed scripts. Enforcement stays off.
  const policy = documentPolicy(process.env.NEXT_PUBLIC_SUPABASE_URL);
  request.headers.set("Content-Security-Policy", policy);
  const response = await timed("proxy", updateSession(request));
  response.headers.set("Content-Security-Policy-Report-Only", policy);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except Next.js internals and static assets:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico and common static image/font files
     */
    "/((?!_next/static|_next/image|api/property-images/|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?)$).*)",
  ],
};
