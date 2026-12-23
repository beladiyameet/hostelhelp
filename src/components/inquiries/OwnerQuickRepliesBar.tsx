"use client";

import { useState } from "react";
import { Edit3, Plus, Trash2, Zap } from "lucide-react";
import {
  deleteOwnerTemplateAction,
  getMyOwnerTemplates,
  saveOwnerTemplateAction,
  type OwnerTemplateItem,
} from "@/app/inquiries/template-actions";
import { Button } from "@/components/ui/button";
import {
  MAX_OWNER_TEMPLATES,
  TEMPLATE_CATEGORIES,
  TEMPLATE_CATEGORY_LABELS,
  type TemplateCategory,
} from "@/lib/inquiries/templates";

interface OwnerQuickRepliesBarProps {
  onInsert: (body: string) => void;
}

export function OwnerQuickRepliesBar({ onInsert }: OwnerQuickRepliesBarProps) {
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [items, setItems] = useState<OwnerTemplateItem[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<TemplateCategory>("availability");
  const [body, setBody] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const toggleOpen = async () => {
    const next = !open;
    setOpen(next);
    if (next && !loaded) {
      const res = await getMyOwnerTemplates();
      setLoaded(true);
      if (res.status === "unavailable") setUnavailable(true);
      else if (res.status === "ready") setItems(res.items);
    }
  };

  const handleSave = async () => {
    setBusy(true);
    setFeedback(null);
    const res = await saveOwnerTemplateAction({
      id: editingId ?? undefined,
      title,
      category,
      body,
    });
    setBusy(false);
    if (res.ok && res.item) {
      if (editingId) {
        setItems((prev) =>
          prev.map((item) => (item.id === editingId ? res.item! : item))
        );
      } else {
        setItems((prev) => [res.item!, ...prev]);
      }
      setEditingId(null);
      setTitle("");
      setBody("");
      setShowCreate(false);
    } else {
      setFeedback(res.message);
    }
  };

  const openEdit = (tpl: OwnerTemplateItem) => {
    setEditingId(tpl.id);
    setTitle(tpl.title);
    setCategory(tpl.category);
    setBody(tpl.body);
    setShowCreate(true);
    setFeedback(null);
  };

  const handleDelete = async (id: string) => {
    setBusy(true);
    const res = await deleteOwnerTemplateAction(id);
    setBusy(false);
    if (res.ok) setItems((prev) => prev.filter((item) => item.id !== id));
    else setFeedback(res.message);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={toggleOpen}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline cursor-pointer"
        >
          <Zap className="size-3.5" aria-hidden="true" />
          <span>{open ? "Hide quick replies" : "Quick replies"}</span>
        </button>
        {open && !unavailable && items.length < MAX_OWNER_TEMPLATES ? (
          <button
            type="button"
            onClick={() => setShowCreate((s) => !s)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <Plus className="size-3.5" aria-hidden="true" />
            <span>New template ({items.length}/{MAX_OWNER_TEMPLATES})</span>
          </button>
        ) : null}
      </div>

      {open ? (
        <div className="space-y-2.5 rounded-xl border border-border bg-muted/20 p-3">
          {unavailable ? (
            <p className="text-xs text-amber-900">
              Owner quick-reply templates require Migration 32.
            </p>
          ) : null}

          {showCreate ? (
            <div className="space-y-2 rounded-lg border border-border bg-card p-3">
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  placeholder="Template title"
                  maxLength={60}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="h-8 rounded-lg border border-input bg-background px-2.5 text-xs"
                />
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as TemplateCategory)}
                  className="h-8 rounded-lg border border-input bg-background px-2 text-xs"
                >
                  {TEMPLATE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {TEMPLATE_CATEGORY_LABELS[c]}
                    </option>
                  ))}
                </select>
              </div>
              <textarea
                rows={2}
                placeholder="Template message body (never auto-sent)…"
                maxLength={2000}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="w-full rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs"
              />
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setShowCreate(false);
                    setEditingId(null);
                    setTitle("");
                    setBody("");
                  }}
                >
                  Cancel
                </Button>
                <Button type="button" size="sm" disabled={busy} onClick={handleSave}>
                  {editingId ? "Update template" : "Save template"}
                </Button>
              </div>
            </div>
          ) : null}

          {items.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {items.map((tpl) => (
                <div
                  key={tpl.id}
                  className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2 py-1 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => onInsert(tpl.body)}
                    className="font-medium text-foreground hover:text-primary cursor-pointer"
                  >
                    {tpl.title}
                  </button>
                  <button
                    type="button"
                    aria-label={`Edit ${tpl.title}`}
                    onClick={() => openEdit(tpl)}
                    className="text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    <Edit3 className="size-3" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${tpl.title}`}
                    onClick={() => handleDelete(tpl.id)}
                    className="text-muted-foreground hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="size-3" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          ) : !unavailable && loaded && !showCreate ? (
            <p className="text-xs text-muted-foreground">No saved quick replies yet.</p>
          ) : null}

          {feedback ? (
            <p role="alert" className="text-xs font-medium text-red-700">
              {feedback}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
