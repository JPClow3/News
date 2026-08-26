"use client";

import * as React from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowUpRight, Layers, Newspaper, X } from "lucide-react";
import type { RichEvent, MockArticle } from "@/lib/mock-data";
import { CoverageBar } from "./coverage-bar";
import { Button } from "./ui/button";
import { relativeTime } from "@/lib/utils";

export function EventLensModal({
  event,
  articles,
  open,
  onOpenChange,
  onSelectArticle,
  onFilterByEvent,
}: {
  event: RichEvent | null;
  articles: MockArticle[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectArticle?: (article: MockArticle) => void;
  onFilterByEvent?: (eventId: string) => void;
}) {
  if (!event) return null;

  const memberArticles = articles.filter(
    (a) => event.articleIds?.includes(a.id) || a.eventId === event.id,
  );

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[88vh] w-[min(94vw,660px)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-[var(--card-border)] bg-[var(--card)] p-6 shadow-2xl focus:outline-none">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
                  <Layers className="size-3.5" /> Clustered Development
                </span>
                <span className="text-xs text-[var(--muted)]">· {event.sourceCount} sources</span>
              </div>
              <Dialog.Title className="mt-1.5 text-xl font-semibold leading-snug">
                {event.title}
              </Dialog.Title>
            </div>
            <Dialog.Close asChild>
              <button
                className="rounded-md p-1.5 text-[var(--muted)] hover:bg-white/5 hover:text-white"
                aria-label="Close"
              >
                <X className="size-4" />
              </button>
            </Dialog.Close>
          </div>

          {/* Coverage Split Bar */}
          <div className="mt-5 rounded-xl border border-[var(--card-border)] bg-white/[0.02] p-4">
            <div className="mb-2 flex items-center justify-between text-xs font-medium uppercase tracking-wider text-[var(--muted)]">
              <span>Political Coverage Distribution</span>
              <span className="text-[var(--foreground)]">{event.sourceCount} Outlets Reporting</span>
            </div>
            <CoverageBar coverage={event.coverage} showLabels className="w-full" />
          </div>

          {/* Three-Lens Narrative Breakdown */}
          <div className="mt-5 space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
              Multi-Lens Narrative Framing
            </h4>

            {/* Left Lens */}
            <div className="rounded-xl border border-blue-500/20 bg-blue-500/[0.03] p-4">
              <div className="flex items-center gap-2">
                <span className="size-2 rounded-full bg-[var(--left-color)]" />
                <h5 className="text-xs font-semibold uppercase tracking-wider text-[var(--left-color)]">
                  Left-Leaning Framing Lens
                </h5>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[var(--foreground)]/90">
                {event.lenses.left}
              </p>
            </div>

            {/* Center Lens */}
            <div className="rounded-xl border border-slate-500/20 bg-slate-500/[0.03] p-4">
              <div className="flex items-center gap-2">
                <span className="size-2 rounded-full bg-[var(--center-color)]" />
                <h5 className="text-xs font-semibold uppercase tracking-wider text-[var(--center-color)]">
                  Center / Wire Consensus Lens
                </h5>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[var(--foreground)]/90">
                {event.lenses.center}
              </p>
            </div>

            {/* Right Lens */}
            <div className="rounded-xl border border-rose-500/20 bg-rose-500/[0.03] p-4">
              <div className="flex items-center gap-2">
                <span className="size-2 rounded-full bg-[var(--right-color)]" />
                <h5 className="text-xs font-semibold uppercase tracking-wider text-[var(--right-color)]">
                  Right-Leaning Framing Lens
                </h5>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[var(--foreground)]/90">
                {event.lenses.right}
              </p>
            </div>
          </div>

          {/* Clustered Articles */}
          <div className="mt-6">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)] mb-3">
              Clustered Articles ({memberArticles.length})
            </h4>
            <div className="space-y-2">
              {memberArticles.map((art) => (
                <div
                  key={art.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[var(--card-border)] bg-white/[0.01] p-3 transition-colors hover:bg-white/[0.03]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-semibold text-[var(--accent)]">{art.outletName}</span>
                      <span className="text-[var(--muted)]">·</span>
                      <span className="text-[var(--muted)] tabular-nums">
                        {relativeTime(art.publishedAt)}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-sm font-medium text-[var(--foreground)]">
                      {art.title}
                    </p>
                  </div>
                  {onSelectArticle && art.analysis && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        onOpenChange(false);
                        onSelectArticle(art);
                      }}
                      className="shrink-0 gap-1 text-xs text-[var(--accent)] hover:text-white"
                    >
                      <span>Analysis</span>
                      <ArrowUpRight className="size-3" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Action buttons */}
          <div className="mt-6 flex items-center justify-between border-t border-[var(--card-border)] pt-4">
            {onFilterByEvent ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  onFilterByEvent(event.id);
                  onOpenChange(false);
                }}
              >
                <Newspaper className="mr-1.5 size-3.5" />
                Filter page to this event
              </Button>
            ) : <div />}
            <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
