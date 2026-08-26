"use client";

import * as React from "react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { Sparkles, X, Wand2 } from "lucide-react";
import { useUserStore } from "@/lib/user-store";
import { Button } from "./ui/button";
import type { RichTopic } from "@/lib/mock-data";

const EMOJI_OPTIONS = ["⚡", "🤖", "🧬", "🚀", "🪙", "🌐", "🛰️", "🌿", "🏛️", "💻", "🚢", "🧪"];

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
  const [icon, setIcon] = useState("🌐");
  const [category, setCategory] = useState<RichTopic["category"]>("Technology & AI");
  const [description, setDescription] = useState("");
  const [seedQueries, setSeedQueries] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setIsSubmitting(true);
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

    const newTopic: RichTopic = {
      slug: slug || `custom-${Date.now()}`,
      displayName: name.trim(),
      category: category,
      icon: icon,
      description: description.trim() || `Continuous intelligence monitoring for ${name}.`,
      isFollowedDefault: true,
      situationMd: `Continuous intelligence pipeline initialized for "${name}". Synthesizing initial multi-outlet situation model and clustering emerging developments across global reporting.`,
      keyTakeaways: [
        `Tracking multi-source consensus for ${name}.`,
        "Automated bias scoring active across framing, tone, and source quality.",
        "Daily deltas will compute as new coverage arrives.",
      ],
      provenance: {
        articlesAnalyzed: 12,
        outletsScanned: 8,
        model: "Gemini 1.5 Pro Custom Ingestion",
        lastUpdated: "Just now",
        factCheckScore: 99.0,
      },
      audioBriefing: {
        durationSeconds: 45,
        transcript: `Welcome to your custom intelligence feed for ${name}. Ingestion pipelines are monitoring relevant global publications for significant updates.`,
      },
      historical: [
        {
          date: "Today",
          situationMd: `Pipeline established for ${name}.`,
          keyTakeaways: ["Custom tracking initialized"],
          deltasCount: 1,
          eventsCount: 1,
        },
      ],
      deltas: [
        {
          id: `delta-${Date.now()}`,
          direction: "new",
          category: "Technology",
          impact: "Moderate",
          statement: `Automated topic intelligence pipeline launched for ${name}`,
          details: `Tracking keywords: ${seedQueries || name}.`,
          sourceArticleIds: [],
        },
      ],
      events: [
        {
          id: `event-${Date.now()}`,
          title: `Initial coverage cluster for ${name}`,
          summary: `Initial seed cluster aggregating news for ${name}.`,
          sourceCount: 8,
          coverage: { left: 33, center: 34, right: 33 },
          lenses: {
            left: "Social, regulatory, and policy implications.",
            center: "Core operational and factual developments.",
            right: "Market and strategic implications.",
          },
          articleIds: [],
          lastUpdated: "Just now",
        },
      ],
      articleIds: [],
    };

    addCustomTopic(newTopic);
    setIsSubmitting(false);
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
                <span className="flex size-7 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400">
                  <Wand2 className="size-4" />
                </span>
                <Dialog.Title className="text-lg font-bold text-[var(--foreground)]">
                  Track a New Custom Topic
                </Dialog.Title>
              </div>
              <Dialog.Description className="mt-1 text-xs text-[var(--muted)]">
                Build an evolving AI situation model and daily deltas for any subject.
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-white/5 hover:text-white">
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
                className="h-10 w-full rounded-xl border border-[var(--card-border)] bg-black/40 px-3.5 text-sm text-[var(--foreground)] placeholder-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            {/* Icon Picker */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--muted)] mb-1.5">
                Icon Emoji
              </label>
              <div className="flex flex-wrap gap-2">
                {EMOJI_OPTIONS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setIcon(em)}
                    className={`flex size-9 items-center justify-center rounded-xl text-base transition-all ${
                      icon === em
                        ? "bg-[var(--accent)] text-white ring-2 ring-[var(--accent)]/50"
                        : "border border-[var(--card-border)] bg-white/[0.02] hover:bg-white/5"
                    }`}
                  >
                    {em}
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
                className="h-10 w-full rounded-xl border border-[var(--card-border)] bg-black/40 px-3.5 text-xs text-[var(--foreground)] focus:border-[var(--accent)] focus:outline-none"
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
                placeholder="What specific developments or aspects should this intelligence model monitor?"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl border border-[var(--card-border)] bg-black/40 p-3 text-xs text-[var(--foreground)] placeholder-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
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
                className="h-10 w-full rounded-xl border border-[var(--card-border)] bg-black/40 px-3.5 text-xs text-[var(--foreground)] placeholder-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div className="mt-6 flex items-center justify-end gap-2 border-t border-[var(--card-border)] pt-4">
              <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={isSubmitting || !name.trim()}>
                <Sparkles className="size-3.5" />
                <span>Initialize Topic Model</span>
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
