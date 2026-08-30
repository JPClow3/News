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
    <div className="border-t border-[var(--card-border)] pt-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-deep)]">
            What changed since yesterday
          </p>
          <p className="mt-1 text-xs text-[var(--muted)]">
            Select a change to see the evidence behind it.
          </p>
        </div>
        <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-deep)]">
          {visibleDeltas.length} signals
        </span>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-[var(--card-border)] lg:gap-0">
        {visibleDeltas.map((delta) => {
          const direction = DIRECTION_STYLE[delta.direction];
          const Icon = direction.Icon;

          return (
            <button
              key={delta.id}
              type="button"
              onClick={() => setSelectedDelta(delta)}
              className="group flex min-h-24 flex-col items-start gap-2 text-left transition-colors first:lg:pr-4 lg:px-4 lg:first:pl-0 lg:last:pr-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--card)]"
            >
              <span className={cn("flex items-center gap-1.5 text-xs font-semibold", direction.className)}>
                <Icon className="size-4" aria-hidden />
                <span>{direction.label}</span>
              </span>
              <span className="text-sm font-semibold leading-snug text-[var(--foreground)] transition-colors group-hover:text-[var(--accent-deep)]">
                {delta.statement}
              </span>
              <span className="text-[11px] text-[var(--muted)]">
                {delta.sourceArticleIds.length} supporting {delta.sourceArticleIds.length === 1 ? "report" : "reports"}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
        <button
          type="button"
          onClick={() => visibleDeltas[0] && setSelectedDelta(visibleDeltas[0])}
          className="font-semibold text-[var(--accent-deep)] underline decoration-[var(--accent)]/35 underline-offset-4 hover:text-[var(--foreground)]"
        >
          Why this changed
        </button>
        <a
          href="#article-reports"
          className="font-semibold text-[var(--accent-deep)] underline decoration-[var(--accent)]/35 underline-offset-4 hover:text-[var(--foreground)]"
        >
          See supporting reports
        </a>
      </div>

      <DeltaDetailModal
        delta={selectedDelta}
        articles={articles}
        open={Boolean(selectedDelta)}
        onOpenChange={(open) => !open && setSelectedDelta(null)}
      />
    </div>
  );
}
