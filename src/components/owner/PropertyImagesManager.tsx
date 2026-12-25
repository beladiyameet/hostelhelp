"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Star,
  Trash2,
  Upload,
} from "lucide-react";
import {
  deletePropertyImageAction,
  registerPropertyImageAction,
  updatePropertyImageAction,
} from "@/app/owner/actions";
import { Button } from "@/components/ui/button";
import { SECURE_UPLOADS_UNAVAILABLE, uploadValidatedFile } from "@/lib/security/upload-client";
import { uploadByteLimit, type UploadMode } from "@/lib/security/upload-policy";
import type { OwnerPropertyImage } from "@/lib/owner/data";
import {
  ALLOWED_PROPERTY_IMAGE_MIME_TYPES,
  MAX_PROPERTY_IMAGE_BYTES,
  type DbPropertyStatus,
} from "@/lib/owner/validation";

interface PropertyImagesManagerProps {
  propertyId: string;
  ownerId: string;
  propertyStatus: DbPropertyStatus;
  hasPendingVerification: boolean;
  canUploadImages: boolean;
  uploadMode: UploadMode;
  hostedUploadLimit: boolean;
  images: OwnerPropertyImage[];
}

interface PendingUploadItem {
  uploadedPath?: string;
  id: string;
  file: File;
  previewUrl: string;
  caption: string;
  status?: "pending" | "failed";
  error?: string;
}

/**
 * Private property-images Storage uploader and metadata manager.
 */
export function PropertyImagesManager({
  propertyId,
  propertyStatus,
  hasPendingVerification,
  canUploadImages,
  uploadMode,
  hostedUploadLimit,
  images,
}: PropertyImagesManagerProps) {
  const router = useRouter();
  const uploadsEnabled = uploadMode !== "disabled";
  const maxBytes = uploadByteLimit(uploadMode, MAX_PROPERTY_IMAGE_BYTES, hostedUploadLimit);
  const maxMiB = maxBytes / (1024 * 1024);
  const [queued, setQueued] = useState<PendingUploadItem[]>([]);
  const previewUrls = useRef(new Set<string>());
  useEffect(() => {
    const urls = previewUrls.current;
    return () => { for (const url of urls) URL.revokeObjectURL(url); urls.clear(); };
  }, []);

  function releasePreview(url: string) {
    URL.revokeObjectURL(url);
    previewUrls.current.delete(url);
  }
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{
    completed: number;
    total: number;
  } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isMutating, startMutation] = useTransition();

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (!uploadsEnabled || !canUploadImages) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    const files = Array.from(event.target.files ?? []);
    if (files.length === 0) return;

    const accepted: PendingUploadItem[] = [];
    const errors: string[] = [];

    for (const file of files) {
      if (
        !ALLOWED_PROPERTY_IMAGE_MIME_TYPES.includes(
          file.type as (typeof ALLOWED_PROPERTY_IMAGE_MIME_TYPES)[number]
        )
      ) {
        errors.push(
          `${file.name}: unsupported format (${file.type || "unknown"}). Use JPEG, PNG, or WebP.`
        );
        continue;
      }
      if (file.size <= 0 || file.size > maxBytes) {
        errors.push(`${file.name}: exceeds the ${maxMiB} MiB image size limit.`);
        continue;
      }
      const previewUrl = URL.createObjectURL(file);
      previewUrls.current.add(previewUrl);
      accepted.push({
        id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        previewUrl,
        caption: "",
        status: "pending",
      });
    }

    if (errors.length > 0) {
      setErrorMsg(errors.join(" "));
    }
    if (accepted.length > 0) {
      setQueued((prev) => [...prev, ...accepted]);
    }
    event.target.value = "";
  };

  const removeQueued = (itemId: string) => {
    if (isUploading) return;
    const target = queued.find((item) => item.id === itemId);
    if (target) releasePreview(target.previewUrl);
    setQueued((items) => items.filter((item) => item.id !== itemId));
  };

  const handleUploadAll = async () => {
    if (isUploading || queued.length === 0 || !canUploadImages || !uploadsEnabled) return;
    setIsUploading(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    let uploadedCount = 0;
    const failedMessages: string[] = [];
    const remaining: PendingUploadItem[] = [];
    setUploadProgress({ completed: 0, total: queued.length });

    for (let idx = 0; idx < queued.length; idx++) {
      const item = queued[idx];
      let uploadedPath = item.uploadedPath;
      try {
        const result = uploadedPath ? { path: uploadedPath, error: null } : await uploadValidatedFile(propertyId, "image", item.file);
        const storagePath = result.path;
        if (!storagePath) {
          failedMessages.push(`${item.file.name}: ${result.error}`);
          remaining.push({
            ...item,
            status: "failed",
            error: "Upload failed. Try again.",
          });
          setUploadProgress({
            completed: uploadedCount,
            total: queued.length,
          });
          continue;
        }

        uploadedPath = storagePath;
        const regRes = await registerPropertyImageAction({
          propertyId,
          storagePath,
          caption: item.caption,
          altText: item.caption || item.file.name,
          makeCover: images.length === 0 && uploadedCount === 0,
          sortOrder: images.length + uploadedCount,
        });

        if (regRes.status === "error") {
          failedMessages.push(
            `${item.file.name}: ${regRes.message ?? "Failed to save metadata."}`
          );
          remaining.push({
            ...item, uploadedPath,
            status: "failed",
            error: regRes.message ?? "Failed to save metadata.",
          });
        } else {
          uploadedCount += 1;
          releasePreview(item.previewUrl);
        }
        setUploadProgress({
          completed: uploadedCount,
          total: queued.length,
        });
      } catch {
        const message = "Upload could not be confirmed. Check the saved photos before retrying.";
        failedMessages.push(item.file.name + ": " + message);
        remaining.push({ ...item, uploadedPath, status: "failed", error: message });
      }
    }

    setQueued(remaining);
    setIsUploading(false);

    if (failedMessages.length > 0) {
      setErrorMsg(failedMessages.join(" "));
    }
    if (uploadedCount > 0) {
      setSuccessMsg(`Uploaded ${uploadedCount} photo(s) securely.`);
      router.refresh();
    }
  };

  const handleSetCover = (imageId: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    startMutation(async () => {
      const res = await updatePropertyImageAction({
        propertyId,
        imageId,
        makeCover: true,
      });
      if (res.status === "error") setErrorMsg(res.message ?? "Failed.");
      else {
        setSuccessMsg("Cover photo updated.");
        router.refresh();
      }
    });
  };

  const handleDelete = (imageId: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    startMutation(async () => {
      const res = await deletePropertyImageAction(propertyId, imageId);
      setConfirmDeleteId(null);
      if (res.status === "error") setErrorMsg(res.message ?? "Delete failed.");
      else {
        setSuccessMsg("Photo deleted.");
        router.refresh();
      }
    });
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-border bg-card p-6 shadow-xs space-y-4">
        <div>
          <h3 className="text-base font-bold text-foreground">
            Property Photos ({images.length})
          </h3>
          <p className="text-xs text-muted-foreground">
            Photos are stored in the private <code>property-images</code>{" "}
            bucket (JPEG, PNG, or WebP, max {maxMiB} MiB per photo) and viewed via
            short-lived signed URLs.
          </p>
        </div>

        {!uploadsEnabled && (
          <p role="status" className="rounded-xl border border-border bg-muted px-4 py-3 text-sm">
            {SECURE_UPLOADS_UNAVAILABLE} Existing photos are still available.
          </p>
        )}

        {!canUploadImages ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950">
            Uploading or removing photos is locked while this listing is{" "}
            <strong>{propertyStatus}</strong>. Move an approved listing back to
            Draft to upload replacement photos.
          </div>
        ) : uploadsEnabled ? (
          <div className="space-y-4">
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border bg-muted/30 p-6 text-center transition-colors hover:border-primary/60 hover:bg-secondary/30">
              <ImagePlus className="h-7 w-7 text-primary" />
              <span className="text-sm font-semibold text-foreground">
                Select property images to upload
              </span>
              <span className="text-xs text-muted-foreground">
                Supports multiple JPEG, PNG, or WebP files (up to {maxMiB} MiB each)
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                disabled={isUploading}
                onChange={handleFileSelect}
                className="sr-only"
              />
            </label>

            {queued.length > 0 ? (
              <div className="space-y-3 rounded-xl border border-border bg-background p-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-semibold uppercase text-muted-foreground">
                    Ready to upload ({queued.length})
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    disabled={isUploading}
                    onClick={handleUploadAll}
                  >
                    {isUploading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Uploading...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="h-4 w-4" />
                        <span>
                          {queued.some((item) => item.status === "failed")
                            ? "Retry Failed Photos"
                            : "Upload Selected Photos"}
                        </span>
                      </>
                    )}
                  </Button>
                </div>

                {uploadProgress ? (
                  <p
                    role="status"
                    className="text-xs font-medium text-muted-foreground"
                  >
                    Completed {uploadProgress.completed} of{" "}
                    {uploadProgress.total} files
                  </p>
                ) : null}

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {queued.map((item) => (
                    <div
                      key={item.id}
                      className="overflow-hidden rounded-xl border border-border bg-card p-2.5 space-y-2"
                    >
                      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-lg bg-muted">
                        <Image
                          src={item.previewUrl}
                          alt={item.file.name}
                          fill
                          unoptimized
                          className="object-cover"
                        />
                      </div>
                      <input
                        type="text"
                        value={item.caption}
                        onChange={(e) =>
                          setQueued((prev) =>
                            prev.map((q) =>
                              q.id === item.id
                                ? { ...q, caption: e.target.value }
                                : q
                            )
                          )
                        }
                        placeholder="Optional caption..."
                        className="h-8 w-full rounded-lg border border-input bg-background px-2.5 text-xs"
                      />
                      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                        <span className="truncate">{item.file.name}</span>
                        <button
                          type="button"
                          onClick={() => removeQueued(item.id)}
                          className="font-semibold text-red-700 hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                      {item.status === "failed" ? (
                        <p className="text-[11px] font-medium text-red-700">
                          Retry needed: {item.error}
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        {errorMsg ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-900"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        ) : null}

        {successMsg ? (
          <div
            role="status"
            className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        ) : null}
      </div>

      {images.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {images.map((img) => {
            const canDeleteImg =
              !hasPendingVerification &&
              propertyStatus !== "suspended" &&
              !(
                (propertyStatus === "approved" ||
                  propertyStatus === "pending") &&
                images.length <= 1
              );

            return (
              <div
                key={img.id}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-border bg-card p-3 shadow-xs space-y-3"
              >
                <div className="space-y-2">
                  <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-muted">
                    {img.signedUrl ? (
                      <Image
                        src={img.signedUrl}
                        alt={img.alt_text ?? img.caption ?? "Property photo"}
                        fill
                        unoptimized
                        className="object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                        <div className="space-y-2 text-center">
                          <p>Signed preview unavailable</p>
                          <button
                            type="button"
                            onClick={() => router.refresh()}
                            className="font-semibold text-primary hover:underline"
                          >
                            Refresh preview
                          </button>
                        </div>
                      </div>
                    )}
                    {img.is_cover ? (
                      <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-0.5 text-[11px] font-semibold text-primary-foreground shadow-xs">
                        <Star className="h-3 w-3 fill-current" />
                        <span>Cover</span>
                      </span>
                    ) : null}
                  </div>
                  <p className="truncate text-xs text-muted-foreground">
                    {img.caption || "No caption"} · Order #{img.sort_order + 1}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5">
                  {!img.is_cover && !hasPendingVerification ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isMutating}
                      onClick={() => handleSetCover(img.id)}
                      className="h-8 text-xs"
                    >
                      Set as Cover
                    </Button>
                  ) : (
                    <span className="text-[11px] font-medium text-muted-foreground">
                      {img.is_cover ? "Primary cover image" : ""}
                    </span>
                  )}

                  {canDeleteImg ? (
                    confirmDeleteId === img.id ? (
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={isMutating}
                          onClick={() => handleDelete(img.id)}
                          className="h-7 border-red-300 text-xs text-red-700"
                        >
                          Delete
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setConfirmDeleteId(null)}
                          className="h-7 text-xs"
                        >
                          Cancel
                        </Button>
                      </div>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setConfirmDeleteId(img.id)}
                        className="h-8 text-xs text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Remove</span>
                      </Button>
                    )
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
