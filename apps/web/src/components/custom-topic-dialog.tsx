"use client";

import * as React from "react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { LoaderCircle, PenLine, PlusCircle, X } from "lucide-react";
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
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[min(92vw,540px)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-3xl border border-[var(--card-border)] bg-[var(--card)] p-6 sm:p-8 shadow-2xl focus:outline-none">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="flex size-7 items-center justify-center rounded-lg bg-[#edf5ee] text-[var(--success)]">
                  <PenLine className="size-4" />
                </span>
                <Dialog.Title className="text-lg font-bold text-[var(--foreground)]">
                  Track a New Custom Topic
                </Dialog.Title>
              </div>
              <Dialog.Description className="mt-1 text-xs text-[var(--muted)]">
                Create a living briefing and daily changes for any subject.
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--foreground)]">
                <X className="size-4" />
              </button>
            </Dialog.Close>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {/* Topic Name */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--muted)] mb-1.5">
                Topic Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Fusion Energy Commercialization"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-10 w-full rounded-xl border border-[var(--card-border)] bg-[var(--background)] px-3.5 text-sm text-[var(--foreground)] placeholder-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            {/* Icon Picker */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--muted)] mb-1.5">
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
                    className={`flex size-9 items-center justify-center rounded-xl transition-all ${
                      icon === value
                        ? "bg-[var(--accent)] text-white ring-2 ring-[var(--accent)]/50"
                        : "border border-[var(--card-border)] bg-[var(--card)] text-[var(--muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-deep)]"
                    }`}
                  >
                    <Icon className="size-4" aria-hidden />
                  </button>
                ))}
              </div>
            </div>

            {/* Category */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--muted)] mb-1.5">
                Domain Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as RichTopic["category"])}
                className="h-10 w-full rounded-xl border border-[var(--card-border)] bg-[var(--background)] px-3.5 text-xs text-[var(--foreground)] focus:border-[var(--accent)] focus:outline-none"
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
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--muted)] mb-1.5">
                Brief Context / Scope (Optional)
              </label>
              <textarea
                rows={2}
                placeholder="What specific developments or aspects should Signal Ledger track?"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl border border-[var(--card-border)] bg-[var(--background)] p-3 text-xs text-[var(--foreground)] placeholder-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            {/* Seed Search Queries */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--muted)] mb-1.5">
                Tracking Keywords & Outlets (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g., ITER, Commonwealth Fusion, tokamak, magnets"
                value={seedQueries}
                onChange={(e) => setSeedQueries(e.target.value)}
                className="h-10 w-full rounded-xl border border-[var(--card-border)] bg-[var(--background)] px-3.5 text-xs text-[var(--foreground)] placeholder-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div className="mt-6 flex items-center justify-end gap-2 border-t border-[var(--card-border)] pt-4">
              <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={isSubmitting || !name.trim()} aria-busy={isSubmitting}>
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
