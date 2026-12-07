import { connection } from "next/server";
import { NextResponse } from "next/server";
import { UUID_PATTERN } from "@/lib/discovery/constants";
import { createPublicAnonClient } from "@/lib/discovery/data";

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

function noStoreNotFound(): NextResponse {
  return new NextResponse(null, {
    status: 404,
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
    return noStoreNotFound();
  }

  try {
    const supabase = await createPublicAnonClient();

    // Step 1: Metadata check via anon RLS (property_images_anon_select enforces
    // approved + is_available + non-archived + property_has_available_room).
    const { data: imageRow, error: dbError } = await supabase
      .from("property_images")
      .select("id, property_id, storage_path")
      .eq("id", id)
      .maybeSingle();

    if (dbError || !imageRow || !imageRow.storage_path) {
      return noStoreNotFound();
    }

    // Step 2: Storage object download via anon Storage RLS
    // (property_images_public_approved_storage_select enforces bucket = 'property-images'
    //  + structured path + live approved listing eligibility).
    const { data: fileBlob, error: storageError } = await supabase.storage
      .from("property-images")
      .download(imageRow.storage_path);

    if (storageError || !fileBlob) {
      return noStoreNotFound();
    }

    const bytes = await fileBlob.arrayBuffer();
    const contentType = resolveMimeType(fileBlob.type, imageRow.storage_path);

    return new NextResponse(bytes, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(bytes.byteLength),
        "Cache-Control": "no-store, no-cache, must-revalidate",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return noStoreNotFound();
  }
}
