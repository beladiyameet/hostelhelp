"use client";

import { useState } from "react";
import { Bell, CheckCircle2, Lock, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  ESSENTIAL_NOTIFICATION_CATEGORIES,
  OPTIONAL_NOTIFICATION_PREFERENCES,
  type NotificationPreferences,
} from "@/lib/notifications/preferences";

interface NotificationPreferencesCardProps {
  role: "seeker" | "owner";
  initialPreferences: NotificationPreferences;
  schemaAvailable: boolean;
  onSave?: (next: NotificationPreferences) => Promise<{ ok: boolean; message?: string }>;
}

export function NotificationPreferencesCard({
  role,
  initialPreferences,
  schemaAvailable,
  onSave,
}: NotificationPreferencesCardProps) {
  const [prefs, setPrefs] = useState<NotificationPreferences>(initialPreferences);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const visibleItems = OPTIONAL_NOTIFICATION_PREFERENCES.filter((item) =>
    item.roles.includes(role)
  );

  const toggle = (key: keyof NotificationPreferences) => {
    setPrefs((prev) => ({ ...prev, [key]: !prev[key] }));
    setFeedback(null);
  };

  const handleSave = async () => {
    if (!onSave || saving) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await onSave(prefs);
      setFeedback({
        kind: res.ok ? "ok" : "error",
        text: res.message ?? (res.ok ? "Notification preferences saved." : "Could not save preferences."),
      });
    } catch {
      setFeedback({ kind: "error", text: "Could not save preferences right now." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      aria-label="Notification preferences"
      className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-xs"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <Bell className="size-5 text-primary" aria-hidden="true" />
          <div>
            <h2 className="text-lg font-bold text-foreground">Notification preferences</h2>
            <p className="text-xs text-muted-foreground">
              Choose which optional updates you receive. Essential security and workflow notices stay enabled.
            </p>
          </div>
        </div>
      </div>

      {!schemaAvailable ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950">
          Notification preferences will become editable once Migration 32 is applied. All default notifications currently remain active.
        </p>
      ) : null}

      <div className="divide-y divide-border rounded-xl border border-border bg-background">
        {visibleItems.map((item) => {
          const checked = prefs[item.key];
          return (
            <div key={item.key} className="flex items-center justify-between gap-4 px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground">{item.label}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{item.description}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={checked}
                aria-label={item.label}
                disabled={!schemaAvailable || saving}
                onClick={() => toggle(item.key)}
                className={
                  "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors disabled:cursor-not-allowed disabled:opacity-50 " +
                  (checked ? "border-primary bg-primary" : "border-input bg-muted")
                }
              >
                <span
                  className={
                    "inline-block size-4 rounded-full bg-white shadow-xs motion-safe:transition-transform " +
                    (checked ? "translate-x-5" : "translate-x-1")
                  }
                />
              </button>
            </div>
          );
        })}
      </div>

      <div className="space-y-2 rounded-xl border border-border/70 bg-muted/25 p-4">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
          <ShieldCheck className="size-4 text-primary" aria-hidden="true" />
          Always enabled (required)
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {ESSENTIAL_NOTIFICATION_CATEGORIES.map((cat) => (
            <div key={cat.label} className="flex items-start gap-2 text-xs text-muted-foreground">
              <Lock className="mt-0.5 size-3.5 shrink-0 text-muted-foreground/80" aria-hidden="true" />
              <span>
                <strong className="text-foreground">{cat.label}:</strong> {cat.description}
              </span>
            </div>
          ))}
        </div>
      </div>

      {feedback ? (
        <p
          role={feedback.kind === "error" ? "alert" : "status"}
          className={
            feedback.kind === "ok"
              ? "flex items-center gap-1.5 text-xs font-medium text-[#286050]"
              : "text-xs font-medium text-red-700"
          }
        >
          {feedback.kind === "ok" ? <CheckCircle2 className="size-4" aria-hidden="true" /> : null}
          {feedback.text}
        </p>
      ) : null}

      {schemaAvailable && onSave ? (
        <div className="flex justify-end">
          <Button type="button" size="sm" disabled={saving} onClick={handleSave}>
            {saving ? "Saving…" : "Save preferences"}
          </Button>
        </div>
      ) : null}
    </section>
  );
}
