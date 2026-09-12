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
    <div className="flex items-center gap-2 overflow-x-auto py-1 scrollbar-none">
      <div className="hidden shrink-0 items-center gap-1.5 pr-2 font-mono text-[10px] font-semibold tracking-wider text-[var(--muted)] uppercase sm:flex">
        <span>TOPICS:</span>
      </div>
      {displayTopics.map((topic, index) => {
        const isActive = topic.slug === currentSlug;
        const newDeltasCount = topic.deltas.filter((d) => d.direction === "new" || d.direction === "up").length;
        const indexStr = (index + 1).toString().padStart(2, "0");

        return (
          <Link
            key={topic.slug}
            href={`/topic/${topic.slug}`}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "group relative flex min-h-[38px] shrink-0 items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-all whitespace-nowrap",
              isActive
                ? "border-[var(--accent-deep)] bg-white text-[var(--foreground)] shadow-sm ring-1 ring-[var(--accent-deep)]/15"
                : "border-[var(--card-border)] bg-[var(--card)] text-[var(--muted)] hover:border-[var(--border-strong)] hover:bg-white hover:text-[var(--foreground)]",
            )}
          >
            {isActive && (
              <span className="absolute -top-px inset-x-2 h-0.5 rounded-full bg-[var(--accent)]" />
            )}
            <span className="font-mono text-[10px] text-[var(--muted)]/70 tabular-nums">
              {indexStr}
            </span>
            <TopicIcon slug={topic.slug} icon={topic.icon} className="size-3.5 shrink-0 text-[var(--accent)]" />
            <span className={cn("font-medium", isActive && "font-semibold text-[var(--foreground)]")}>
              {topic.displayName}
            </span>
            {newDeltasCount > 0 && (
              <span
                className={cn(
                  "rounded px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums",
                  isActive
                    ? "bg-[var(--accent-deep)] text-white"
                    : "bg-[#fbf0dd] text-[var(--warning)] group-hover:bg-[#f6e5c5]",
                )}
              >
                ▲ {newDeltasCount}
              </span>
            )}
          </Link>
        );
      })}

      {onOpenExplore && (
        <button
          type="button"
          onClick={onOpenExplore}
          className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-dashed border-[var(--card-border)] bg-[var(--background)]/60 px-3 py-1.5 text-xs font-medium text-[var(--muted)] transition-all whitespace-nowrap hover:border-[var(--accent)] hover:bg-white hover:text-[var(--accent-deep)]"
        >
          <Plus className="size-3.5 text-[var(--accent)]" />
          <span className="font-mono text-[11px]">Explore Topics</span>
        </button>
      )}
    </div>
  );
}
