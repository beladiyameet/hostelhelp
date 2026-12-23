"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Bookmark, Check, Edit3, Trash2, X } from "lucide-react";
import {
  deleteSavedSearchAction,
  renameSavedSearchAction,
  type AccountSavedSearchItem,
} from "@/app/saved-searches/actions";
import { Button } from "@/components/ui/button";
import { buildSavedSearchHref, MAX_SAVED_SEARCHES } from "@/lib/discovery/saved-searches";

interface AccountSavedSearchesPanelProps {
  status: "ready" | "unavailable" | "error";
  initialItems: AccountSavedSearchItem[];
}

export function AccountSavedSearchesPanel({
  status,
  initialItems,
}: AccountSavedSearchesPanelProps) {
  const [items, setItems] = useState<AccountSavedSearchItem[]>(initialItems);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleRename = async (id: string) => {
    setBusyId(id);
    setFeedback(null);
    const res = await renameSavedSearchAction(id, draftName);
    setBusyId(null);
    if (res.ok) {
      setItems((prev) =>
        prev.map((item) => (item.id === id ? { ...item, name: draftName.trim() } : item))
      );
      setEditingId(null);
    } else {
      setFeedback(res.message);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    setFeedback(null);
    const res = await deleteSavedSearchAction(id);
    setBusyId(null);
    setConfirmDeleteId(null);
    if (res.ok) {
      setItems((prev) => prev.filter((item) => item.id !== id));
    } else {
      setFeedback(res.message);
    }
  };

  return (
    <section
      aria-label="Account saved searches"
      className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bookmark className="size-5 text-primary" aria-hidden="true" />
          <div>
            <h2 className="text-base font-bold text-foreground">Saved searches</h2>
            <p className="text-xs text-muted-foreground">
              Synced to your account ({items.length}/{MAX_SAVED_SEARCHES}). Anonymous device searches remain private on your browser.
            </p>
          </div>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/search">New search</Link>
        </Button>
      </div>

      {status === "unavailable" ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950">
          Account-synced saved searches activate once Migration 32 is applied. Device-local saved searches remain available on the Search page.
        </p>
      ) : status === "error" ? (
        <p className="text-xs text-red-700">Saved searches could not be loaded right now.</p>
      ) : items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border bg-muted/20 px-4 py-4 text-center text-xs text-muted-foreground">
          No account saved searches yet. Save a filtered search from Explore Stays to rerun it on any device.
        </p>
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-2">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between gap-2 rounded-xl border border-border bg-background p-3.5"
            >
              {editingId === item.id ? (
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={draftName}
                    maxLength={60}
                    onChange={(e) => setDraftName(e.target.value)}
                    aria-label="Rename saved search"
                    className="h-8 min-w-0 flex-1 rounded-lg border border-input bg-card px-2.5 text-xs"
                  />
                  <Button
                    type="button"
                    size="sm"
                    disabled={busyId === item.id}
                    onClick={() => handleRename(item.id)}
                    className="h-8 px-2"
                  >
                    <Check className="size-3.5" aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setEditingId(null)}
                    className="h-8 px-2"
                  >
                    <X className="size-3.5" aria-hidden="true" />
                  </Button>
                </div>
              ) : (
                <p className="truncate text-sm font-semibold text-foreground">{item.name}</p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <Link
                  href={buildSavedSearchHref(item.filters)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                >
                  Run search
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label={`Rename ${item.name}`}
                    onClick={() => {
                      setEditingId(item.id);
                      setDraftName(item.name);
                    }}
                    className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <Edit3 className="size-3.5" aria-hidden="true" />
                  </button>
                  {confirmDeleteId === item.id ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busyId === item.id}
                      onClick={() => handleDelete(item.id)}
                      className="h-7 border-red-300 px-2 text-xs text-red-700 hover:bg-red-50"
                    >
                      Confirm
                    </Button>
                  ) : (
                    <button
                      type="button"
                      aria-label={`Delete ${item.name}`}
                      onClick={() => setConfirmDeleteId(item.id)}
                      className="rounded-lg p-1.5 text-muted-foreground hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {feedback ? (
        <p role="alert" className="text-xs font-medium text-red-700">
          {feedback}
        </p>
      ) : null}
    </section>
  );
}
