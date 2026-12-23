import { NextResponse } from "next/server";
import { isValidVisitorToken } from "@/lib/analytics/validation";
import { UUID_PATTERN } from "@/lib/discovery/constants";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    // Ignore browser/router prefetch requests so speculative loads never inflate views.
    const purpose = (
      request.headers.get("purpose") ??
      request.headers.get("sec-purpose") ??
      ""
    ).toLowerCase();
    if (
      purpose.includes("prefetch") ||
      request.headers.get("next-router-prefetch") === "1"
    ) {
      return new NextResponse(null, { status: 204 });
    }

    const rawLength = Number(request.headers.get("content-length") ?? 0);
    if (Number.isFinite(rawLength) && rawLength > 1024) {
      return new NextResponse(null, { status: 400 });
    }

    const body = (await request.json().catch(() => null)) as {
      propertyId?: unknown;
      visitorToken?: unknown;
    } | null;

    if (
      !body ||
      typeof body.propertyId !== "string" ||
      !UUID_PATTERN.test(body.propertyId) ||
      !isValidVisitorToken(body.visitorToken)
    ) {
      return new NextResponse(null, { status: 400 });
    }

    const supabase = await createClient();
    await supabase.rpc("record_public_property_view", {
      p_property_id: body.propertyId,
      p_visitor_token: body.visitorToken,
    });
    // Never interrupt browsing if tracking RPC is unapplied or deduplicated.
    return new NextResponse(null, { status: 204 });
  } catch {
    return new NextResponse(null, { status: 204 });
  }
}
