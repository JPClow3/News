"use client";

import * as React from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowUpRight, Layers, X } from "lucide-react";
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
        <Dialog.Content className="ledger-sheet fixed left-1/2 top-1/2 z-50 max-h-[88vh] w-[min(94vw,680px)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-6 shadow-2xl focus:outline-none sm:p-7">
          <div className="flex items-start justify-between gap-4 border-b border-[var(--card-border)] pb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="ledger-stamp border border-[var(--accent-deep)]/25 bg-[var(--accent-soft)] text-[var(--accent-deep)]">
                  Clustered Development
                </span>
                <span className="font-mono text-xs text-[var(--muted)]">· {event.sourceCount} sources verified</span>
              </div>
              <Dialog.Title className="mt-2.5 font-serif text-xl font-bold leading-snug text-[var(--foreground)]">
                {event.title}
              </Dialog.Title>
              <Dialog.Description className="sr-only">Compare coverage and perspectives for this development.</Dialog.Description>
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

          {/* Coverage Split Bar */}
          <div className="mt-5 rounded-lg border border-[var(--card-border)] bg-[var(--background)]/70 p-4">
            <div className="mb-2 flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
              <span>Political Coverage Distribution</span>
              <span className="text-[var(--foreground)]">{event.sourceCount} Outlets Reporting</span>
            </div>
            <CoverageBar coverage={event.coverage} showLabels className="w-full" />
          </div>

          {/* Three-Lens Narrative Breakdown */}
          <div className="mt-6 space-y-3.5">
            <h4 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
              Multi-Lens Narrative Framing
            </h4>

            {/* Left Lens */}
            <div className="rounded-lg border-l-2 border-l-[var(--left-color)] border border-[var(--card-border)] bg-[#f4f8fa] p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="size-1.5 rounded-full bg-[var(--left-color)]" />
                <h5 className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--left-color)]">
                  Left-Leaning Editorial Lens
                </h5>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[var(--foreground)]/90 font-sans">
                {event.lenses.left}
              </p>
            </div>

            {/* Center Lens */}
            <div className="rounded-lg border-l-2 border-l-[var(--center-color)] border border-[var(--card-border)] bg-[#faf8f4] p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="size-1.5 rounded-full bg-[var(--center-color)]" />
                <h5 className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--center-color)]">
                  Center / Wire Consensus Lens
                </h5>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[var(--foreground)]/90 font-sans">
                {event.lenses.center}
              </p>
            </div>

            {/* Right Lens */}
            <div className="rounded-lg border-l-2 border-l-[var(--right-color)] border border-[var(--card-border)] bg-[#fff7f5] p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="size-1.5 rounded-full bg-[var(--right-color)]" />
                <h5 className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--right-color)]">
                  Right-Leaning Editorial Lens
                </h5>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[var(--foreground)]/90 font-sans">
                {event.lenses.right}
              </p>
            </div>
          </div>

          {/* Clustered Articles */}
          <div className="mt-6">
            <h4 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--muted)] mb-3">
              Clustered Articles ({memberArticles.length})
            </h4>
            <div className="space-y-2">
              {memberArticles.map((art) => (
                <div
                  key={art.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-[var(--card-border)] bg-[var(--background)]/40 p-3.5 transition-all hover:border-[var(--accent)] hover:bg-white"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--accent-deep)]">{art.outletName}</span>
                      <span className="text-[var(--muted)]">·</span>
                      <span suppressHydrationWarning className="font-mono text-[11px] text-[var(--muted)] tabular-nums">
                        {relativeTime(art.publishedAt)}
                      </span>
                    </div>
                    <p className="mt-1 truncate font-serif text-sm font-bold text-[var(--foreground)]">
                      {art.title}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {onSelectArticle && art.analysis && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          onOpenChange(false);
                          onSelectArticle(art);
                        }}
                        className="h-8 gap-1 rounded-md px-2 text-xs text-[var(--accent-deep)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-deep)]"
                      >
                        <span className="font-mono text-[11px]">Analysis</span>
                        <ArrowUpRight className="size-3" />
                      </Button>
                    )}
                    <a
                      href={art.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex size-8 items-center justify-center rounded-md border border-[var(--card-border)] text-[var(--accent-deep)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]"
                      aria-label={`Read original article: ${art.title}`}
                      title="Read original article"
                    >
                      <ArrowUpRight className="size-3.5" aria-hidden />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Footer Actions */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--card-border)] pt-4">
            {onFilterByEvent && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  onFilterByEvent(event.id);
                  onOpenChange(false);
                }}
                className="gap-1.5 rounded-lg font-mono text-xs"
              >
                <Layers className="size-3.5" />
                <span>Filter Stream to This Event</span>
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={() => onOpenChange(false)} className="rounded-lg font-mono text-xs ml-auto">
              Close
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
