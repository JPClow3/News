"use client";

import * as React from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { useUserStore } from "@/lib/user-store";
import { useTopicCatalog } from "@/lib/topic-catalog";
import { cn } from "@/lib/utils";
import { TopicIcon } from "./topic-icon";

export function TopicSwitcher({
  currentSlug,
  onOpenExplore,
}: {
  currentSlug: string;
  onOpenExplore?: () => void;
}) {
  const allTopics = useTopicCatalog();
  const { followedSlugs } = useUserStore();

  const followedTopics = allTopics.filter((t) => followedSlugs.includes(t.slug));
  const displayTopics = followedTopics.length > 0 ? followedTopics : allTopics;

  return (
    <div className="flex items-center gap-2 overflow-x-auto py-1.5 scrollbar-none">
      {displayTopics.map((topic) => {
        const isActive = topic.slug === currentSlug;
        const newDeltasCount = topic.deltas.filter((d) => d.direction === "new" || d.direction === "up").length;

        return (
          <Link
            key={topic.slug}
            href={`/topic/${topic.slug}`}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "group flex min-h-9 shrink-0 items-center gap-2 rounded-md border px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap",
              isActive
                ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-deep)] shadow-sm"
                : "border-[var(--card-border)] bg-[var(--card)] text-[var(--muted)] hover:border-[var(--accent)] hover:bg-white hover:text-[var(--foreground)]",
            )}
          >
            <TopicIcon slug={topic.slug} icon={topic.icon} className="size-3.5 shrink-0" />
            <span className="font-medium">{topic.displayName}</span>
            {newDeltasCount > 0 && (
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.2 text-[10px] font-bold tabular-nums",
                  isActive
                    ? "bg-[var(--accent-deep)] text-white"
                    : "bg-[#fbf0dd] text-[var(--warning)] group-hover:bg-[#f6e5c5]",
                )}
              >
                {newDeltasCount}
              </span>
            )}
          </Link>
        );
      })}

      {onOpenExplore && (
        <button
          type="button"
          onClick={onOpenExplore}
          className="flex items-center gap-1.5 rounded-lg border border-dashed border-[var(--card-border)] px-3 py-1.5 text-xs font-medium text-[var(--muted)] transition-all whitespace-nowrap hover:border-[var(--accent)]/50 hover:bg-[var(--accent-soft)] hover:text-[var(--accent-deep)]"
        >
          <Plus className="size-3.5" />
          <span>Explore Topics</span>
        </button>
      )}
    </div>
  );
}
