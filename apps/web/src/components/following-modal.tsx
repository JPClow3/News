"use client";

import * as React from "react";
import Link from "next/link";
import * as Dialog from "@radix-ui/react-dialog";
import {
  Heart,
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
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[85vh] w-[min(92vw,600px)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-3xl border border-[var(--card-border)] bg-[var(--card)] p-6 sm:p-8 shadow-2xl focus:outline-none">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="flex size-7 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]">
                  <Heart className="size-4 fill-[var(--accent)]" />
                </span>
                <Dialog.Title className="text-xl font-bold text-[var(--foreground)]">
                  Followed Topics ({followedTopics.length})
                </Dialog.Title>
              </div>
              <Dialog.Description className="mt-1 text-xs text-[var(--muted)]">
                Manage your active topics. Living briefings and daily deltas are tracked for everything you follow.
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--foreground)]">
                <X className="size-4" />
              </button>
            </Dialog.Close>
          </div>

          <div className="mt-6 space-y-3">
            {followedTopics.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--card-border)] p-8 text-center">
                <p className="text-sm font-medium text-[var(--foreground)]">You are not following any topics yet</p>
                <p className="mt-1 text-xs text-[var(--muted)]">Explore the topic catalog to follow subjects.</p>
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => {
                    onOpenChange(false);
                    onOpenExplore?.();
                  }}
                  className="mt-4 gap-1.5"
                >
                  <Plus className="size-3.5" />
                  <span>Browse Topics</span>
                </Button>
              </div>
            ) : (
              followedTopics.map((topic) => (
                <div
                  key={topic.slug}
                  className="flex items-center justify-between gap-4 rounded-2xl border border-[var(--card-border)] bg-[var(--card)] p-4 transition-colors hover:bg-[var(--accent-soft)]/45"
                >
                  <Link
                    href={`/topic/${topic.slug}`}
                    onClick={() => onOpenChange(false)}
                    className="flex items-center gap-3.5 min-w-0 flex-1 group"
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-deep)]">
                      <TopicIcon slug={topic.slug} icon={topic.icon} className="size-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[var(--foreground)] group-hover:text-[var(--accent)] transition-colors truncate">
                        {topic.displayName}
                      </p>
                      <p className="text-xs text-[var(--muted)]">
                        {topic.category} · {topic.deltas.length} deltas tracked
                      </p>
                    </div>
                  </Link>

                  <div className="flex items-center gap-2 shrink-0">
                    <Link
                      href={`/topic/${topic.slug}`}
                      onClick={() => onOpenChange(false)}
                      className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--foreground)]"
                      title="Open topic"
                    >
                      <ArrowUpRight className="size-4" />
                    </Link>

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => toggleFollow(topic.slug)}
                      className="h-8 px-2 text-xs text-[var(--danger)] hover:bg-[#fbefed] hover:text-[var(--danger)]"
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
              className="gap-1.5 text-xs"
            >
              <Plus className="size-3.5" />
              <span>Explore More Topics</span>
            </Button>

            <Button variant="secondary" size="sm" onClick={() => onOpenChange(false)}>
              Done
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
