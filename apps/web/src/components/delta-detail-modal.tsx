"use client";

import * as React from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowDown, ArrowRight, ArrowUp, ArrowUpRight, ShieldCheck, CirclePlus, X } from "lucide-react";
import type { RichDelta, MockArticle } from "@/lib/mock-data";
import { Button } from "./ui/button";
import { relativeTime } from "@/lib/utils";

const DIRECTION_BADGE = {
  up: { Icon: ArrowUp, label: "Increased", className: "bg-[var(--surface-success)] text-[var(--success)] border-[#cfe3d4]" },
  down: { Icon: ArrowDown, label: "Decreased", className: "bg-[var(--surface-danger)] text-[var(--danger)] border-[#efd0cc]" },
  flat: { Icon: ArrowRight, label: "Unchanged", className: "bg-[var(--background)] text-[var(--muted)] border-[var(--card-border)]" },
  new: { Icon: CirclePlus, label: "New Factor", className: "bg-[var(--surface-warning)] text-[var(--warning)] border-[#ead9bf]" },
};

export function getSupportingArticles(delta: RichDelta, articles: MockArticle[]): MockArticle[] {
  const sourceIds = new Set(delta.sourceArticleIds ?? []);
  return articles.filter((article) => sourceIds.has(article.id));
}

export function DeltaDetailModal({
  delta,
  articles,
  open,
  onOpenChange,
  onSelectArticle,
}: {
  delta: RichDelta | null;
  articles: MockArticle[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectArticle?: (article: MockArticle) => void;
}) {
  if (!delta) return null;

  const badgeStyle = DIRECTION_BADGE[delta.direction];
  const supportingArticles = getSupportingArticles(delta, articles);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out" />
        <Dialog.Content className="ledger-sheet fixed left-1/2 top-1/2 z-50 max-h-[85vh] w-[min(92vw,580px)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-6 shadow-2xl focus:outline-none sm:p-7">
          <div className="flex items-start justify-between gap-4 border-b border-[var(--card-border)] pb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${badgeStyle.className}`}
                >
                  <badgeStyle.Icon className="size-3" aria-hidden />
                  <span>{badgeStyle.label}</span>
                </span>
                <span className="ledger-stamp border border-[var(--card-border)] bg-[var(--background)] text-[var(--muted)]">
                  {delta.category || "Development"}
                </span>
                {delta.impact && (
                  <span className="font-mono text-[11px] text-[var(--muted)]">
                    IMPACT: <span className="font-semibold text-[var(--foreground)]">{delta.impact}</span>
                  </span>
                )}
              </div>
              <Dialog.Title className="mt-2.5 font-serif text-xl font-bold leading-snug text-[var(--foreground)]">
                {delta.statement}
              </Dialog.Title>
              <Dialog.Description className="sr-only">Context and supporting reports for this change.</Dialog.Description>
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

          <div className="mt-5 space-y-4">
            {delta.details && (
              <div className="rounded-lg border border-[var(--card-border)] bg-[var(--background)]/70 p-4 text-xs leading-relaxed text-[var(--foreground)]/90">
                <h4 className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--muted)] mb-1.5">
                  EDITORIAL ANALYSIS &amp; CONTEXT
                </h4>
                <p className="text-sm leading-relaxed text-[var(--foreground)]/85">{delta.details}</p>
              </div>
            )}

            <div>
              <h4 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--muted)] mb-3">
                Supporting Citations &amp; Evidence ({supportingArticles.length})
              </h4>
              <div className="space-y-2.5">
                {supportingArticles.length > 0 ? (
                  supportingArticles.map((article) => (
                    <div
                      key={article.id}
                      className="group flex flex-col justify-between gap-2.5 rounded-lg border border-[var(--card-border)] bg-[var(--background)]/40 p-4 transition-all hover:border-[var(--accent)] hover:bg-white"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--accent-deep)]">
                          {article.outletName}
                        </span>
                        <span suppressHydrationWarning className="font-mono text-[11px] text-[var(--muted)] tabular-nums">
                          {relativeTime(article.publishedAt)}
                        </span>
                      </div>
                      <p className="font-serif text-[15px] font-bold leading-snug text-[var(--foreground)]">
                        {article.title}
                      </p>
                      {article.snippet && (
                        <p className="text-xs leading-relaxed text-[var(--muted)] line-clamp-2">
                          {article.snippet}
                        </p>
                      )}
                      <div className="mt-1 flex items-center justify-between border-t border-[var(--card-border)]/60 pt-2">
                        <div className="flex flex-wrap items-center gap-2">
                          {article.analysis ? (
                            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-[var(--success)] uppercase">
                              <ShieldCheck className="size-3" />
                              Analyzed ({article.analysis.qualityChecklist.grade} quality)
                            </span>
                          ) : (
                            <span className="font-mono text-[10px] text-[var(--muted)] uppercase">
                              Verification pending
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          {onSelectArticle && article.analysis && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                onOpenChange(false);
                                onSelectArticle(article);
                              }}
                              className="h-7 gap-1 rounded-md px-2 text-xs text-[var(--accent-deep)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-deep)]"
                            >
                              <span className="font-mono text-[11px]">Inspect Analysis</span>
                              <ArrowUpRight className="size-3" />
                            </Button>
                          )}
                          <a
                            href={article.url}
                            target="_blank"
                            rel="noreferrer noopener"
                            onClick={(event) => event.stopPropagation()}
                            className="inline-flex size-7 items-center justify-center rounded-md border border-[var(--card-border)] text-[var(--accent-deep)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]"
                            aria-label={`Read original article: ${article.title}`}
                            title="Read original article"
                          >
                            <ArrowUpRight className="size-3.5" aria-hidden />
                          </a>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="font-mono text-xs text-[var(--muted)]">
                    Direct citations are being verified by the ingestion pipeline.
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="mt-6 flex justify-end border-t border-[var(--card-border)] pt-4">
            <Button variant="outline" size="sm" onClick={() => onOpenChange(false)} className="rounded-lg font-mono text-xs">
              Close
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
