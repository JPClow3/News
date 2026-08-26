"use client";

import * as React from "react";
import { useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowUpRight,
  Bookmark,
  BookmarkCheck,
  Filter,
  Grid3X3,
  List,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import type { MockArticle } from "@/lib/mock-data";
import { AnalysisSheet } from "./analysis-sheet";
import { SpotlightCard } from "./spotlight-card";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { useUserStore } from "@/lib/user-store";
import { cn, relativeTime } from "@/lib/utils";
import { framingLabel } from "@news/core";

export function ArticleList({
  articles,
  selectedEventFilter,
  onClearEventFilter,
}: {
  articles: MockArticle[];
  selectedEventFilter?: string | null;
  onClearEventFilter?: () => void;
}) {
  const [selected, setSelected] = useState<MockArticle | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [leanFilter, setLeanFilter] = useState<"all" | "left" | "center" | "right">("all");
  const [analysisOnly, setAnalysisOnly] = useState(false);
  const [viewMode, setViewMode] = useState<"grid" | "list" | "reader">("grid");

  const { savedArticleIds, toggleSaveArticle } = useUserStore();

  const filteredArticles = articles.filter((article) => {
    // Event filter
    if (selectedEventFilter && article.eventId !== selectedEventFilter) {
      return false;
    }

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = article.title.toLowerCase().includes(q);
      const matchOutlet = article.outletName.toLowerCase().includes(q);
      const matchSnippet = article.snippet?.toLowerCase().includes(q);
      if (!matchTitle && !matchOutlet && !matchSnippet) return false;
    }

    // Political lean filter
    if (leanFilter === "left" && article.baselineScore >= -12) return false;
    if (leanFilter === "right" && article.baselineScore <= 12) return false;
    if (leanFilter === "center" && (article.baselineScore < -12 || article.baselineScore > 12)) return false;

    // Analysis only filter
    if (analysisOnly && !article.analysis) return false;

    return true;
  });

  return (
    <div className="space-y-4">
      {/* Controls Bar: Search, Filters & View Mode */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[var(--card-border)] bg-white/[0.02] p-4 sm:flex-row sm:items-center sm:justify-between">
        {/* Search Input */}
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--muted)]" />
          <input
            type="text"
            placeholder="Search articles by headline or outlet..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-9 w-full rounded-xl border border-[var(--card-border)] bg-black/30 pl-9 pr-8 text-xs text-[var(--foreground)] placeholder-[var(--muted)] transition-colors focus:border-[var(--accent)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--muted)] hover:text-white"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        {/* Filter Pills & View Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
          {/* Political Lean Chips */}
          <div className="flex items-center gap-1 rounded-lg bg-black/30 p-1 border border-[var(--card-border)] text-xs">
            <button
              type="button"
              onClick={() => setLeanFilter("all")}
              className={cn(
                "rounded-md px-2 py-0.5 font-medium transition-colors",
                leanFilter === "all" ? "bg-white/20 text-white" : "text-[var(--muted)] hover:text-white",
              )}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setLeanFilter("left")}
              className={cn(
                "rounded-md px-2 py-0.5 font-medium transition-colors",
                leanFilter === "left" ? "bg-[var(--left-color)]/25 text-[#93b7ff]" : "text-[var(--muted)] hover:text-white",
              )}
            >
              Left
            </button>
            <button
              type="button"
              onClick={() => setLeanFilter("center")}
              className={cn(
                "rounded-md px-2 py-0.5 font-medium transition-colors",
                leanFilter === "center" ? "bg-slate-500/25 text-slate-200" : "text-[var(--muted)] hover:text-white",
              )}
            >
              Center
            </button>
            <button
              type="button"
              onClick={() => setLeanFilter("right")}
              className={cn(
                "rounded-md px-2 py-0.5 font-medium transition-colors",
                leanFilter === "right" ? "bg-[var(--right-color)]/25 text-[#ff9991]" : "text-[var(--muted)] hover:text-white",
              )}
            >
              Right
            </button>
          </div>

          {/* Analysis Only Toggle */}
          <button
            type="button"
            onClick={() => setAnalysisOnly(!analysisOnly)}
            className={cn(
              "flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors",
              analysisOnly
                ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                : "border-[var(--card-border)] text-[var(--muted)] hover:text-white",
            )}
          >
            <Sparkles className="size-3" />
            <span>Analyzed only</span>
          </button>

          {/* View Mode Toggle */}
          <div className="flex items-center gap-0.5 rounded-lg border border-[var(--card-border)] bg-black/30 p-1">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              aria-label="Grid view"
              className={cn(
                "rounded-md p-1 transition-colors",
                viewMode === "grid" ? "bg-white/20 text-white" : "text-[var(--muted)] hover:text-white",
              )}
            >
              <Grid3X3 className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              aria-label="List view"
              className={cn(
                "rounded-md p-1 transition-colors",
                viewMode === "list" ? "bg-white/20 text-white" : "text-[var(--muted)] hover:text-white",
              )}
            >
              <List className="size-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Active Filter Banner */}
      {selectedEventFilter && (
        <div className="flex items-center justify-between rounded-xl bg-white/[0.03] px-3.5 py-2 text-xs border border-white/5">
          <span className="text-[var(--muted)]">
            Showing articles clustered for active event
          </span>
          <button
            type="button"
            onClick={onClearEventFilter}
            className="font-medium text-[var(--accent)] hover:underline"
          >
            Show all articles ({articles.length})
          </button>
        </div>
      )}

      {/* Articles Stream */}
      {filteredArticles.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--card-border)] p-12 text-center">
          <Filter className="mx-auto size-8 text-[var(--muted)] opacity-50 mb-3" />
          <p className="text-sm font-medium text-[var(--foreground)]">No articles match your filters</p>
          <p className="mt-1 text-xs text-[var(--muted)]">Try relaxing your search terms or lean filter.</p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setSearchQuery("");
              setLeanFilter("all");
              setAnalysisOnly(false);
              onClearEventFilter?.();
            }}
            className="mt-4"
          >
            Reset all filters
          </Button>
        </div>
      ) : viewMode === "grid" ? (
        <div className="grid gap-3.5 sm:grid-cols-2">
          {filteredArticles.map((article, i) => {
            const isSaved = savedArticleIds.includes(article.id);

            return (
              <motion.div
                key={article.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  delay: i * 0.05,
                  type: "spring",
                  stiffness: 200,
                  damping: 24,
                }}
              >
                <SpotlightCard className="h-full flex flex-col justify-between p-4">
                  <div>
                    {/* Header: Outlet badge, Published time, Bookmark */}
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-[var(--accent)]">
                          {article.outletName}
                        </span>
                        <span
                          className={cn(
                            "rounded px-1.5 py-0.2 text-[10px] font-medium",
                            article.baselineScore < -12
                              ? "bg-blue-500/15 text-blue-300"
                              : article.baselineScore > 12
                                ? "bg-rose-500/15 text-rose-300"
                                : "bg-slate-500/15 text-slate-300",
                          )}
                        >
                          {framingLabel(article.baselineScore)}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] tabular-nums text-[var(--muted)]">
                          {relativeTime(article.publishedAt)}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleSaveArticle(article.id);
                          }}
                          aria-label={isSaved ? "Remove from saved articles" : "Save article for offline reading"}
                          className="rounded p-1 text-[var(--muted)] hover:bg-white/5 hover:text-white transition-colors"
                        >
                          {isSaved ? (
                            <BookmarkCheck className="size-3.5 text-emerald-400" />
                          ) : (
                            <Bookmark className="size-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Title */}
                    <button
                      type="button"
                      onClick={() => article.analysis && setSelected(article)}
                      className="mt-2.5 w-full text-left font-medium leading-snug text-[var(--foreground)] hover:text-[var(--accent)] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)] rounded"
                    >
                      {article.title}
                    </button>

                    {/* Snippet */}
                    {article.snippet && (
                      <p className="mt-2 text-xs leading-relaxed text-[var(--muted)] line-clamp-2">
                        {article.snippet}
                      </p>
                    )}
                  </div>

                  {/* Footer: Metadata & Analysis Button */}
                  <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/5 pt-3">
                    <div className="flex items-center gap-2 text-[11px] text-[var(--muted)]">
                      {article.author && (
                        <span className="truncate max-w-[110px]">{article.author}</span>
                      )}
                      {article.readTime && <span>· {article.readTime}</span>}
                    </div>

                    {article.analysis ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelected(article)}
                        className="h-7 gap-1 px-2 text-xs text-[var(--accent)] hover:bg-[var(--accent)]/10 hover:text-white"
                      >
                        <Sparkles className="size-3" />
                        <span>Inspect Analysis</span>
                        <ArrowUpRight className="size-3" />
                      </Button>
                    ) : (
                      <Badge variant="outline" className="text-[10px]">
                        Analysis pending
                      </Badge>
                    )}
                  </div>
                </SpotlightCard>
              </motion.div>
            );
          })}
        </div>
      ) : (
        /* Compact List View */
        <div className="divide-y divide-[var(--card-border)] rounded-2xl border border-[var(--card-border)] bg-white/[0.01]">
          {filteredArticles.map((article) => {
            const isSaved = savedArticleIds.includes(article.id);

            return (
              <div
                key={article.id}
                onClick={() => article.analysis && setSelected(article)}
                className="group flex cursor-pointer flex-col gap-2 p-4 transition-colors hover:bg-white/[0.03] sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-[var(--accent)]">{article.outletName}</span>
                    <span className="text-[var(--muted)]">·</span>
                    <span className="text-[var(--muted)] tabular-nums">{relativeTime(article.publishedAt)}</span>
                    <span
                      className={cn(
                        "rounded px-1.5 py-0.2 text-[10px] font-medium",
                        article.baselineScore < -12
                          ? "bg-blue-500/15 text-blue-300"
                          : article.baselineScore > 12
                            ? "bg-rose-500/15 text-rose-300"
                            : "bg-slate-500/15 text-slate-300",
                      )}
                    >
                      {framingLabel(article.baselineScore)}
                    </span>
                  </div>
                  <p className="mt-1 font-medium text-sm text-[var(--foreground)] group-hover:text-[var(--accent)] transition-colors">
                    {article.title}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleSaveArticle(article.id);
                    }}
                    className="p-1 text-[var(--muted)] hover:text-white"
                  >
                    {isSaved ? <BookmarkCheck className="size-4 text-emerald-400" /> : <Bookmark className="size-4" />}
                  </button>
                  {article.analysis ? (
                    <Badge variant="default" className="gap-1 text-xs">
                      <Sparkles className="size-3" />
                      Analysis ready
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-xs">
                      Pending
                    </Badge>
                  )}
                  <ArrowUpRight className="size-4 text-[var(--muted)] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[var(--accent)]" />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 4-Panel Analysis Sheet */}
      {selected && (
        <AnalysisSheet
          articleTitle={selected.title}
          baseline={{
            outletName: selected.outletName,
            baselineScore: selected.baselineScore,
          }}
          analysis={selected.analysis}
          open={Boolean(selected)}
          onOpenChange={(open) => !open && setSelected(null)}
        />
      )}
    </div>
  );
}
