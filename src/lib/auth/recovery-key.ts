import "server-only";
import { createHmac } from "node:crypto";

// Keep the service credential out of proof generation. Support independent rotation.
export function recoverySigningKey() {
  const dedicated = process.env.RECOVERY_SIGNING_KEY?.trim();
  if (dedicated) return dedicated.length >= 32 ? dedicated : "";
  const root = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return root ? createHmac("sha256", root).update("hostelhelp/recovery-key/v1").digest("hex") : "";
}
