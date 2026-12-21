import { diagnose } from "@/lib/runtime-diagnostics";
import { connection } from "next/server";
import { NextResponse } from "next/server";
import { UUID_PATTERN } from "@/lib/discovery/constants";
import { createPublicAnonClient } from "@/lib/discovery/data";

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

function imageFailure(status: 404 | 503 = 404): NextResponse {
  return new NextResponse(null, {
    status,
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate",
    },
  });
}

function resolveMimeType(blobType: string, storagePath: string): string {
  const normalized = blobType.split(";")[0]?.trim().toLowerCase();
  if (normalized && ALLOWED_IMAGE_MIME_TYPES.has(normalized)) {
    return normalized;
  }
  const lower = storagePath.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  return "image/jpeg";
}

/**
 * Streams a public property photograph exclusively under anonymous Postgres & Storage RLS.
 * Never uses service_role and never serves non-public property images or verification evidence.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  await connection();

  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) {
    return imageFailure();
  }

  try {
    const supabase = await createPublicAnonClient();

    // Step 1: Metadata check via anon RLS (property_images_anon_select enforces
    // approved + is_available + non-archived + property_has_available_room).
    const started = performance.now();
    const { data: imageRow, error: dbError, status } = await supabase
      .from("property_images")
      .select("storage_path")
      .eq("id", id)
      .maybeSingle();

    if (dbError && (status === 0 || status === 408 || status === 429 || status >= 500 || dbError.code === "57014")) {
      diagnose("image", started, dbError, status);
      return imageFailure(503);
    }
    if (dbError || !imageRow || !imageRow.storage_path) {
      return imageFailure();
    }

    // Step 2: Storage object download via anon Storage RLS
    // (property_images_public_approved_storage_select enforces bucket = 'property-images'
    //  + structured path + live approved listing eligibility).
    const downloadedAt = performance.now();
    const { data: fileBlob, error: storageError } = await supabase.storage
      .from("property-images")
      .download(imageRow.storage_path);

    if (storageError) {
      // Keep missing and denied objects indistinguishable. Never log paths.
      const failure = storageError as { status?: number; statusCode?: string | number };
      const code = Number(failure.statusCode ?? failure.status);
      if (code === 408 || code === 429 || code >= 500 || (!code && storageError.name === "StorageUnknownError")) {
        console.error("Property image storage unavailable", code || "transport");
        return imageFailure(503);
      }
    }
    if (storageError || !fileBlob) {
      return imageFailure();
    }

    const finished = performance.now();
    diagnose("image", started, null, 200);
    const contentType = resolveMimeType(fileBlob.type, imageRow.storage_path);

    return new NextResponse(fileBlob, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(fileBlob.size),
        "Server-Timing": `metadata;dur=${Math.round(downloadedAt - started)}, storage;dur=${Math.round(finished - downloadedAt)}`,
        "Cache-Control": "no-store, no-cache, must-revalidate",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    console.error("Property image delivery failed");
    return imageFailure(503);
  }
}
