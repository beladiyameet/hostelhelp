import { publicFetch } from "@/lib/runtime-diagnostics";
import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let cachedPublicClient: SupabaseClient | null = null;

/**
 * Returns a pooled, cookie-less anonymous Supabase client for strictly public,
 * RLS-enforced read queries and Storage downloads. Never accesses cookies or service_role.
 */
export function getAnonPublicSupabaseClient(): SupabaseClient {
  if (cachedPublicClient) {
    return cachedPublicClient;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY environment variables."
    );
  }

  cachedPublicClient = createClient(supabaseUrl, supabaseAnonKey, {
    global: process.env.NODE_ENV === "development" ? { fetch: publicFetch } : {},
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  return cachedPublicClient;
}
