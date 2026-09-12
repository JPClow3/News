"use client";

import * as React from "react";
import Link from "next/link";
import * as Dialog from "@radix-ui/react-dialog";
import {
  Plus,
  Trash2,
  X,
  ArrowUpRight,
} from "lucide-react";
import { TopicIcon } from "./topic-icon";
import { useUserStore } from "@/lib/user-store";
import { useTopicCatalog } from "@/lib/topic-catalog";
import { Button } from "./ui/button";

export function FollowingModal({
  open,
  onOpenChange,
  onOpenExplore,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenExplore?: () => void;
}) {
  const { followedSlugs, toggleFollow } = useUserStore();
  const allTopics = useTopicCatalog();

  const followedTopics = allTopics.filter((t) => followedSlugs.includes(t.slug));

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md" />
        <Dialog.Content className="ledger-sheet fixed left-1/2 top-1/2 z-50 max-h-[85vh] w-[min(92vw,600px)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-6 shadow-2xl focus:outline-none sm:p-8">
          <div className="flex items-start justify-between gap-4 border-b border-[var(--card-border)] pb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="ledger-stamp border border-[var(--accent-deep)]/25 bg-[var(--accent-soft)] text-[var(--accent-deep)]">
                  ACTIVE DOSSIERS
                </span>
                <span className="font-mono text-xs text-[var(--muted)]">
                  REGISTRY
                </span>
              </div>
              <Dialog.Title className="mt-2.5 font-serif text-xl font-bold text-[var(--foreground)]">
                Followed Topics ({followedTopics.length})
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-xs text-[var(--muted)]">
                Manage your active topics. Living briefings and daily deltas are tracked for everything you follow.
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

          <div className="mt-6 space-y-3">
            {followedTopics.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--card-border)] p-8 text-center font-mono">
                <p className="text-sm font-semibold text-[var(--foreground)]">You are not following any topics yet</p>
                <p className="mt-1 text-xs text-[var(--muted)]">Explore the topic catalog to follow subjects.</p>
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => {
                    onOpenChange(false);
                    onOpenExplore?.();
                  }}
                  className="mt-4 gap-1.5 rounded-lg font-mono text-xs"
                >
                  <Plus className="size-3.5" />
                  <span>Browse Topics</span>
                </Button>
              </div>
            ) : (
              followedTopics.map((topic) => (
                <div
                  key={topic.slug}
                  className="ledger-sheet flex items-center justify-between gap-4 rounded-xl border border-[var(--card-border)] bg-[var(--background)]/40 p-4 transition-all hover:border-[var(--accent)] hover:bg-white"
                >
                  <Link
                    href={`/topic/${topic.slug}`}
                    onClick={() => onOpenChange(false)}
                    className="flex items-center gap-3.5 min-w-0 flex-1 group"
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-[var(--card-border)] bg-[var(--card)] text-[var(--accent-deep)]">
                      <TopicIcon slug={topic.slug} icon={topic.icon} className="size-4.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-serif text-sm font-bold text-[var(--foreground)] group-hover:text-[var(--accent)] transition-colors truncate">
                        {topic.displayName}
                      </p>
                      <p className="font-mono text-xs text-[var(--muted)] truncate">
                        {topic.category} · {topic.deltas.length} deltas tracked
                      </p>
                    </div>
                  </Link>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Link
                      href={`/topic/${topic.slug}`}
                      onClick={() => onOpenChange(false)}
                      className="inline-flex size-8 items-center justify-center rounded-md border border-[var(--card-border)] text-[var(--muted)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] hover:text-[var(--foreground)]"
                      title="Open topic"
                    >
                      <ArrowUpRight className="size-4" />
                    </Link>

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => toggleFollow(topic.slug)}
                      className="h-8 rounded-md px-2 font-mono text-xs text-[var(--danger)] hover:bg-[#fbefed] hover:text-[var(--danger)]"
                      title="Unfollow topic"
                    >
                      <Trash2 className="size-3.5" />
                      <span className="hidden sm:inline ml-1">Unfollow</span>
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="mt-6 flex items-center justify-between border-t border-[var(--card-border)] pt-4">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                onOpenChange(false);
                onOpenExplore?.();
              }}
              className="gap-1.5 rounded-lg font-mono text-xs"
            >
              <Plus className="size-3.5" />
              <span>Explore More Topics</span>
            </Button>

            <Button variant="outline" size="sm" onClick={() => onOpenChange(false)} className="rounded-lg font-mono text-xs">
              Close
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
