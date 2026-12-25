import "server-only";

import type { UploadMode } from "@/lib/security/upload-policy";

export function secureUploadMode(): UploadMode {
  if (process.env.HOSTELHELP_SECURE_UPLOADS_ENABLED !== "true") return "disabled";

  // An unset mode keeps the existing strict workflow for compatible hosts.
  const mode = process.env.HOSTELHELP_UPLOAD_MODE;
  if (mode === undefined || mode === "strict") return "strict";
  return mode === "educational" ? mode : "disabled";
}
