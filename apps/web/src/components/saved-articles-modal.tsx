"use client";

import * as React from "react";
import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Bookmark, FileSearch, Trash2, X, ArrowUpRight } from "lucide-react";
import { MOCK_ARTICLES, type MockArticle } from "@/lib/mock-data";
import { resolveSavedArticles, useUserStore } from "@/lib/user-store";
import { AnalysisSheet } from "./analysis-sheet";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { relativeTime } from "@/lib/utils";

export function SavedArticlesModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { savedArticleIds, cachedArticles, toggleSaveArticle } = useUserStore();
  const [selectedArticle, setSelectedArticle] = useState<MockArticle | null>(null);

  const savedArticles = resolveSavedArticles(savedArticleIds, cachedArticles, MOCK_ARTICLES);

  return (
    <>
      <Dialog.Root open={open} onOpenChange={onOpenChange}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md" />
          <Dialog.Content className="ledger-sheet fixed left-1/2 top-1/2 z-50 max-h-[85vh] w-[min(92vw,620px)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-6 shadow-2xl focus:outline-none sm:p-8">
            <div className="flex items-start justify-between gap-4 border-b border-[var(--card-border)] pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="ledger-stamp border border-[#cbe4d1] bg-[#edf5ee] text-[var(--success)]">
                    YOUR READING LIST
                  </span>
                  <span className="font-mono text-xs text-[var(--muted)]">

                  </span>
                </div>
                <Dialog.Title className="mt-2.5 font-serif text-xl font-bold text-[var(--foreground)]">
                  Saved Articles ({savedArticles.length})
                </Dialog.Title>
                <Dialog.Description className="mt-1 text-xs text-[var(--muted)]">
                  Reports saved in this browser. Open an original article to read it at the publisher.
                </Dialog.Description>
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

            <div className="mt-6 space-y-3">
              {savedArticles.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--card-border)] p-8 text-center font-mono">
                  <Bookmark className="mx-auto size-7 text-[var(--muted)] opacity-40 mb-2" />
                  <p className="text-sm font-semibold text-[var(--foreground)]">No articles bookmarked yet</p>
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    Click the bookmark icon on any article card to save it for offline reading.
                  </p>
                </div>
              ) : (
                savedArticles.map((article) => (
                  <div
                    key={article.id}
                    className="ledger-sheet flex flex-col justify-between gap-3 rounded-xl border border-[var(--card-border)] bg-[var(--background)]/40 p-4 transition-all hover:border-[var(--accent)] hover:bg-white"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--accent-deep)]">{article.outletName}</span>
                        <span suppressHydrationWarning className="font-mono text-[11px] text-[var(--muted)] tabular-nums">{relativeTime(article.publishedAt)}</span>
                      </div>
                      <p className="mt-1.5 font-serif text-sm font-bold text-[var(--foreground)] leading-snug">
                        {article.title}
                      </p>
                      {article.snippet && (
                        <p className="mt-1.5 text-xs text-[var(--muted)] line-clamp-2">
                          {article.snippet}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--card-border)]/70 pt-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {article.analysis ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setSelectedArticle(article)}
                            className="min-h-10 h-auto gap-1 rounded-md px-2 text-xs text-[var(--accent-deep)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-deep)]"
                          >
                            <FileSearch className="size-3 text-[var(--accent)]" />
                            <span className="font-mono text-[11px]">View Bias Analysis</span>
                            <ArrowUpRight className="size-3" />
                          </Button>
                        ) : (
                          <Badge variant="outline" className="font-mono text-[10px]">
                            Pending Analysis
                          </Badge>
                        )}
                        <a
                          href={article.url}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="inline-flex min-h-10 items-center gap-1 rounded-md border border-[var(--card-border)] px-2 font-mono text-[11px] text-[var(--accent-deep)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]"
                        >
                          <span>Read original</span>
                          <ArrowUpRight className="size-3" aria-hidden />
                        </a>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleSaveArticle(article.id)}
                        className="inline-flex size-10 shrink-0 items-center justify-center rounded-md text-xs text-[var(--danger)] transition-colors hover:bg-[#fbefed]"
                        title="Remove bookmark"
                        aria-label="Remove bookmark"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="mt-6 flex justify-end border-t border-[var(--card-border)] pt-4">
              <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
                Close
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Analysis Sheet */}
      {selectedArticle && (
        <AnalysisSheet
          articleTitle={selectedArticle.title}
          baseline={{
            outletName: selectedArticle.outletName,
            baselineScore: selectedArticle.baselineScore,
          }}
          analysis={selectedArticle.analysis}
          open={Boolean(selectedArticle)}
          onOpenChange={(open) => !open && setSelectedArticle(null)}
        />
      )}
    </>
  );
}
