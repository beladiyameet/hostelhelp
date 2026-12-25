"use client";

import { SECURE_UPLOADS_UNAVAILABLE, uploadValidatedFile } from "@/lib/security/upload-client";
import { MAX_EDUCATIONAL_PDF_PAGES, uploadByteLimit, type UploadMode } from "@/lib/security/upload-policy";
import { removeEvidenceObjects } from "@/lib/owner/evidence-removal";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import Image from "next/image";
import {
  AlertCircle,
  Archive,
  CheckCircle2,
  Clock,
  FileCheck2,
  Loader2,
  RotateCcw,
  Send,
  Trash2,
  Upload,
} from "lucide-react";
import {
  deleteDraftPropertyAction,
  reopenPropertyAsDraftAction,
  submitPropertyForVerificationAction,
  togglePropertyArchiveAction,
  type OwnerActionState,
} from "@/app/owner/actions";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import type { OwnerPropertyDetail } from "@/lib/owner/data";
import {
  ALLOWED_VERIFICATION_EVIDENCE_MIME_TYPES,
  MAX_VERIFICATION_EVIDENCE_BYTES,
} from "@/lib/owner/validation";

const INITIAL_STATE: OwnerActionState = { status: "idle" };

type EvidenceAttachment = { label: string; paths: string[]; removalPending?: boolean };
type PdfPreview = EvidenceAttachment & { pages: { file: File; url: string }[] };

interface PropertyVerificationPanelProps {
  property: OwnerPropertyDetail;
  uploadMode: UploadMode;
  hostedUploadLimit: boolean;
  ownerId: string;
  initialHostDisplayName: string | null;
  onNavigate?: (section: "rooms" | "photos" | "brand") => void;
}

/**
 * Property submission readiness, verification-evidence uploader, lifecycle actions,
 * and verification submission history panel.
 */
export function PropertyVerificationPanel({
  property,
  uploadMode,
  hostedUploadLimit,
  initialHostDisplayName,
  onNavigate,
}: PropertyVerificationPanelProps) {
  const [state, formAction, isSubmitting] = useActionState(
    submitPropertyForVerificationAction,
    INITIAL_STATE
  );
  const [hostDisplayName, setHostDisplayName] = useState(
    initialHostDisplayName ?? ""
  );
  const [evidenceNotes, setEvidenceNotes] = useState("");
  const [attachments, setAttachments] = useState<EvidenceAttachment[]>([]);
  const [pdfPreview, setPdfPreview] = useState<PdfPreview | null>(null);
  const previewUrls = useRef(new Set<string>());
  const removalPending = attachments.some((item) => item.removalPending);
  const uploadsEnabled = uploadMode !== "disabled";
  const educational = uploadMode === "educational";
  const maxBytes = uploadByteLimit(uploadMode, MAX_VERIFICATION_EVIDENCE_BYTES, hostedUploadLimit);
  const maxMiB = maxBytes / (1024 * 1024);

  useEffect(() => {
    const urls = previewUrls.current;
    return () => {
      for (const url of urls) URL.revokeObjectURL(url);
      urls.clear();
    };
  }, []);
  const [evidenceUploadError, setEvidenceUploadError] = useState<string | null>(
    null
  );
  const [isUploadingEvidence, setIsUploadingEvidence] = useState(false);

  const [confirmAction, setConfirmAction] = useState<
    "reopen" | "archive" | "restore" | "delete" | null
  >(null);
  const [lifecycleState, setLifecycleState] = useState<OwnerActionState>({
    status: "idle",
  });
  const [isLifecyclePending, startLifecycle] = useTransition();

  const handleEvidenceSelect = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    if (!uploadsEnabled || isSubmitting || isUploadingEvidence || pdfPreview) return;
    const files = Array.from(event.target.files ?? []);
    if (files.length === 0) return;
    event.currentTarget.value = "";

    setEvidenceUploadError(null);
    if (educational && files.some((file) => file.type === "application/pdf" || /\.pdf$/i.test(file.name))) {
      if (files.length !== 1) {
        setEvidenceUploadError("Select one PDF by itself to preview every page before uploading.");
        return;
      }
      setIsUploadingEvidence(true);
      try {
        const { renderEvidencePdf } = await import("@/lib/security/educational-pdf");
        const rendered = await renderEvidencePdf(files[0]);
        const pages = rendered.map((file) => {
          const url = URL.createObjectURL(file);
          previewUrls.current.add(url);
          return { file, url };
        });
        setPdfPreview({ label: files[0].name, paths: [], pages });
      } catch (error) {
        setEvidenceUploadError(error instanceof Error
          ? `PDF conversion failed. ${error.message} You can upload JPEG or PNG copies instead.`
          : "PDF conversion failed. You can upload JPEG or PNG copies instead.");
      } finally {
        setIsUploadingEvidence(false);
      }
      return;
    }
    setIsUploadingEvidence(true);

    const added: EvidenceAttachment[] = [];
    const errors: string[] = [];
    try {
      for (const file of files) {
        if (
          !ALLOWED_VERIFICATION_EVIDENCE_MIME_TYPES.includes(
            file.type as (typeof ALLOWED_VERIFICATION_EVIDENCE_MIME_TYPES)[number]
          )
        ) {
          errors.push(
            `${file.name}: unsupported type (${file.type || "unknown"}). Use JPEG, PNG, or PDF.`
          );
          continue;
        }
        if (file.size <= 0 || file.size > maxBytes) {
          errors.push(`${file.name}: choose a nonempty file up to ${maxMiB} MiB.`);
          continue;
        }

        const result = await uploadValidatedFile(property.id, "evidence", file);
        if (!result.path) {
          errors.push(`${file.name}: ${result.error}`);
        } else {
          added.push({ label: file.name, paths: [result.path] });
        }
      }
    } catch {
      errors.push("Upload interrupted. Check the documents before retrying.");
    }
    if (added.length > 0) setAttachments((prev) => [...prev, ...added]);
    if (errors.length > 0) setEvidenceUploadError(errors.join(" "));
    setIsUploadingEvidence(false);
  };

  const clearPreview = (preview: PdfPreview) => {
    for (const { url } of preview.pages) {
      URL.revokeObjectURL(url);
      previewUrls.current.delete(url);
    }
    setPdfPreview(null);
  };

  const uploadPreview = async () => {
    if (!pdfPreview || pdfPreview.removalPending || isSubmitting || isUploadingEvidence) return;
    const paths = [...pdfPreview.paths];
    setIsUploadingEvidence(true);
    setEvidenceUploadError(null);
    try {
      for (let i = paths.length; i < pdfPreview.pages.length; i++) {
        const result = await uploadValidatedFile(property.id, "evidence", pdfPreview.pages[i].file);
        if (!result.path) throw new Error(`Page ${i + 1}: ${result.error}`);
        paths.push(result.path);
      }
      setAttachments((prev) => [...prev, { label: pdfPreview.label, paths }]);
      clearPreview(pdfPreview);
    } catch (error) {
      setPdfPreview({ ...pdfPreview, paths });
      setEvidenceUploadError(error instanceof Error
        ? `${error.message} Retry to finish attaching every page.`
        : "Upload interrupted. Retry to finish attaching every page.");
    } finally {
      setIsUploadingEvidence(false);
    }
  };

  const removeEvidence = async (attachment: EvidenceAttachment, preview?: PdfPreview) => {
    if (isSubmitting || isUploadingEvidence) return;
    setEvidenceUploadError(null);
    setIsUploadingEvidence(true);
    try {
      const remaining = await removeEvidenceObjects(
        attachment.paths,
        (paths) => createClient().storage.from("verification-evidence").remove(paths),
      );
      if (remaining.length > 0) {
        const pending = { paths: remaining, removalPending: true };
        if (preview) setPdfPreview({ ...preview, ...pending });
        else setAttachments((prev) => prev.map((item) => item === attachment ? { ...item, ...pending } : item));

        const confirmedCount = attachment.paths.length - remaining.length;
        setEvidenceUploadError(
          `Confirmed removal of ${confirmedCount} of ${attachment.paths.length} files. Retry removal for the remaining ${remaining.length}.`,
        );
        return;
      }

      if (preview) clearPreview(preview);
      else setAttachments((prev) => prev.filter((item) => item !== attachment));
    } finally {
      setIsUploadingEvidence(false);
    }
  };

  const runLifecycleAction = () => {
    if (!confirmAction) return;
    startLifecycle(async () => {
      let res: OwnerActionState = { status: "idle" };
      if (confirmAction === "reopen") {
        res = await reopenPropertyAsDraftAction(property.id);
      } else if (confirmAction === "archive") {
        res = await togglePropertyArchiveAction(property.id, true);
      } else if (confirmAction === "restore") {
        res = await togglePropertyArchiveAction(property.id, false);
      } else if (confirmAction === "delete") {
        res = await deleteDraftPropertyAction(property.id);
      }
      setLifecycleState(res);
      setConfirmAction(null);
    });
  };

  const checklist = [
    {
      label: "Host Brand Name set on owner profile",
      ok:
        property.readiness.hasHostDisplayName ||
        hostDisplayName.trim().length >= 2,
      target: "brand" as const,
    },
    {
      label: "At least 1 property image uploaded",
      ok: property.readiness.hasImage,
      target: "photos" as const,
    },
    {
      label:
        "At least 1 active room option with available beds > 0 and Available enabled",
      ok: property.readiness.hasAvailableRoom,
      target: "rooms" as const,
    },
  ];

  const canSubmitWithBrandInput =
    !property.hasPendingVerification &&
    property.archived_at === null &&
    (property.status === "draft" || property.status === "rejected") &&
    property.readiness.hasImage &&
    property.readiness.hasAvailableRoom &&
    hostDisplayName.trim().length >= 2;

  return (
    <div className="space-y-5">
      {/* Submission Form (Draft or Rejected) */}
      {(property.status === "draft" || property.status === "rejected") &&
      property.archived_at === null &&
      !property.hasPendingVerification ? (
        <form
          action={formAction}
          onSubmit={(event) => {
            if (isUploadingEvidence || pdfPreview || removalPending) event.preventDefault();
          }}
          className="space-y-5 rounded-2xl border border-border bg-card p-6 shadow-xs"
        >
          <input type="hidden" name="propertyId" value={property.id} />
          {attachments.flatMap((item) => item.removalPending ? [] : item.paths).map((p) => (
            <input key={p} type="hidden" name="evidencePaths" value={p} />
          ))}

          <div>
            <h3 className="text-base font-bold text-foreground">
              Submit for Admin Verification
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Once submitted, your listing enters{" "}
              <strong>Pending Verification</strong> and material fields,
              images, and room specs freeze until moderation review completes.
            </p>
          </div>

          <ul className="space-y-2 rounded-xl border border-border bg-muted/40 p-4 text-sm">
            {checklist.map((item) => (
              <li key={item.label} className="flex items-center gap-2.5">
                {item.ok ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
                )}
                <span
                  className={
                    item.ok
                      ? "font-medium text-foreground"
                      : "font-medium text-amber-900"
                  }
                >
                  {item.label}
                </span>
                {!item.ok && onNavigate ? (
                  <button
                    type="button"
                    onClick={() => onNavigate(item.target)}
                    className="ml-auto text-xs font-bold text-primary hover:underline"
                  >
                    Fix
                  </button>
                ) : null}
              </li>
            ))}
          </ul>

          <div>
            <label
              htmlFor="submit-host-brand"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
            >
              Host Brand Name *
            </label>
            <input
              id="submit-host-brand"
              name="hostDisplayName"
              type="text"
              required
              minLength={2}
              value={hostDisplayName}
              onChange={(e) => setHostDisplayName(e.target.value)}
              placeholder="e.g. Scholars Residency Group"
              className="h-10 w-full max-w-md rounded-xl border border-input bg-background px-3.5 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="submit-evidence-notes"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
            >
              Verification Notes for Admin Reviewer (Optional)
            </label>
            <textarea
              id="submit-evidence-notes"
              name="evidenceNotes"
              rows={3}
              value={evidenceNotes}
              onChange={(e) => setEvidenceNotes(e.target.value)}
              placeholder="Optional notes on property license, electricity bill, or visiting hours for verification..."
              className="w-full rounded-xl border border-input bg-background p-3 text-sm"
            />
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Supporting Ownership / Registration Proof (Optional · JPEG, PNG,
              or PDF, max {maxMiB} MiB)
            </span>
            {educational && (
              <p className="text-xs text-muted-foreground">
                Educational deployment. Use fictional or redacted documents. PDFs up to {MAX_EDUCATIONAL_PDF_PAGES} pages
                are converted to image copies that do not preserve digital signatures.
              </p>
            )}
            {uploadsEnabled ? (
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-background px-4 py-2 text-xs font-semibold text-foreground hover:bg-muted">
                {isUploadingEvidence ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4 text-primary" />
                )}
                <span>
                  {isUploadingEvidence
                    ? "Preparing or uploading proof..."
                    : "Upload Verification Document"}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,application/pdf"
                  multiple
                  disabled={isUploadingEvidence || isSubmitting || Boolean(pdfPreview)}
                  onChange={handleEvidenceSelect}
                  className="sr-only"
                />
              </label>
            ) : (
              <p role="status" className="rounded-xl border border-border bg-muted px-4 py-3 text-sm">
                {SECURE_UPLOADS_UNAVAILABLE} You can still submit a listing that already meets the verification checklist.
              </p>
            )}

            {pdfPreview && (
              <fieldset className="space-y-3 rounded-xl border border-border bg-muted/40 p-3">
                <legend className="px-1 text-xs font-semibold">PDF page preview</legend>
                <p className="break-all text-xs text-muted-foreground">
                  {pdfPreview.label} · {pdfPreview.pages.length} {pdfPreview.pages.length === 1 ? "page" : "pages"}.
                  Check that every page is legible before uploading.
                </p>
                <ol className="grid gap-3 sm:grid-cols-2">
                  {pdfPreview.pages.map(({ url }, i) => (
                    <li key={url} className="rounded-lg border border-border bg-card p-2">
                      <a href={url} target="_blank" rel="noopener noreferrer" className="block text-xs underline">
                        <Image src={url} alt={`Converted page ${i + 1}`} width={400} height={400}
                          unoptimized className="h-40 w-full object-contain" />
                        View page {i + 1} at full size
                      </a>
                    </li>
                  ))}
                </ol>
                <div className="flex flex-wrap gap-2">
                  {!pdfPreview.removalPending && (
                    <Button type="button" size="sm" onClick={uploadPreview} disabled={isUploadingEvidence || isSubmitting}>
                      {pdfPreview.paths.length ? "Retry remaining pages" : "Upload all pages"}
                    </Button>
                  )}
                  <Button type="button" size="sm" variant="outline" onClick={() => removeEvidence(pdfPreview, pdfPreview)}
                    disabled={isUploadingEvidence || isSubmitting}>
                    {pdfPreview.removalPending ? "Retry removal" : "Discard preview"}
                  </Button>
                </div>
              </fieldset>
            )}

            {evidenceUploadError ? (
              <p role="alert" className="text-xs font-medium text-red-700">
                {evidenceUploadError}
              </p>
            ) : null}

            {attachments.length > 0 ? (
              <ul className="space-y-1.5 pt-1">
                {attachments.map((attachment) => (
                  <li
                    key={attachment.paths[0]}
                    className="flex items-center justify-between rounded-lg border border-border bg-background px-3 py-1.5 text-xs"
                  >
                    <span className="flex items-center gap-2 truncate">
                      <FileCheck2 className="h-3.5 w-3.5 text-primary" />
                      <span className="truncate">{attachment.label}{attachment.paths.length > 1 ? ` (${attachment.paths.length} pages)` : ""}</span>
                    </span>
                    <button
                      type="button"
                      disabled={isSubmitting || isUploadingEvidence}
                      onClick={() => removeEvidence(attachment)}
                      className="font-semibold text-red-700 hover:underline cursor-pointer"
                    >
                      {attachment.removalPending ? "Retry removal" : "Remove"}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          {state.status === "error" && state.message ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-900"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{state.message}</span>
            </div>
          ) : null}

          {state.status === "success" && state.message ? (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{state.message}</span>
            </div>
          ) : null}

          <div className="flex items-center justify-between border-t border-border pt-4">
            <span className="text-xs text-muted-foreground">
              {canSubmitWithBrandInput
                ? "All prerequisites satisfied."
                : "Complete the missing checklist items above to submit."}
            </span>
            <Button
              type="submit"
              disabled={!canSubmitWithBrandInput || isSubmitting || isUploadingEvidence || Boolean(pdfPreview) || removalPending}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Submitting...</span>
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  <span>Submit for Verification</span>
                </>
              )}
            </Button>
          </div>
        </form>
      ) : (
        <div className="rounded-2xl border border-border bg-card p-6 shadow-xs">
          <div className="flex items-start gap-3">
            <Clock className="mt-0.5 h-5 w-5 text-primary" />
            <div>
              <h3 className="text-base font-bold text-foreground">
                {property.status === "pending"
                  ? "Awaiting Admin Verification"
                  : property.status === "approved"
                    ? "Verified & Approved"
                    : property.archived_at
                      ? "Property Archived"
                      : "Listing Suspended"}
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">
                {property.status === "pending"
                  ? `Your submission has been in the admin moderation queue for ${property.pendingAgeDays ?? 0} day(s). Material edits, photos, and room additions stay frozen until review completes.`
                  : property.status === "approved"
                    ? "Admin approval is active. You can manage live bed counts and availability or move the listing back to Draft if you need to edit core details or photos."
                    : property.archived_at
                      ? "Restore this listing to Draft before submitting."
                      : "Suspended listings cannot be resubmitted by owners."}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Lifecycle Controls */}
      <div className="rounded-2xl border border-border bg-card p-5 shadow-xs space-y-3">
        <h3 className="text-sm font-bold text-foreground">Listing Actions</h3>

        {lifecycleState.status === "error" && lifecycleState.message ? (
          <p className="text-xs font-medium text-red-700">
            {lifecycleState.message}
          </p>
        ) : null}
        {lifecycleState.status === "success" && lifecycleState.message ? (
          <p className="text-xs font-medium text-emerald-700">
            {lifecycleState.message}
          </p>
        ) : null}

        <div className="flex flex-wrap gap-2.5">
          {property.permissions.canReopenDraft ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setConfirmAction("reopen")}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Move to Draft to Edit</span>
            </Button>
          ) : null}

          {!property.archived_at &&
          !property.hasPendingVerification &&
          property.status !== "suspended" ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setConfirmAction("archive")}
            >
              <Archive className="h-3.5 w-3.5" />
              <span>Archive Listing</span>
            </Button>
          ) : null}

          {property.archived_at && property.status !== "suspended" ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setConfirmAction("restore")}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Restore from Archive</span>
            </Button>
          ) : null}

          {property.permissions.canDeleteProperty ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setConfirmAction("delete")}
              className="text-red-700 hover:bg-red-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete Draft</span>
            </Button>
          ) : null}
        </div>

        {confirmAction ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950">
            <span>
              {confirmAction === "delete"
                ? "Permanently delete this draft property and its photos? This cannot be undone."
                : confirmAction === "reopen"
                  ? "Moving an approved listing back to Draft clears its verified badge until re-approved. Continue?"
                  : confirmAction === "archive"
                    ? "Archive this listing and hide it from availability?"
                    : "Restore this archived listing back to Draft?"}
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                disabled={isLifecyclePending}
                onClick={runLifecycleAction}
              >
                {isLifecyclePending ? "Processing..." : "Confirm"}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setConfirmAction(null)}
              >
                Cancel
              </Button>
            </div>
          </div>
        ) : null}
      </div>

      {/* Verification History */}
      <div className="rounded-2xl border border-border bg-card p-6 shadow-xs space-y-3">
        <h3 className="text-base font-bold text-foreground">
          Verification History ({property.verificationRecords.length})
        </h3>
        {property.verificationRecords.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            No verification submissions yet.
          </p>
        ) : (
          <div className="space-y-3">
            {property.verificationRecords.map((vr) => (
              <div
                key={vr.id}
                className="rounded-xl border border-border bg-background p-4 text-xs space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold uppercase tracking-wide text-foreground">
                    Decision: {vr.decision.replace("_", " ")}
                  </span>
                  <span className="text-muted-foreground">
                    Submitted{" "}
                    {new Date(vr.created_at).toLocaleString("en-IN", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </span>
                </div>
                {vr.evidence_notes ? (
                  <p className="text-muted-foreground">
                    <strong>Owner notes:</strong> {vr.evidence_notes}
                  </p>
                ) : null}
                {vr.review_notes ? (
                  <p className="rounded-lg bg-muted/60 px-2.5 py-1.5 text-foreground">
                    <strong>Admin review notes:</strong> {vr.review_notes}
                  </p>
                ) : null}
                {vr.signedEvidenceUrls.length > 0 ? (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {vr.signedEvidenceUrls.map((ev) =>
                      ev.signedUrl ? (
                        <a
                          key={ev.path}
                          href={ev.signedUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-[11px] font-semibold text-primary hover:underline"
                        >
                          <FileCheck2 className="h-3 w-3" />
                          <span>{ev.path.split("/").pop()}</span>
                        </a>
                      ) : null
                    )}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
