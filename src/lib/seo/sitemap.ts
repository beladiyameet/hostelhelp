import type { MetadataRoute } from "next";

export interface SitemapPropertyRow {
  id: string;
  published_at?: string | null;
  is_verified?: boolean | null;
  is_available?: boolean | null;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function getSiteUrl(
  env: Record<string, string | undefined> = process.env
): string {
  const configured =
    env.NEXT_PUBLIC_SITE_URL?.trim() ||
    env.NEXT_PUBLIC_APP_URL?.trim() ||
    (env.VERCEL_URL ? `https://${env.VERCEL_URL.trim()}` : "");
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  return "http://localhost:3000";
}

export function buildPropertySitemapEntries(
  baseUrl: string,
  rows: ReadonlyArray<SitemapPropertyRow>
): MetadataRoute.Sitemap {
  const origin = baseUrl.replace(/\/+$/, "");
  const seen = new Set<string>();
  const entries: MetadataRoute.Sitemap = [];
  for (const row of rows) {
    if (!row || typeof row.id !== "string" || !UUID_RE.test(row.id)) continue;
    if (row.is_verified === false) continue;
    if (seen.has(row.id)) continue;
    seen.add(row.id);
    const parsedDate = row.published_at ? new Date(row.published_at) : undefined;
    const lastModified =
      parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate : undefined;
    entries.push({
      url: `${origin}/properties/${row.id}`,
      ...(lastModified ? { lastModified } : {}),
      changeFrequency: "weekly",
      priority: 0.8,
    });
  }
  return entries;
}
