"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { getSafePropertySearchReturn } from "@/lib/discovery/property-detail-helpers";

export function ReturnToSearch() {
  const params = useSearchParams();
  const href = getSafePropertySearchReturn(params.get("from") ?? undefined);
  return href ? <Link className="inline-flex min-h-11 items-center text-sm font-semibold text-primary underline" href={href}>Return to filtered results</Link> : null;
}
