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
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[85vh] w-[min(92vw,620px)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-3xl border border-[var(--card-border)] bg-[var(--card)] p-6 sm:p-8 shadow-2xl focus:outline-none">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="flex size-7 items-center justify-center rounded-lg bg-[#edf5ee] text-[var(--success)]">
                    <Bookmark className="size-4 fill-[#b8d7c0]" />
                  </span>
                  <Dialog.Title className="text-xl font-bold text-[var(--foreground)]">
                    Saved Articles ({savedArticles.length})
                  </Dialog.Title>
                </div>
                <Dialog.Description className="mt-1 text-xs text-[var(--muted)]">
                  Articles bookmarked for offline reading and deep bias analysis.
                </Dialog.Description>
              </div>
              <Dialog.Close asChild>
                <button className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--foreground)]">
                  <X className="size-4" />
                </button>
              </Dialog.Close>
            </div>

            <div className="mt-6 space-y-3">
              {savedArticles.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[var(--card-border)] p-8 text-center">
                  <Bookmark className="mx-auto size-7 text-[var(--muted)] opacity-50 mb-2" />
                  <p className="text-sm font-medium text-[var(--foreground)]">No articles bookmarked yet</p>
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    Click the bookmark icon on any article card to save it for offline reading.
                  </p>
                </div>
              ) : (
                savedArticles.map((article) => (
                  <div
                    key={article.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--card-border)] bg-[var(--card)] p-4 transition-colors hover:bg-[var(--accent-soft)]/45"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[var(--accent)]">{article.outletName}</span>
                        <span suppressHydrationWarning className="text-[var(--muted)] tabular-nums">{relativeTime(article.publishedAt)}</span>
                      </div>
                      <p className="mt-1.5 font-medium text-sm text-[var(--foreground)] leading-snug">
                        {article.title}
                      </p>
                      {article.snippet && (
                        <p className="mt-1.5 text-xs text-[var(--muted)] line-clamp-2">
                          {article.snippet}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between border-t border-[var(--card-border)] pt-2.5">
                      <div className="flex items-center gap-2">
                        {article.analysis ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setSelectedArticle(article)}
                        className="h-7 gap-1 px-2 text-xs text-[var(--accent-deep)] hover:text-[var(--foreground)]"
                          >
                            <FileSearch className="size-3" />
                            <span>View Bias Analysis</span>
                            <ArrowUpRight className="size-3" />
                          </Button>
                        ) : (
                          <Badge variant="outline" className="text-[10px]">
                            Pending Analysis
                          </Badge>
                        )}
                        <a
                          href={article.url}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="inline-flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-medium text-[var(--accent-deep)] hover:bg-[var(--accent-soft)]"
                        >
                          Read original
                          <ArrowUpRight className="size-3" aria-hidden />
                        </a>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleSaveArticle(article.id)}
                        className="rounded p-1 text-xs text-[var(--danger)] transition-colors hover:bg-[#fbefed]"
                        title="Remove bookmark"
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
