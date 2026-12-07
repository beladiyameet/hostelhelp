import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

/**
 * Next.js 16 Request Proxy keeping Supabase auth session cookies fresh.
 */
export async function proxy(request: NextRequest) {
  return await updateSession(request);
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
