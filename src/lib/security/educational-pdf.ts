import {
  MAX_EDUCATIONAL_PDF_INPUT_BYTES,
  MAX_EDUCATIONAL_PDF_PAGES,
  VERCEL_UPLOAD_BYTES,
} from "@/lib/security/upload-policy";

const MAX_PAGE_EDGE = 2000;
const CONVERSION_TIMEOUT_MS = 25_000;

export async function renderEvidencePdf(file: File): Promise<File[]> {
  if (file.type !== "application/pdf" || !file.name.toLowerCase().endsWith(".pdf")) {
    throw new Error("Select a PDF document.");
  }
  if (file.size === 0 || file.size > MAX_EDUCATIONAL_PDF_INPUT_BYTES) {
    throw new Error("Choose a PDF up to 4 MiB.");
  }

  const data = new Uint8Array(await file.arrayBuffer());
  if (!/^%PDF-[12]\.\d/.test(new TextDecoder().decode(data.subarray(0, 12)))) {
    throw new Error("The selected file does not have a valid PDF header.");
  }

  const { AnnotationMode, getDocument, PDFWorker } = await import("pdfjs-dist");
  const worker = new Worker(
    new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url),
    { type: "module" }
  );
  let loading: ReturnType<typeof getDocument> | undefined;
  let pdfWorker: ReturnType<typeof PDFWorker.create> | undefined;
  let activeRender: { cancel(): void } | undefined;
  let deadline: ReturnType<typeof setTimeout> | undefined;
  const canvas = document.createElement("canvas");
  try {
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("PDF rendering is unavailable in this browser.");

    pdfWorker = PDFWorker.create({ port: worker });
    loading = getDocument({
      data,
      worker: pdfWorker,
      stopAtErrors: true,
      useWasm: false,
      useWorkerFetch: false,
      maxImageSize: 12_000_000,
      canvasMaxAreaInBytes: 32 * 1024 * 1024,
      enableXfa: false,
    });
    const task = loading;
    const bounded = new Promise<never>((_, reject) => {
      deadline = setTimeout(() => reject(new Error("PDF conversion timed out. Try a simpler document.")), CONVERSION_TIMEOUT_MS);
      worker.addEventListener("error", () => reject(new Error("The PDF worker could not start.")), { once: true });
    });
    const pdf = await Promise.race([task.promise, bounded]);
    if (pdf.numPages < 1 || pdf.numPages > MAX_EDUCATIONAL_PDF_PAGES) {
      throw new Error(`Choose a PDF with up to ${MAX_EDUCATIONAL_PDF_PAGES} pages. No pages were uploaded.`);
    }

    const pages: File[] = [];
    for (let index = 1; index <= pdf.numPages; index += 1) {
      const page = await Promise.race([pdf.getPage(index), bounded]);
      const original = page.getViewport({ scale: 1 });
      const edge = Math.max(original.width, original.height);
      if (!Number.isFinite(edge) || edge <= 0 || original.width <= 0 || original.height <= 0) {
        throw new Error(`Page ${index} has unsupported dimensions.`);
      }
      const viewport = page.getViewport({ scale: Math.min(3, MAX_PAGE_EDGE / edge) });
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const rendering = page.render({ canvas, canvasContext: context, viewport, annotationMode: AnnotationMode.ENABLE });
      activeRender = rendering;
      await Promise.race([rendering.promise, bounded]);
      activeRender = undefined;

      const blob = await Promise.race([
        new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92)),
        bounded,
      ]);
      if (!blob || blob.type !== "image/jpeg" || blob.size === 0 || blob.size > VERCEL_UPLOAD_BYTES) {
        throw new Error(`Page ${index} could not be saved within the 4 MiB upload limit.`);
      }
      pages.push(new File([blob], `page-${index}.jpg`, { type: "image/jpeg" }));
      page.cleanup();
      canvas.width = 0;
      canvas.height = 0;
    }
    return pages;
  } finally {
    clearTimeout(deadline);
    activeRender?.cancel();
    canvas.width = 0;
    canvas.height = 0;
    let cleanupDeadline: ReturnType<typeof setTimeout> | undefined;
    try {
      if (loading) await Promise.race([
        loading.destroy().catch(() => {}),
        new Promise<void>((resolve) => { cleanupDeadline = setTimeout(resolve, 500); }),
      ]);
    } finally {
      clearTimeout(cleanupDeadline);
      pdfWorker?.destroy();
      worker.terminate();
    }
  }
}
