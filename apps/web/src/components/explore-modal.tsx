"use client";

import * as React from "react";
import { useState } from "react";
import Link from "next/link";
import * as Dialog from "@radix-ui/react-dialog";
import {
  Check,
  Plus,
  Search,
  X,
  ArrowUpRight,
} from "lucide-react";
import { TopicIcon } from "./topic-icon";
import { useUserStore } from "@/lib/user-store";
import { useTopicCatalog } from "@/lib/topic-catalog";
import { Button } from "./ui/button";
import { CustomTopicDialog } from "./custom-topic-dialog";

const CATEGORIES = [
  "All Categories",
  "Geopolitics",
  "Technology & AI",
  "Energy & Climate",
  "Global Economy",
  "Science & Space",
] as const;

export function ExploreModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [selectedCategory, setSelectedCategory] = useState<string>("All Categories");
  const [searchQuery, setSearchQuery] = useState("");
  const [showCustomDialog, setShowCustomDialog] = useState(false);

  const { isFollowing, toggleFollow } = useUserStore();
  const allTopics = useTopicCatalog();

  const filteredTopics = allTopics.filter((t) => {
    if (selectedCategory !== "All Categories" && t.category !== selectedCategory) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = t.displayName.toLowerCase().includes(q);
      const matchDesc = t.description.toLowerCase().includes(q);
      if (!matchName && !matchDesc) return false;
    }
    return true;
  });

  return (
    <>
      <Dialog.Root open={open} onOpenChange={onOpenChange}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md data-[state=open]:animate-in data-[state=closed]:animate-out" />
          <Dialog.Content className="ledger-sheet fixed left-1/2 top-1/2 z-50 max-h-[88vh] w-[min(94vw,760px)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-6 shadow-2xl focus:outline-none sm:p-8">
            {/* Header */}
            <div className="flex items-start justify-between gap-4 border-b border-[var(--card-border)] pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="ledger-stamp border border-[var(--accent-deep)]/25 bg-[var(--accent-soft)] text-[var(--accent-deep)]">
                    DISCOVER
                  </span>
                  <span className="font-mono text-xs text-[var(--muted)]">

                  </span>
                </div>
                <Dialog.Title className="mt-2.5 font-serif text-2xl font-bold tracking-tight text-[var(--foreground)]">
                  Explore topics
                </Dialog.Title>
                <Dialog.Description className="mt-1 text-xs text-[var(--muted)] sm:text-sm">
                  Discover and follow living briefings across global sectors.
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

            {/* Search & Custom Topic Action */}
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[var(--accent)]" />
                <input
                  type="text"
                  placeholder="Search topics by subject or keyword..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--background)] pl-10 pr-4 text-xs text-[var(--foreground)] placeholder-[var(--muted)] transition-all focus:border-[var(--accent)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                />
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowCustomDialog(true)}
                className="h-10 gap-1.5 whitespace-nowrap rounded-lg border-dashed font-mono text-xs hover:border-[var(--accent)] hover:text-[var(--accent-deep)]"
              >
                <Plus className="size-3.5 text-[var(--accent)]" />
                <span>Create Custom Topic</span>
              </Button>
            </div>

            {/* Category Filter Chips */}
            <div className="mt-4 flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`min-h-8 shrink-0 rounded-md px-3 py-1 font-mono text-xs transition-colors whitespace-nowrap ${
                    selectedCategory === cat
                      ? "bg-[var(--accent-deep)] text-white shadow-xs font-semibold"
                      : "border border-[var(--card-border)] bg-[var(--background)]/60 text-[var(--muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--foreground)]"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Topics Grid */}
            <div className="mt-6 grid gap-3.5 sm:grid-cols-2">
              {filteredTopics.map((topic) => {
                const following = isFollowing(topic.slug);

                return (
                  <div
                    key={topic.slug}
                    className="ledger-sheet flex flex-col justify-between rounded-xl border border-[var(--card-border)] bg-[var(--background)]/40 p-4.5 transition-all hover:border-[var(--accent)] hover:bg-white"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex size-9 items-center justify-center rounded-lg border border-[var(--card-border)] bg-[var(--card)] text-[var(--accent-deep)]">
                          <TopicIcon slug={topic.slug} icon={topic.icon} className="size-4.5" />
                        </span>
                        <span className="rounded border border-[var(--card-border)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--muted)] uppercase">
                          {topic.category}
                        </span>
                      </div>

                      <Link
                        href={`/topic/${topic.slug}`}
                        onClick={() => onOpenChange(false)}
                        className="mt-3 block font-serif text-base font-bold text-[var(--foreground)] transition-colors hover:text-[var(--accent)]"
                      >
                        {topic.displayName}
                      </Link>

                      <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted)] line-clamp-2">
                        {topic.description}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-[var(--card-border)]/70 pt-3">
                      <span className="font-mono text-[11px] text-[var(--muted)]">
                        {topic.deltas.length} {topic.deltas.length === 1 ? "signal" : "signals"}
                      </span>

                      <div className="flex items-center gap-1.5">
                        <Button
                          variant={following ? "outline" : "default"}
                          size="sm"
                          onClick={() => toggleFollow(topic.slug)}
                          className="h-7 gap-1 rounded-md px-2.5 font-mono text-[11px]"
                        >
                          {following ? (
                            <>
                              <Check className="size-3 text-[var(--success)]" />
                              <span>Following</span>
                            </>
                          ) : (
                            <>
                              <Plus className="size-3" />
                              <span>Follow</span>
                            </>
                          )}
                        </Button>

                        <Link
                          href={`/topic/${topic.slug}`}
                          onClick={() => onOpenChange(false)}
                          className="inline-flex size-7 items-center justify-center rounded-md border border-[var(--card-border)] text-[var(--muted)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] hover:text-[var(--foreground)]"
                          aria-label={`Open topic briefing: ${topic.displayName}`}
                        >
                          <ArrowUpRight className="size-3.5" />
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Custom Topic Dialog */}
      <CustomTopicDialog
        open={showCustomDialog}
        onOpenChange={setShowCustomDialog}
        onCreated={() => {
          setShowCustomDialog(false);
          onOpenChange(false);
        }}
      />
    </>
  );
}
