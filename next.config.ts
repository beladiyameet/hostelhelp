import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    const dev = process.env.NODE_ENV === "development";
    const endpoint = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const origin = endpoint ? new URL(endpoint).origin : "";
    const realtime = origin.replace(/^http/, "ws");
    const turnstile = "https://challenges.cloudflare.com";
    const policy = [
      "default-src 'self'", "base-uri 'self'", "object-src 'none'",
      "frame-ancestors 'none'", "form-action 'self'",
      "script-src 'self' " + turnstile + (dev ? " 'unsafe-eval'" : ""),
      "style-src 'self' 'unsafe-inline'", "font-src 'self' data:",
      "frame-src 'self' " + turnstile,
      "img-src 'self' data: blob: https://maps.geoapify.com " + origin,
      "connect-src 'self' " + origin + " " + realtime + " " + turnstile,
      "report-uri /api/csp-report",
    ].join("; ");
    return [{
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy-Report-Only", value: policy },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    }, ...["/search", "/owner/properties/:path*"].map(source=>({
      source,
      headers:[{key:"Permissions-Policy",value:"camera=(), microphone=(), geolocation=(self)"}],
    })), {
      source: "/auth/callback",
      headers: [
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "Cache-Control", value: "private, no-store" },
      ],
    }];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    root: __dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
