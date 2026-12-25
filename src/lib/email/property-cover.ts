import "server-only";

import { randomUUID } from "node:crypto";
import { UUID_PATTERN } from "@/lib/discovery/constants";
import { loadImageDecoder } from "@/lib/security/scan";
import { getAnonPublicSupabaseClient } from "@/lib/supabase/public";
import type { createAdminClient } from "@/lib/supabase/admin";

export type EmailCoverRequest = {
  propertyId: string;
  audience: "public" | "owner" | "admin";
};

const MAX_INPUT_BYTES = 5 * 1024 * 1024;
const MAX_OUTPUT_BYTES = 200 * 1024;
const IMAGE_FORMATS = new Set(["jpeg", "png", "webp"]);

async function prepareCover(blob: Blob) {
  if (blob.size <= 0 || blob.size > MAX_INPUT_BYTES) return null;
  const decoder = await loadImageDecoder();
  if (!decoder) return null;

  const image = decoder.default(Buffer.from(await blob.arrayBuffer()), {
    limitInputPixels: 12_000_000,
    failOn: "warning",
  }).timeout({ seconds: 2 });
  const metadata = await image.metadata();
  if (!metadata.format || !IMAGE_FORMATS.has(metadata.format) || (metadata.pages ?? 1) !== 1) return null;

  for (const [edge, quality] of [[600, 78], [600, 62], [480, 55]]) {
    const content = await image.clone().rotate().resize({
      width: edge, height: edge, fit: "inside", withoutEnlargement: true,
    }).flatten({ background: "#ffffff" }).jpeg({ quality }).toBuffer();
    if (content.length <= MAX_OUTPUT_BYTES) {
      return {
        filename: "property-cover.jpg",
        contentType: "image/jpeg",
        cid: `property-cover.${randomUUID()}@hostelhelp`,
        contentDisposition: "inline" as const,
        content,
      };
    }
  }
  return null;
}

/** Optional, recipient-scoped enrichment for already authorized email events. */
export async function loadEmailCover(
  admin: ReturnType<typeof createAdminClient>,
  request: EmailCoverRequest,
  recipient: string,
) {
  try {
    if (!UUID_PATTERN.test(request.propertyId)) return null;
    const signal = AbortSignal.timeout(4_000);
    const client = request.audience === "public" ? getAnonPublicSupabaseClient() : admin;
    let ownerId: string | undefined;

    if (request.audience !== "public") {
      const property = await admin.from("properties").select("owner_id")
        .eq("id", request.propertyId).abortSignal(signal).maybeSingle();
      if (property.error || !property.data?.owner_id) return null;
      ownerId = property.data.owner_id as string;

      const profiles = admin.from("profiles").select("email")
        .eq("is_active", true).is("deleted_at", null);
      const eligible = request.audience === "owner"
        ? profiles.eq("id", ownerId).eq("role", "owner")
        : profiles.eq("role", "admin").eq("email", recipient);
      const account = await eligible.abortSignal(signal).maybeSingle();
      if (account.error || account.data?.email?.trim().toLowerCase() !== recipient) return null;
    }

    // Both metadata and file reads for a seeker use anon RLS, just like the public image route.
    const selected = await client.from("property_images").select("storage_path")
      .eq("property_id", request.propertyId).eq("is_cover", true)
      .order("sort_order").order("id").limit(1).abortSignal(signal).maybeSingle();
    const path = selected.data?.storage_path;
    if (selected.error || typeof path !== "string") return null;
    const [owner, property, filename, extra] = path.split("/");
    if (!UUID_PATTERN.test(owner) || property !== request.propertyId || !filename || extra !== undefined
      || filename.includes("..") || (ownerId && owner !== ownerId)) return null;

    const object = await client.storage.from("property-images").download(path, {}, { signal, cache: "no-store" });
    return object.error || !object.data ? null : await prepareCover(object.data);
  } catch {
    // The optional image must never prevent a transactional email or log private object keys.
    return null;
  }
}
