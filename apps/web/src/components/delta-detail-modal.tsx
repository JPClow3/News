"use client";

import * as React from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowUpRight, ShieldCheck, X } from "lucide-react";
import type { RichDelta, MockArticle } from "@/lib/mock-data";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { relativeTime } from "@/lib/utils";

const DIRECTION_BADGE = {
  up: { symbol: "↑", label: "Increased", className: "bg-emerald-400/10 text-emerald-400 border-emerald-400/20" },
  down: { symbol: "↓", label: "Decreased", className: "bg-rose-400/10 text-rose-400 border-rose-400/20" },
  flat: { symbol: "→", label: "Unchanged", className: "bg-white/5 text-[var(--muted)] border-white/10" },
  new: { symbol: "NEW", label: "New Factor", className: "bg-amber-300/10 text-amber-300 border-amber-300/20" },
};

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
  const supportingArticles = articles.filter(
    (a) => delta.sourceArticleIds?.includes(a.id) || a.topicSlug === "russia-ukraine-war",
  );

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[85vh] w-[min(92vw,580px)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-[var(--card-border)] bg-[var(--card)] p-6 shadow-2xl focus:outline-none">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold ${badgeStyle.className}`}
                >
                  <span>{badgeStyle.symbol}</span>
                  <span>{badgeStyle.label}</span>
                </span>
                <Badge variant="outline">{delta.category || "Development"}</Badge>
                {delta.impact && (
                  <span className="text-xs text-[var(--muted)]">
                    Impact: <span className="text-[var(--foreground)] font-medium">{delta.impact}</span>
                  </span>
                )}
              </div>
              <Dialog.Title className="mt-2.5 text-lg font-semibold leading-snug">
                {delta.statement}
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

          <div className="mt-5 space-y-4">
            {delta.details && (
              <div className="rounded-xl border border-[var(--card-border)] bg-white/[0.02] p-4 text-sm leading-relaxed text-[var(--foreground)]/90">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)] mb-1">
                  Analysis & Context
                </h4>
                <p>{delta.details}</p>
              </div>
            )}

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)] mb-3">
                Supporting Citations & Evidence ({supportingArticles.length})
              </h4>
              <div className="space-y-2.5">
                {supportingArticles.length > 0 ? (
                  supportingArticles.map((article) => (
                    <div
                      key={article.id}
                      className="group flex flex-col justify-between gap-2 rounded-xl border border-[var(--card-border)] bg-white/[0.01] p-3.5 transition-colors hover:border-[var(--accent)]/40 hover:bg-white/[0.03]"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[var(--accent)]">
                          {article.outletName}
                        </span>
                        <span className="text-[var(--muted)] tabular-nums">
                          {relativeTime(article.publishedAt)}
                        </span>
                      </div>
                      <p className="text-sm font-medium leading-snug text-[var(--foreground)]">
                        {article.title}
                      </p>
                      {article.snippet && (
                        <p className="text-xs text-[var(--muted)] line-clamp-2">
                          {article.snippet}
                        </p>
                      )}
                      <div className="mt-1 flex items-center justify-between pt-1 border-t border-white/5">
                        <div className="flex items-center gap-2">
                          {article.analysis ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400">
                              <ShieldCheck className="size-3" />
                              Bias Analyzed ({article.analysis.qualityChecklist.grade} quality)
                            </span>
                          ) : (
                            <span className="text-[11px] text-[var(--muted)]">
                              Verification pending
                            </span>
                          )}
                        </div>
                        {onSelectArticle && article.analysis && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              onOpenChange(false);
                              onSelectArticle(article);
                            }}
                            className="h-6 gap-1 px-2 text-xs text-[var(--accent)] hover:text-white"
                          >
                            <span>Inspect Analysis</span>
                            <ArrowUpRight className="size-3" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-[var(--muted)]">
                    Direct citations are being verified by the ingestion pipeline.
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="mt-6 flex justify-end">
            <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
