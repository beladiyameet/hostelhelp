/**
 * Controlled LOCAL DEVELOPMENT ONLY Admin Bootstrap Script.
 *
 * Promotes an already-registered local user account (created via /register)
 * to `profiles.role = 'admin'`. Refuses to run against non-local Supabase URLs.
 *
 * Usage:
 *   node --env-file=.env.local supabase/scripts/bootstrap-local-admin.mjs --email user@example.com
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createClient } = require("@supabase/supabase-js");

function parseEmailArg(argv) {
  const idx = argv.indexOf("--email");
  if (idx !== -1 && argv[idx + 1]) {
    return argv[idx + 1].trim().toLowerCase();
  }
  const inline = argv.find((arg) => arg.startsWith("--email="));
  if (inline) {
    return inline.slice("--email=".length).trim().toLowerCase();
  }
  return "";
}

function assertLocalSupabaseUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("Invalid NEXT_PUBLIC_SUPABASE_URL.");
  }

  const allowedHosts = new Set(["127.0.0.1", "localhost"]);
  if (!allowedHosts.has(parsed.hostname)) {
    throw new Error(
      `Refusing to run Admin bootstrap against non-local host "${parsed.hostname}". Local development (127.0.0.1 / localhost) only.`
    );
  }
}

async function main() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Run with --env-file=.env.local."
    );
  }

  assertLocalSupabaseUrl(supabaseUrl);

  const email = parseEmailArg(process.argv.slice(2));
  if (!email || !email.includes("@")) {
    throw new Error(
      "Explicit --email <registered-user@example.com> argument is required."
    );
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: profile, error: lookupError } = await adminClient
    .from("profiles")
    .select("id, email, role, is_active, deleted_at")
    .eq("email", email)
    .maybeSingle();

  if (lookupError) {
    throw new Error(`Profile lookup failed: ${lookupError.message}`);
  }

  if (!profile) {
    throw new Error(
      `No registered profile found for "${email}". Register the account normally through /register first.`
    );
  }

  if (profile.deleted_at !== null) {
    throw new Error(
      `Profile for "${email}" is marked deleted and cannot be promoted.`
    );
  }

  if (profile.role === "admin") {
    console.log(
      `Account "${email}" (${profile.id}) is already configured with role = 'admin'.`
    );
    return;
  }

  const { error: profileErr } = await adminClient
    .from("profiles")
    .update({
      role: "admin",
      user_type: null,
      is_verified_owner: false,
      is_active: true,
    })
    .eq("id", profile.id);

  if (profileErr) {
    throw new Error(`Failed to promote profiles row: ${profileErr.message}`);
  }

  const { error: publicErr } = await adminClient
    .from("public_profiles")
    .update({
      user_type: null,
      host_display_name: null,
      is_verified_owner: false,
    })
    .eq("id", profile.id);

  assert(!publicErr, `Failed to sync public_profiles row: ${publicErr?.message}`);

  console.log(
    `Promoted local account "${email}" (${profile.id}) from "${profile.role}" to "admin". Sign out and sign back in to access /admin.`
  );
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
