import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import nextEnv from "@next/env";

const endpoint = "http://127.0.0.1:55321";
const checks = [
  ["Gateway", "/rest/v1/cities", "gateway"],
  ["Auth", "/auth/v1/health", "auth"],
  ["REST / cities", "/rest/v1/cities?select=id&limit=1", "rows"],
  ...["colleges", "amenities", "public_property_listings"].map(table =>
    [table, "/rest/v1/" + table + "?select=id&limit=1", "rows"]),
  ["Search RPC", "/rest/v1/rpc/search_available_listings?select=id&limit=1", "rpc"],
  ["Storage", "/storage/v1/status", "health"],
];

export async function checkServices(url, key, request = fetch) {
  if (url !== endpoint || !key?.trim()) throw new Error("Invalid local configuration");
  const results = [];
  for (const [name, path, kind] of checks) {
    const start = performance.now();
    let outcome;
    try {
      const rpc = kind === "rpc";
      const response = await request(endpoint + path, {
        redirect: "error",
        signal: AbortSignal.timeout(5000),
        headers: { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json" },
        // This invoker RPC is a stable SELECT. No fixture or mutation.
        method: kind === "gateway" ? "OPTIONS" : rpc ? "POST" : "GET",
        body: rpc ? JSON.stringify({ p_room_type: null, p_min_rent: null, p_max_rent: null, p_amenities: [] }) : undefined,
      });
      const data = await response.json().catch(error => {
        if (error?.name === "TimeoutError" || error?.name === "AbortError") throw error;
        return null;
      });
      if (!response.ok) outcome = data?.code === "PGRST002" ? "schema unavailable" : "HTTP " + response.status;
      else if (kind === "health") outcome = "ready";
      else if (kind === "auth") outcome = data?.version ? "ready" : "unexpected response";
      else if (kind === "gateway") outcome = "ready";
      else outcome = !Array.isArray(data) ? "unexpected response" : data.length ? "ready" : "empty";
    } catch (error) {
      outcome = ["TimeoutError", "AbortError"].includes(error?.name) ? "timeout" : "unreachable";
    }
    results.push({ name, outcome, ms: Math.round(performance.now() - start) });
  }
  return results;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    nextEnv.loadEnvConfig(process.cwd(), true, { info() {}, error() {} });
    const config = readFileSync("supabase/config.jsonc", "utf8").replace(/^\s*\/\/.*$/gm, "");
    if (!/"project_id"\s*:\s*"HostelHelp"/.test(config) || !/"api"\s*:\s*\{[^}]*"port"\s*:\s*55321\b/.test(config)) {
      throw new Error("Unexpected project");
    }
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!key?.startsWith("sb_publishable_") &&
        JSON.parse(Buffer.from(key?.split(".")[1] ?? "", "base64url").toString()).role !== "anon") {
      throw new Error("Expected an anonymous key");
    }
    const results = await checkServices(process.env.NEXT_PUBLIC_SUPABASE_URL, key);
    for (const { name, outcome, ms } of results) {
      console.log(name, outcome, ms + "ms");
      if (!["ready", "empty"].includes(outcome)) process.exitCode = 1;
    }
    if (process.exitCode) console.error("Check local Supabase status and service logs. Wait for readiness before trying again.");
  } catch {
    console.error("Check HostelHelp local config, loopback API port 55321 and the public anonymous key.");
    process.exitCode = 2;
  }
}
