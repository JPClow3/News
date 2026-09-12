"use client";

import * as React from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useUserStore } from "@/lib/user-store";
import { Button } from "./ui/button";

export function SettingsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { preferences, updatePreferences, resetAll } = useUserStore();

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md" />
        <Dialog.Content className="ledger-sheet fixed left-1/2 top-1/2 z-50 max-h-[85vh] w-[min(92vw,540px)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-6 shadow-2xl focus:outline-none sm:p-8">
          <div className="flex items-start justify-between gap-4 border-b border-[var(--card-border)] pb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="ledger-stamp border border-[#ead9bf] bg-[#fbf3e6] text-[var(--warning)]">
                  SYSTEM CALIBRATION
                </span>
                <span className="font-mono text-xs text-[var(--muted)]">
                  PREFERENCES
                </span>
              </div>
              <Dialog.Title className="mt-2.5 font-serif text-xl font-bold text-[var(--foreground)]">
                Preferences &amp; Calibration
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-xs text-[var(--muted)]">
                Customize reading density, bias spectrum presentation, and offline cache.
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg text-[var(--muted)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--foreground)]"
                aria-label="Close"
              >
                <X className="size-4" />
              </button>
            </Dialog.Close>
          </div>

          <div className="mt-6 space-y-4 text-sm">
            {/* Reading Density */}
            <div className="flex items-center justify-between gap-4 rounded-lg border border-[var(--card-border)] bg-[var(--background)]/60 p-3.5">
              <div>
                <p className="font-medium text-[var(--foreground)]">Compact Reading View</p>
                <p className="text-xs text-[var(--muted)]">Display headlines in a denser list format</p>
              </div>
              <input
                type="checkbox"
                checked={preferences.compactView}
                onChange={(e) => updatePreferences({ compactView: e.target.checked })}
                className="size-4 rounded border-[var(--card-border)] bg-[var(--background)] text-[var(--accent)] accent-[var(--accent)]"
              />
            </div>

            {/* Bias Spectrum Style */}
            <div className="space-y-2 rounded-lg border border-[var(--card-border)] bg-[var(--background)]/60 p-3.5">
              <p className="font-medium text-[var(--foreground)]">Bias Spectrum Visualization</p>
              <p className="text-xs text-[var(--muted)]">Choose how political framing indicators are rendered</p>
              <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
                {(["gradient", "segmented", "numeric"] as const).map((style) => (
                  <button
                    key={style}
                    type="button"
                    onClick={() => updatePreferences({ spectrumStyle: style })}
                    className={`rounded-md border p-2 font-mono text-xs capitalize transition-all ${
                      preferences.spectrumStyle === style
                        ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-deep)] font-semibold shadow-xs"
                        : "border-[var(--card-border)] bg-[var(--card)] text-[var(--muted)] hover:border-[var(--border-strong)] hover:text-[var(--foreground)]"
                    }`}
                  >
                    {style}
                  </button>
                ))}
              </div>
            </div>

            {/* Audio Playback */}
            <div className="flex items-center justify-between gap-4 rounded-xl border border-[var(--card-border)] bg-[var(--background)] p-3.5">
              <div>
                <p className="font-medium text-[var(--foreground)]">Auto-play audio briefing</p>
                <p className="text-xs text-[var(--muted)]">Start the available briefing player when a topic opens</p>
              </div>
              <input
                type="checkbox"
                checked={preferences.autoPlayAudio}
                onChange={(e) => updatePreferences({ autoPlayAudio: e.target.checked })}
                className="size-4 rounded border-[var(--card-border)] bg-[var(--background)] text-[var(--accent)] accent-[var(--accent)]"
              />
            </div>

            {/* Offline Cache & Service Worker */}
            <div className="flex items-center justify-between gap-4 rounded-xl border border-[var(--card-border)] bg-[var(--background)] p-3.5">
              <div>
                <p className="font-medium text-[var(--foreground)]">Offline Background Sync</p>
                <p className="text-xs text-[var(--muted)]">Cache followed briefings for offline reading</p>
              </div>
              <input
                type="checkbox"
                checked={preferences.offlineEnabled}
                onChange={(e) => updatePreferences({ offlineEnabled: e.target.checked })}
                className="size-4 rounded border-[var(--card-border)] bg-[var(--background)] text-[var(--accent)] accent-[var(--accent)]"
              />
            </div>

            {/* Reset All Data */}
            <div className="flex items-center justify-between gap-4 rounded-xl border border-[#efd0cc] bg-[#fbefed] p-3.5">
              <div>
                <p className="text-xs font-semibold text-rose-300">Reset Local State</p>
                <p className="text-[11px] text-[var(--muted)]">Clear all followed topics and bookmarked articles</p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  if (confirm("Reset all followed topics and local preferences?")) {
                    resetAll();
                    onOpenChange(false);
                  }
                }}
                className="h-7 border-[#efd0cc] text-xs text-[var(--danger)] hover:bg-[#f7e2df]"
              >
                Reset Data
              </Button>
            </div>
          </div>

          <div className="mt-6 flex justify-end border-t border-[var(--card-border)] pt-4">
            <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
              Done
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
