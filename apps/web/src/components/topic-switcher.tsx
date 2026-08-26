"use client";

import * as React from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { getAllTopics } from "@/lib/mock-data";
import { useUserStore } from "@/lib/user-store";
import { cn } from "@/lib/utils";

export function TopicSwitcher({
  currentSlug,
  onOpenExplore,
}: {
  currentSlug: string;
  onOpenExplore?: () => void;
}) {
  const allTopics = getAllTopics();
  const { followedSlugs } = useUserStore();

  const followedTopics = allTopics.filter((t) => followedSlugs.includes(t.slug));
  const displayTopics = followedTopics.length > 0 ? followedTopics : allTopics;

  return (
    <div className="flex items-center gap-2 overflow-x-auto py-2 scrollbar-none">
      {displayTopics.map((topic) => {
        const isActive = topic.slug === currentSlug;
        const newDeltasCount = topic.deltas.filter((d) => d.direction === "new" || d.direction === "up").length;

        return (
          <Link
            key={topic.slug}
            href={`/topic/${topic.slug}`}
            className={cn(
              "group flex items-center gap-2 rounded-xl border px-3.5 py-1.5 text-xs font-medium transition-all whitespace-nowrap",
              isActive
                ? "border-[var(--accent)] bg-[var(--accent-soft)] text-white shadow-sm ring-1 ring-[var(--accent)]/50"
                : "border-[var(--card-border)] bg-white/[0.02] text-[var(--muted)] hover:border-white/20 hover:bg-white/[0.05] hover:text-white",
            )}
          >
            <span className="text-sm" aria-hidden>{topic.icon}</span>
            <span className="font-medium">{topic.displayName}</span>
            {newDeltasCount > 0 && (
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.2 text-[10px] font-bold tabular-nums",
                  isActive
                    ? "bg-[var(--accent)] text-white"
                    : "bg-amber-400/20 text-amber-300 group-hover:bg-amber-400/30",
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
          className="flex items-center gap-1.5 rounded-xl border border-dashed border-[var(--card-border)] px-3 py-1.5 text-xs font-medium text-[var(--muted)] hover:border-[var(--accent)]/50 hover:bg-white/[0.03] hover:text-white transition-all whitespace-nowrap"
        >
          <Plus className="size-3.5" />
          <span>Explore Topics</span>
        </button>
      )}
    </div>
  );
}
