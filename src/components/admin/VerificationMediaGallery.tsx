"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ExternalLink,
  FileText,
  ImageIcon,
  RefreshCw,
  ShieldCheck,
  Star,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import type { AdminVerificationDetail } from "@/lib/admin/data";

interface VerificationMediaGalleryProps {
  propertyTitle: string;
  images: AdminVerificationDetail["images"];
  verificationRecords: AdminVerificationDetail["verificationRecords"];
  selectedVerificationId: string | null;
}

function getFileNameFromPath(storagePath: string): string {
  const parts = storagePath.split("/");
  return parts[parts.length - 1] || "file";
}

function isImagePath(storagePath: string): boolean {
  const lower = storagePath.toLowerCase();
  return (
    lower.endsWith(".jpg") ||
    lower.endsWith(".jpeg") ||
    lower.endsWith(".png") ||
    lower.endsWith(".webp")
  );
}

/**
 * Renders short-lived signed views for private `property-images` and
 * `verification-evidence` objects without persisting URLs client-side.
 */
export function VerificationMediaGallery({
  propertyTitle,
  images,
  verificationRecords,
  selectedVerificationId,
}: VerificationMediaGalleryProps) {
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();
  const [failedKeys, setFailedKeys] = useState<Record<string, boolean>>({});

  const handleReloadSignedUrls = () => {
    setFailedKeys({});
    startRefresh(() => {
      router.refresh();
    });
  };

  const markFailed = (key: string) => {
    setFailedKeys((prev) => ({ ...prev, [key]: true }));
  };

  const latestRecord =
    verificationRecords.find(
      (record) => record.id === selectedVerificationId
    ) ??
    verificationRecords[0] ??
    null;

  return (
    <div className="min-w-0 space-y-6">
      {/* Property Photos Card */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 space-y-0.5 wrap-anywhere">
              <div className="flex items-center gap-2">
                <ImageIcon className="h-4 w-4 text-primary" aria-hidden="true" />
                <h2 className="text-base font-bold text-foreground">
                  Submitted Property Photos ({images.length})
                </h2>
              </div>
              <p className="text-xs text-muted-foreground">
                Served via short-lived 5-minute signed links from private bucket{" "}
                <code className="font-mono">property-images</code>.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleReloadSignedUrls}
              disabled={isRefreshing}
            >
              <RefreshCw
                className={
                  isRefreshing ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"
                }
                aria-hidden="true"
              />
              <span>{isRefreshing ? "Refreshing..." : "Reload Signed Links"}</span>
            </Button>
          </div>
        </CardHeader>

        <CardContent>
          {images.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-muted/30 p-6 text-center text-sm text-muted-foreground">
              No property photographs are attached to this listing.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {images.map((img) => {
                const isBroken = Boolean(failedKeys[`img:${img.id}`]);
                const canRender = Boolean(img.signedUrl) && !isBroken;

                return (
                  <div
                    key={img.id}
                    className="min-w-0 overflow-hidden rounded-xl border border-border bg-background/50"
                  >
                    <div className="relative aspect-[16/10] w-full bg-muted">
                      {canRender && img.signedUrl ? (
                        <Image
                          src={img.signedUrl}
                          alt={
                            img.altText ||
                            img.caption ||
                            `${propertyTitle} photo ${img.sortOrder + 1}`
                          }
                          fill
                          unoptimized
                          onError={() => markFailed(`img:${img.id}`)}
                          className="object-cover"
                        />
                      ) : (
                        <div className="flex h-full flex-col items-center justify-center gap-2 p-4 text-center text-xs text-muted-foreground">
                          <AlertTriangle
                            className="h-5 w-5 text-amber-700"
                            aria-hidden="true"
                          />
                          <span>
                            Signed image link missing or expired. Click Reload
                            Signed Links above.
                          </span>
                        </div>
                      )}

                      {img.isCover ? (
                        <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-0.5 text-[11px] font-semibold text-primary-foreground shadow-xs">
                          <Star className="h-3 w-3 fill-current" aria-hidden="true" />
                          <span>Cover Photo</span>
                        </span>
                      ) : null}
                    </div>

                    <div className="flex items-center justify-between gap-2 px-3 py-2.5 text-xs">
                      <span className="min-w-0 wrap-anywhere font-medium text-foreground">
                        {img.caption || `Photo #${img.sortOrder + 1}`}
                      </span>
                      {canRender && img.signedUrl ? (
                        <a
                          href={img.signedUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex shrink-0 items-center gap-1 font-semibold text-primary hover:underline"
                        >
                          <span>Open</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Verification Evidence Documents Card */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 space-y-0.5 wrap-anywhere">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                <h2 className="text-base font-bold text-foreground">
                  Private Verification Evidence (
                  {latestRecord?.evidenceItems.length ?? 0})
                </h2>
              </div>
              <p className="text-xs text-muted-foreground">
                Protected documents from private bucket{" "}
                <code className="font-mono">verification-evidence</code>. Links
                expire in 5 minutes and are validated against owner &amp;
                property ownership scope.
              </p>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {latestRecord?.evidenceNotes ? (
            <div className="rounded-xl border border-border/80 bg-muted/40 p-3.5">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Owner Submission Notes
              </p>
              <p className="mt-1 wrap-anywhere whitespace-pre-wrap text-sm text-foreground">
                {latestRecord.evidenceNotes}
              </p>
            </div>
          ) : null}

          {!latestRecord ? (
            <div className="rounded-xl border border-dashed border-border bg-muted/30 p-6 text-center text-sm text-muted-foreground">
              No verification submission exists for this property yet.
            </div>
          ) : latestRecord.evidenceItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-muted/30 p-6 text-center text-sm text-muted-foreground">
              Owner did not attach verification evidence files to this
              submission.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {latestRecord.evidenceItems.map((item, idx) => {
                const fileName = getFileNameFromPath(item.storagePath);
                const isImg = isImagePath(item.storagePath);
                const failKey = `ev:${latestRecord.id}:${idx}`;
                const isBroken = Boolean(failedKeys[failKey]);
                const hasUrl = Boolean(item.signedUrl) && !isBroken;

                return (
                  <div
                    key={item.storagePath}
                    className="flex min-w-0 flex-col justify-between gap-3 rounded-xl border border-border bg-background/60 p-3.5"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                            {isImg ? (
                              <ImageIcon className="h-4 w-4" aria-hidden="true" />
                            ) : (
                              <FileText className="h-4 w-4" aria-hidden="true" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <p className="wrap-anywhere text-sm font-semibold text-foreground">
                              {fileName}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              {isImg ? "Image Evidence" : "PDF / Document"}
                            </p>
                          </div>
                        </div>
                      </div>

                      {isImg ? (
                        <div className="relative aspect-[16/10] w-full overflow-hidden rounded-lg border border-border bg-muted">
                          {hasUrl && item.signedUrl ? (
                            <Image
                              src={item.signedUrl}
                              alt={`Verification evidence document ${fileName}`}
                              fill
                              unoptimized
                              onError={() => markFailed(failKey)}
                              className="object-contain"
                            />
                          ) : (
                            <div className="flex h-full flex-col items-center justify-center gap-1.5 p-3 text-center text-xs text-muted-foreground">
                              <AlertTriangle
                                className="h-4 w-4 text-amber-700"
                                aria-hidden="true"
                              />
                              <span>
                                Signed link unavailable or expired. Reload
                                signed links to retry.
                              </span>
                            </div>
                          )}
                        </div>
                      ) : !hasUrl ? (
                        <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                          <AlertTriangle
                            className="h-4 w-4 shrink-0"
                            aria-hidden="true"
                          />
                          <span>
                            Signed document link unavailable or failed path
                            validation.
                          </span>
                        </div>
                      ) : null}
                    </div>

                    {hasUrl && item.signedUrl ? (
                      <Button asChild variant="outline" size="sm" className="h-auto min-h-8 w-full whitespace-normal py-1.5 text-center">
                        <a
                          href={item.signedUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <span>
                            {isImg ? "Open Full Evidence Image" : "Open PDF Document"}
                          </span>
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      </Button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
