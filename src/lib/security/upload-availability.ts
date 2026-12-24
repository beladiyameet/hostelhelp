import "server-only";

export function secureUploadsEnabled(): boolean {
  return process.env.HOSTELHELP_SECURE_UPLOADS_ENABLED === "true";
}
