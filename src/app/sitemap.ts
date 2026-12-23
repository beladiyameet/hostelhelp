import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";
import { buildPropertySitemapEntries, getSiteUrl } from "@/lib/seo/sitemap";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getSiteUrl();
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, changeFrequency: "daily", priority: 1 },
    { url: `${baseUrl}/search`, changeFrequency: "daily", priority: 0.9 },
    { url: `${baseUrl}/compare`, changeFrequency: "weekly", priority: 0.5 },
    { url: `${baseUrl}/contact`, changeFrequency: "monthly", priority: 0.4 },
    { url: `${baseUrl}/privacy`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${baseUrl}/terms`, changeFrequency: "yearly", priority: 0.2 },
  ];

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey) {
    return staticRoutes;
  }

  try {
    // Uses anonymous public projection only — never service-role or raw public.properties.
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await supabase
      .from("public_property_listings")
      .select("id, published_at, is_verified, is_available")
      .order("published_at", { ascending: false })
      .limit(500);

    if (error || !data) {
      return staticRoutes;
    }

    return [...staticRoutes, ...buildPropertySitemapEntries(baseUrl, data)];
  } catch {
    return staticRoutes;
  }
}
