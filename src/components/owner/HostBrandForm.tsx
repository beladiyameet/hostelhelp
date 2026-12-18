"use client";

import { useActionState, useRef, useState } from "react";
import { updateHostDisplayNameAction, type OwnerActionState } from "@/app/owner/actions";
import { Button } from "@/components/ui/button";

export function HostBrandForm({
  initialHostDisplayName,
  ownerName,
}: {
  initialHostDisplayName: string | null;
  ownerName: string;
}) {
  const [saved, setSaved] = useState(initialHostDisplayName ?? "");
  const [draft, setDraft] = useState(saved);
  const [feedback, setFeedback] = useState<OwnerActionState>({ status: "idle" });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  function closeEditor() {
    dialogRef.current?.close();
    requestAnimationFrame(() => triggerRef.current?.focus());
  }

  function cancelEditor() {
    setDraft(saved);
    setFeedback({ status: "idle" });
    closeEditor();
  }

  const [, action, pending] = useActionState(async (previous: OwnerActionState, formData: FormData) => {
    const result = await updateHostDisplayNameAction(previous, formData);
    setFeedback(result);
    if (result.status === "success") {
      const name = String(formData.get("hostDisplayName") ?? "").trim();
      setSaved(name);
      setDraft(name);
      closeEditor();
    }
    return result;
  }, { status: "idle" });

  return (
    <section className="min-w-0 rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-5">
      <h2 className="text-sm font-bold">Business profile</h2>
      <p className="mt-2 break-words text-base font-semibold">{saved || "Add your host brand"}</p>
      <p className="mt-1 break-words text-sm text-muted-foreground">{ownerName}</p>
      <p className="mt-2 text-xs text-muted-foreground">Your host brand appears on approved listings and is required before verification.</p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        ref={triggerRef}
        aria-haspopup="dialog"
        aria-controls="owner-brand-editor"
        className="mt-3 min-h-11"
        onClick={() => {
          setDraft(saved);
          setFeedback({ status: "idle" });
          dialogRef.current?.showModal();
          inputRef.current?.focus();
        }}
      >
        Edit business profile
      </Button>
      <dialog
        ref={dialogRef}
        id="owner-brand-editor"
        aria-labelledby="owner-brand-title"
        aria-describedby="owner-brand-description"
        onCancel={(event) => {
          event.preventDefault();
          if (!pending) cancelEditor();
        }}
        className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-lg overflow-auto rounded-2xl border border-border bg-card p-4 text-foreground shadow-xl backdrop:bg-foreground/30 sm:p-6"
      >
        <h2 id="owner-brand-title" className="text-lg font-semibold">Edit business profile</h2>
        <p id="owner-brand-description" className="mt-1 text-sm text-muted-foreground">Choose the host brand shown on your approved listings.</p>
        <form action={action} className="mt-4 min-w-0 space-y-3">
          <label htmlFor="owner-host-brand" className="block text-sm font-semibold">Host brand name</label>
          <input
            ref={inputRef}
            id="owner-host-brand"
            name="hostDisplayName"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            required
            minLength={2}
            maxLength={80}
            readOnly={pending}
            aria-invalid={feedback.status === "error" || undefined}
            aria-describedby={feedback.status === "error" ? "owner-brand-feedback" : undefined}
            className="h-11 w-full min-w-0 scroll-mt-24 rounded-xl border border-input bg-background px-3 text-sm"
          />
          {feedback.status === "error" && (
            <p id="owner-brand-feedback" role="alert" className="break-words text-sm text-red-700">{feedback.message}</p>
          )}
          <div className="grid gap-2 min-[360px]:flex min-[360px]:justify-end">
            <Button type="button" variant="outline" className="min-h-11" disabled={pending} onClick={cancelEditor}>Cancel</Button>
            <Button type="submit" className="min-h-11" disabled={pending || draft.trim() === saved} aria-busy={pending}>
              {pending ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </form>
      </dialog>
      {feedback.status === "success" && <p role="status" className="mt-2 text-sm text-primary">{feedback.message}</p>}
    </section>
  );
}
