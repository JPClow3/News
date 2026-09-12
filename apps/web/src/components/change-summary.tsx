"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, ArrowRight, CirclePlus } from "lucide-react";
import type { MockArticle, RichDelta } from "@/lib/mock-data";
import { DeltaDetailModal } from "./delta-detail-modal";
import { cn } from "@/lib/utils";

const DIRECTION_STYLE = {
  up: {
    label: "Increased",
    className: "text-[var(--success)]",
    Icon: ArrowUp,
  },
  down: {
    label: "Decreased",
    className: "text-[var(--danger)]",
    Icon: ArrowDown,
  },
  flat: {
    label: "Unchanged",
    className: "text-[var(--muted)]",
    Icon: ArrowRight,
  },
  new: {
    label: "New",
    className: "text-[var(--warning)]",
    Icon: CirclePlus,
  },
} as const;

export function ChangeSummary({
  deltas,
  articles,
}: {
  deltas: RichDelta[];
  articles: MockArticle[];
}) {
  const [selectedDelta, setSelectedDelta] = useState<RichDelta | null>(null);
  const visibleDeltas = deltas.slice(0, 4);

  return (
    <div className="border-t border-[var(--card-border)] pt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="size-1.5 rounded-full bg-[var(--coral-marker)]" />
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--accent-deep)]">
              What changed since yesterday
            </p>
          </div>
          <p className="mt-1 text-xs text-[var(--muted)]">
            Select a change to see the evidence behind it.
          </p>
        </div>
        <span className="ledger-stamp border border-[var(--accent-deep)]/25 bg-[var(--accent-soft)] text-[var(--accent-deep)]">
          {visibleDeltas.length} changes
        </span>
      </div>

      {/* Ledger Delta Register Grid */}
      {visibleDeltas.length === 0 && <p className="mt-4 text-sm leading-relaxed text-[var(--muted)]">No changes have been recorded yet. Available reporting appears below.</p>}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {visibleDeltas.map((delta, index) => {
          const direction = DIRECTION_STYLE[delta.direction];
          const Icon = direction.Icon;
          const regCode = `SIG-${(index + 1).toString().padStart(2, "0")}`;

          return (
            <button
              key={delta.id}
              type="button"
              onClick={() => setSelectedDelta(delta)}
              className="group flex min-h-[110px] flex-col justify-between rounded-lg border border-[var(--card-border)] bg-[var(--background)]/40 p-3.5 text-left transition-all hover:border-[var(--accent)] hover:bg-white hover:shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <div>
                <div className="flex items-center justify-between gap-1.5 pb-2">
                  <span className={cn("inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-wider", direction.className)}>
                    <Icon className="size-3.5" aria-hidden />
                    <span>{direction.label}</span>
                  </span>
                  <span className="font-mono text-[9px] text-[var(--muted)]/60 uppercase">
                    {regCode}
                  </span>
                </div>
                <span className="block text-sm font-semibold leading-snug text-[var(--foreground)] transition-colors group-hover:text-[var(--accent-deep)]">
                  {delta.statement}
                </span>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--card-border)]/60 pt-2 text-xs text-[var(--muted)]">
                <span>
                  {delta.sourceArticleIds.length} supporting {delta.sourceArticleIds.length === 1 ? "report" : "reports"}
                </span>
                <span className="text-[var(--accent-deep)] font-semibold">
                  View evidence →
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {visibleDeltas.length > 0 && <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
        <button
          type="button"
          onClick={() => visibleDeltas[0] && setSelectedDelta(visibleDeltas[0])}
          className="font-semibold text-[var(--accent-deep)] underline decoration-[var(--accent)]/40 underline-offset-4 transition-colors hover:text-[var(--foreground)]"
        >
          Why this changed
        </button>
        <a
          href="#article-reports"
          className="font-semibold text-[var(--accent-deep)] underline decoration-[var(--accent)]/40 underline-offset-4 transition-colors hover:text-[var(--foreground)]"
        >
          See supporting reports
        </a>
      </div>}

      <DeltaDetailModal
        delta={selectedDelta}
        articles={articles}
        open={Boolean(selectedDelta)}
        onOpenChange={(open) => !open && setSelectedDelta(null)}
      />
    </div>
  );
}
