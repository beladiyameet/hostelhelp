export type UploadMode = "disabled" | "strict" | "educational";

export const VERCEL_UPLOAD_BYTES = 4 * 1024 * 1024;
export const MAX_EDUCATIONAL_PDF_PAGES = 5;
export const MAX_EDUCATIONAL_PDF_INPUT_BYTES = VERCEL_UPLOAD_BYTES;

export function uploadByteLimit(mode: UploadMode, featureLimit: number, vercel = false) {
  return mode === "educational" || vercel
    ? Math.min(featureLimit, VERCEL_UPLOAD_BYTES)
    : featureLimit;
}
