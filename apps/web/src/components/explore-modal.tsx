"use client";

import * as React from "react";
import { useState } from "react";
import Link from "next/link";
import * as Dialog from "@radix-ui/react-dialog";
import {
  Check,
  Compass,
  Plus,
  Search,
  X,
  ArrowUpRight,
} from "lucide-react";
import { TopicIcon } from "./topic-icon";
import { useUserStore } from "@/lib/user-store";
import { useTopicCatalog } from "@/lib/topic-catalog";
import { Badge } from "./ui/badge";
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
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[88vh] w-[min(94vw,760px)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-3xl border border-[var(--card-border)] bg-[var(--card)] p-6 sm:p-8 shadow-2xl focus:outline-none">
            {/* Header */}
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="flex size-7 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]">
                    <Compass className="size-4" />
                  </span>
                  <Dialog.Title className="text-xl font-bold tracking-tight text-[var(--foreground)]">
                    Explore topics
                  </Dialog.Title>
                </div>
                <Dialog.Description className="mt-1.5 text-xs sm:text-sm text-[var(--muted)]">
                  Discover and follow living briefings across global sectors.
                </Dialog.Description>
              </div>

              <Dialog.Close asChild>
                <button
                  className="rounded-lg p-2 text-[var(--muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--foreground)]"
                  aria-label="Close"
                >
                  <X className="size-4" />
                </button>
              </Dialog.Close>
            </div>

            {/* Search & Custom Topic Action */}
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--muted)]" />
                <input
                  type="text"
                  placeholder="Search topics by subject or keyword..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-9 w-full rounded-xl border border-[var(--card-border)] bg-[var(--background)] pl-9 pr-4 text-xs text-[var(--foreground)] placeholder-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowCustomDialog(true)}
                className="gap-1.5 whitespace-nowrap text-xs border-dashed"
              >
                <Plus className="size-3.5" />
                <span>Create Custom Topic</span>
              </Button>
            </div>

            {/* Category Filter Chips */}
            <div className="mt-4 flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-lg px-3 py-1 font-medium transition-colors whitespace-nowrap ${
                    selectedCategory === cat
                      ? "bg-[var(--accent)] text-white shadow-sm"
                      : "text-[var(--muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--foreground)]"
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
                    className="flex flex-col justify-between rounded-2xl border border-[var(--card-border)] bg-[var(--card)] p-4 transition-all hover:border-[#b8d7df] hover:bg-white"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex size-9 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-deep)]">
                          <TopicIcon slug={topic.slug} icon={topic.icon} className="size-5" />
                        </span>
                        <Badge variant="outline" className="text-[10px]">
                          {topic.category}
                        </Badge>
                      </div>

                      <Link
                        href={`/topic/${topic.slug}`}
                        onClick={() => onOpenChange(false)}
                        className="mt-3 block font-semibold text-sm text-[var(--foreground)] hover:text-[var(--accent)] transition-colors"
                      >
                        {topic.displayName}
                      </Link>

                      <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted)] line-clamp-2">
                        {topic.description}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-[var(--card-border)] pt-3">
                      <span className="text-[11px] text-[var(--muted)] tabular-nums">
                        {topic.deltas.length} deltas · {topic.events.length} developments
                      </span>

                      <div className="flex items-center gap-1.5">
                        <Button
                          variant={following ? "secondary" : "default"}
                          size="sm"
                          onClick={() => toggleFollow(topic.slug)}
                          className="h-7 px-3 text-xs gap-1"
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
                          className="rounded-lg p-1 text-[var(--muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--foreground)]"
                        >
                          <ArrowUpRight className="size-4" />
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
