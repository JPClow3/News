"use client";

import * as React from "react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { LoaderCircle, PlusCircle, X } from "lucide-react";
import { useUserStore } from "@/lib/user-store";
import { Button } from "./ui/button";
import type { RichTopic } from "@/lib/mock-data";
import { TOPIC_ICON_OPTIONS } from "./topic-icon";


export function CustomTopicDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: () => void;
}) {
  const router = useRouter();
  const { addCustomTopic } = useUserStore();

  const [name, setName] = useState("");
  const [icon, setIcon] = useState<string>("globe-2");
  const [category, setCategory] = useState<RichTopic["category"]>("Technology & AI");
  const [description, setDescription] = useState("");
  const [seedQueries, setSeedQueries] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setIsSubmitting(true);
    const normalizedSlug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const slug = `custom-${normalizedSlug || "topic"}-${Date.now()}`;
    const querySummary = seedQueries.trim();

    const newTopic: RichTopic = {
      slug,
      displayName: name.trim(),
      category: category,
      icon: icon,
      description: description.trim() || `A local topic draft for ${name}.${querySummary ? ` Keywords: ${querySummary}.` : ""}`,
      isFollowedDefault: true,
      situationMd: `This local topic draft is ready for connection to a reporting feed. No briefing has been generated for ${name} yet.`,
      keyTakeaways: [],
      provenance: {
        articlesAnalyzed: 0,
        outletsScanned: 0,
        model: "Not generated",
        lastUpdated: "Not generated",
        factCheckScore: null,
        briefingStatus: "pending",
        confidenceLabel: "Briefing pending",
      },
      historical: [],
      deltas: [],
      events: [],
      articleIds: [],
    };

    addCustomTopic(newTopic);
    onCreated?.();
    router.push(`/topic/${newTopic.slug}`);
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md" />
        <Dialog.Content className="ledger-sheet fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[min(92vw,540px)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-6 shadow-2xl focus:outline-none sm:p-8">
          <div className="flex items-start justify-between gap-4 border-b border-[var(--card-border)] pb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="ledger-stamp border border-[#cbe4d1] bg-[#edf5ee] text-[var(--success)]">
                  CUSTOM TOPIC
                </span>
                <span className="font-mono text-xs text-[var(--muted)]">

                </span>
              </div>
              <Dialog.Title className="mt-2.5 font-serif text-xl font-bold text-[var(--foreground)]">
                Track a New Custom Topic
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-xs text-[var(--muted)]">
                Save a topic on this device. Reporting and briefings will remain empty until a feed is connected.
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

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {/* Topic Name */}
            <div>
              <label className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--muted)] mb-1.5">
                Topic Name *
              </label>
              <input
                type="text"
                required
                aria-label="Topic name"
                placeholder="e.g., Fusion Energy Commercialization"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--background)] px-3.5 font-sans text-sm text-[var(--foreground)] placeholder-[var(--muted)] transition-all focus:border-[var(--accent)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
              />
            </div>

            {/* Icon Picker */}
            <div>
              <label className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--muted)] mb-1.5">
                Topic icon
              </label>
              <div className="flex flex-wrap gap-2">
                {TOPIC_ICON_OPTIONS.map(({ value, label, Icon }) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setIcon(value)}
                    aria-label={`Use ${label} icon`}
                    aria-pressed={icon === value}
                    className={`flex size-9 items-center justify-center rounded-lg transition-all ${
                      icon === value
                        ? "bg-[var(--accent-deep)] text-white ring-2 ring-[var(--accent)]/50 shadow-xs"
                        : "border border-[var(--card-border)] bg-[var(--background)] text-[var(--muted)] hover:border-[var(--border-strong)] hover:text-[var(--accent-deep)]"
                    }`}
                  >
                    <Icon className="size-4" aria-hidden />
                  </button>
                ))}
              </div>
            </div>

            {/* Category */}
            <div>
              <label className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--muted)] mb-1.5">
                Domain Category
              </label>
              <select aria-label="Category"
                value={category}
                onChange={(e) => setCategory(e.target.value as RichTopic["category"])}
                className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--background)] px-3.5 font-mono text-xs text-[var(--foreground)] transition-all focus:border-[var(--accent)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
              >
                <option value="Geopolitics">Geopolitics</option>
                <option value="Technology & AI">Technology & AI</option>
                <option value="Energy & Climate">Energy & Climate</option>
                <option value="Global Economy">Global Economy</option>
                <option value="Science & Space">Science & Space</option>
              </select>
            </div>

            {/* Description */}
            <div>
              <label className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--muted)] mb-1.5">
                Brief Context / Scope (Optional)
              </label>
              <textarea aria-label="Topic description"
                rows={2}
                placeholder="What specific developments or aspects should Signal Ledger track?"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--background)] p-3 font-sans text-xs text-[var(--foreground)] placeholder-[var(--muted)] transition-all focus:border-[var(--accent)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
              />
            </div>

            {/* Seed Search Queries */}
            <div>
              <label className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--muted)] mb-1.5">
                Tracking Keywords &amp; Outlets (Optional)
              </label>
              <input
                type="text"
                aria-label="Tracking keywords" placeholder="e.g., ITER, Commonwealth Fusion, tokamak, magnets"
                value={seedQueries}
                onChange={(e) => setSeedQueries(e.target.value)}
                className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--background)] px-3.5 font-sans text-xs text-[var(--foreground)] placeholder-[var(--muted)] transition-all focus:border-[var(--accent)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
              />
            </div>

            <div className="mt-6 flex items-center justify-end gap-2 border-t border-[var(--card-border)] pt-4">
              <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)} className="rounded-lg font-mono text-xs">
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={isSubmitting || !name.trim()} aria-busy={isSubmitting} className="rounded-lg font-mono text-xs">
                {isSubmitting ? <LoaderCircle className="size-3.5 animate-spin" /> : <PlusCircle className="size-3.5" />}
                <span>{isSubmitting ? "Creating…" : "Create topic"}</span>
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
