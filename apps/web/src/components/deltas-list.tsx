"use client";

import * as React from "react";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ChevronRight,
  CirclePlus,
  type LucideIcon,
} from "lucide-react";
import type { Delta } from "@news/core";
import type { RichDelta, MockArticle } from "@/lib/mock-data";
import { DeltaDetailModal } from "./delta-detail-modal";
import { cn } from "@/lib/utils";

const STYLE: Record<
  Delta["direction"],
  { Icon: LucideIcon; label: string; className: string }
> = {
  up: { Icon: ArrowUp, label: "Increased", className: "text-[var(--success)] bg-[var(--surface-success)] border-[#cfe3d4]" },
  down: { Icon: ArrowDown, label: "Decreased", className: "text-[var(--danger)] bg-[var(--surface-danger)] border-[#efd0cc]" },
  flat: { Icon: ArrowRight, label: "Unchanged", className: "text-[var(--muted)] bg-[var(--background)] border-[var(--card-border)]" },
  new: { Icon: CirclePlus, label: "New Factor", className: "text-[var(--warning)] bg-[var(--surface-warning)] border-[#ead9bf]" },
};

export function DeltasList({
  deltas,
  articles = [],
  onSelectArticle,
}: {
  deltas: (Delta | RichDelta)[];
  articles?: MockArticle[];
  onSelectArticle?: (article: MockArticle) => void;
}) {
  const [filterDirection, setFilterDirection] = useState<string>("all");
  const [selectedDelta, setSelectedDelta] = useState<RichDelta | null>(null);

  const filteredDeltas = deltas.filter((d) => {
    if (filterDirection === "all") return true;
    return d.direction === filterDirection;
  });

  const countByDir = {
    all: deltas.length,
    up: deltas.filter((d) => d.direction === "up").length,
    down: deltas.filter((d) => d.direction === "down").length,
    flat: deltas.filter((d) => d.direction === "flat").length,
    new: deltas.filter((d) => d.direction === "new").length,
  };

  return (
    <div className="space-y-3">
      {/* Direction Filters */}
      <div className="flex flex-wrap items-center gap-1.5 pb-1">
        <button
          type="button"
          onClick={() => setFilterDirection("all")}
          className={cn(
            "inline-flex min-h-8 items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
            filterDirection === "all"
              ? "bg-[var(--card)] text-[var(--foreground)] shadow-sm"
              : "text-[var(--muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--foreground)]",
          )}
        >
          All ({countByDir.all})
        </button>
        {countByDir.up > 0 && (
          <button
            type="button"
            onClick={() => setFilterDirection("up")}
            className={cn(
              "inline-flex min-h-8 items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium transition-colors",
              filterDirection === "up"
                ? "bg-[var(--surface-success)] text-[var(--success)] border border-[#cfe3d4]"
                : "text-[var(--muted)] hover:bg-[var(--surface-success)] hover:text-[var(--success)]",
            )}
          >
            <ArrowUp className="size-3.5" aria-hidden /> Increased ({countByDir.up})
          </button>
        )}
        {countByDir.down > 0 && (
          <button
            type="button"
            onClick={() => setFilterDirection("down")}
            className={cn(
              "inline-flex min-h-8 items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium transition-colors",
              filterDirection === "down"
                ? "bg-[var(--surface-danger)] text-[var(--danger)] border border-[#efd0cc]"
                : "text-[var(--muted)] hover:bg-[var(--surface-danger)] hover:text-[var(--danger)]",
            )}
          >
            <ArrowDown className="size-3.5" aria-hidden /> Decreased ({countByDir.down})
          </button>
        )}
        {countByDir.flat > 0 && (
          <button
            type="button"
            onClick={() => setFilterDirection("flat")}
            className={cn(
              "inline-flex min-h-8 items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium transition-colors",
              filterDirection === "flat"
                ? "bg-[var(--card)] text-[var(--foreground)]"
                : "text-[var(--muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--foreground)]",
            )}
          >
            <ArrowRight className="size-3.5" aria-hidden /> Unchanged ({countByDir.flat})
          </button>
        )}
        {countByDir.new > 0 && (
          <button
            type="button"
            onClick={() => setFilterDirection("new")}
            className={cn(
              "inline-flex min-h-8 items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium transition-colors",
              filterDirection === "new"
                ? "bg-[var(--surface-warning)] text-[var(--warning)] border border-[#ead9bf]"
                : "text-[var(--muted)] hover:bg-[var(--surface-warning)] hover:text-[var(--warning)]",
            )}
          >
            <CirclePlus className="size-3.5" aria-hidden /> New ({countByDir.new})
          </button>
        )}
      </div>

      {/* Deltas Items */}
      <ul className="space-y-2">
        <AnimatePresence mode="popLayout">
          {filteredDeltas.map((delta, i) => {
            const style = STYLE[delta.direction];
            const richDelta = delta as RichDelta;

            return (
              <motion.li
                key={delta.statement}
                layout
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{
                  delay: i * 0.04,
                  type: "spring",
                  stiffness: 240,
                  damping: 26,
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    const d = richDelta.id
                      ? richDelta
                      : {
                          ...delta,
                          id: `delta-${i}`,
                          sourceArticleIds: delta.sourceArticleIds || [],
                        };
                    setSelectedDelta(d);
                  }}
                   className="group flex w-full items-start justify-between gap-3 rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-3 text-left transition-all hover:border-[var(--accent)]/40 hover:bg-[var(--accent-soft)]/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className={cn(
                        "inline-flex min-w-10 justify-center rounded-md border px-1.5 py-0.5 text-xs font-semibold tabular-nums mt-0.5",
                        style.className,
                      )}
                      aria-label={`Change direction: ${delta.direction}`}
                    >
                      <style.Icon className="size-3.5" aria-hidden />
                      <span className="sr-only">{style.label}</span>
                    </span>
                    <div className="min-w-0">
                       <p className="text-sm font-medium leading-snug text-[var(--foreground)]">
                        {delta.statement}
                      </p>
                      {richDelta.category && (
                        <div className="mt-1.5 flex items-center gap-2">
                           <span className="rounded bg-[var(--background)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--muted)]">
                            {richDelta.category}
                          </span>
                          {delta.sourceArticleIds && delta.sourceArticleIds.length > 0 && (
                            <span className="text-[11px] text-[var(--accent)]">
                              {delta.sourceArticleIds.length} source{delta.sourceArticleIds.length > 1 ? "s" : ""} cited
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <ChevronRight
                    className="mt-1 size-4 shrink-0 text-[var(--muted)] opacity-50 transition-all group-hover:translate-x-0.5 group-hover:opacity-100 group-hover:text-[var(--accent)]"
                    aria-hidden
                  />
                </button>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>

      {/* Delta Detail Modal */}
      <DeltaDetailModal
        delta={selectedDelta}
        articles={articles}
        open={Boolean(selectedDelta)}
        onOpenChange={(open) => !open && setSelectedDelta(null)}
        onSelectArticle={onSelectArticle}
      />
    </div>
  );
}
