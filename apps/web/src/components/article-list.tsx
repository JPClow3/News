"use client";

import * as React from "react";
import { useEffect, useState } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import {
  ArrowUpRight,
  Bookmark,
  BookmarkCheck,
  Filter,
  Grid3X3,
  List,
  Search,
  FileSearch,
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
import { getPublicationVisual } from "@/lib/visual-assets";

function SpectrumBadge({
  score,
  style,
}: {
  score: number | null;
  style: "gradient" | "segmented" | "numeric";
}) {
  if (score === null) {
    return <span data-spectrum-style={style}>Not rated</span>;
  }
  const label = framingLabel(score);
  if (style === "numeric") {
    return <span data-spectrum-style={style}>{score > 0 ? `+${score}` : score}</span>;
  }
  if (style === "segmented") {
    const active = score < -12 ? 0 : score > 12 ? 2 : 1;
    return (
      <span data-spectrum-style={style} className="inline-flex items-center gap-1" title={label}>
        {["bg-[var(--left-color)]", "bg-[var(--center-color)]", "bg-[var(--right-color)]"].map((color, index) => (
          <span key={color} className={cn("h-1.5 w-3 rounded-full opacity-25", color, index === active && "opacity-100")} />
        ))}
        <span className="sr-only">{label}</span>
      </span>
    );
  }
  return <span data-spectrum-style={style}>{label}</span>;
}

export function ArticleList({
  articles,
  selectedEventFilter,
  onClearEventFilter,
  compactView = false,
  spectrumStyle = "gradient",
}: {
  articles: MockArticle[];
  selectedEventFilter?: string | null;
  onClearEventFilter?: () => void;
  compactView?: boolean;
  spectrumStyle?: "gradient" | "segmented" | "numeric";
}) {
  const [selected, setSelected] = useState<MockArticle | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [leanFilter, setLeanFilter] = useState<"all" | "left" | "center" | "right">("all");
  const [analysisOnly, setAnalysisOnly] = useState(false);
  const [viewMode, setViewMode] = useState<"grid" | "list" | "reader">("list");

  const { isLoaded, savedArticleIds, toggleSaveArticle, rememberArticles, preferences } = useUserStore();

  useEffect(() => {
    if (isLoaded && preferences.offlineEnabled) rememberArticles(articles);
    // Article props are the cache boundary; the store method is intentionally
    // omitted because it is recreated by the provider on each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [articles, isLoaded, preferences.offlineEnabled]);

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
    if (leanFilter !== "all" && (article.baselineKnown === false || article.baselineScore === null)) return false;
    if (article.baselineScore === null) return true;
    if (leanFilter === "left" && article.baselineScore >= -12) return false;
    if (leanFilter === "right" && article.baselineScore <= 12) return false;
    if (leanFilter === "center" && (article.baselineScore < -12 || article.baselineScore > 12)) return false;

    // Analysis only filter
    if (analysisOnly && !article.analysis) return false;

    return true;
  });

  return (
    <div id="article-reports" className="scroll-mt-24 space-y-4">
      {/* Controls Bar: Search, Filters & View Mode */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[var(--card-border)] bg-[var(--card)] p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        {/* Search Input */}
        <div className="relative min-w-0 flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--muted)]" />
          <input
            type="text"
            aria-label="Search reports"
            placeholder="Search reports…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-10 w-full rounded-md border border-[var(--border-strong)] bg-[var(--background)] pl-9 pr-8 text-xs text-[var(--foreground)] placeholder-[var(--muted)] transition-colors focus:border-[var(--accent)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Clear article search"
              onClick={() => setSearchQuery("")}
              className="absolute right-1 top-1/2 inline-flex size-9 -translate-y-1/2 items-center justify-center rounded-md text-[var(--muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--foreground)]"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        {/* Filter Pills & View Toggle */}
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 sm:justify-end">
          {/* Political Lean Chips */}
          <div className="flex items-center gap-1 rounded-lg border border-[var(--card-border)] bg-[var(--background)] p-1 text-xs">
            <button
              type="button"
              aria-pressed={leanFilter === "all"}
              onClick={() => setLeanFilter("all")}
              className={cn(
                "min-h-8 rounded-md px-2 font-medium transition-colors",
                leanFilter === "all" ? "bg-[var(--card)] text-[var(--foreground)] shadow-sm" : "text-[var(--muted)] hover:text-[var(--foreground)]",
              )}
            >
              All
            </button>
            <button
              type="button"
              aria-pressed={leanFilter === "left"}
              onClick={() => setLeanFilter("left")}
              className={cn(
                "min-h-8 rounded-md px-2 font-medium transition-colors",
                leanFilter === "left" ? "bg-[var(--surface-left)] text-[var(--left-color)]" : "text-[var(--muted)] hover:text-[var(--foreground)]",
              )}
            >
              Left
            </button>
            <button
              type="button"
              aria-pressed={leanFilter === "center"}
              onClick={() => setLeanFilter("center")}
              className={cn(
                "min-h-8 rounded-md px-2 font-medium transition-colors",
                leanFilter === "center" ? "bg-[var(--surface-center)] text-[var(--center-color)]" : "text-[var(--muted)] hover:text-[var(--foreground)]",
              )}
            >
              Center
            </button>
            <button
              type="button"
              aria-pressed={leanFilter === "right"}
              onClick={() => setLeanFilter("right")}
              className={cn(
                "min-h-8 rounded-md px-2 font-medium transition-colors",
                leanFilter === "right" ? "bg-[var(--surface-right)] text-[var(--right-color)]" : "text-[var(--muted)] hover:text-[var(--foreground)]",
              )}
            >
              Right
            </button>
          </div>

          {/* Analysis Only Toggle */}
          <button
            type="button"
            aria-pressed={analysisOnly}
            onClick={() => setAnalysisOnly(!analysisOnly)}
            className={cn(
              "flex min-h-10 items-center gap-1 rounded-md border px-2.5 text-xs font-medium transition-colors",
              analysisOnly
                ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                : "border-[var(--card-border)] text-[var(--muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-deep)]",
            )}
          >
            <FileSearch className="size-3" />
            <span>With analysis</span>
          </button>

          {/* View Mode Toggle */}
          <div className="flex items-center gap-0.5 rounded-lg border border-[var(--card-border)] bg-[var(--background)] p-1">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              aria-label="Grid view"
              aria-pressed={viewMode === "grid"}
              className={cn(
                // Use a one-pixel cushion so browser subpixel rounding cannot
                // put this touch target just below the 36px minimum.
                "inline-flex h-[37px] w-[37px] shrink-0 items-center justify-center rounded-md transition-colors",
                viewMode === "grid" ? "bg-[var(--card)] text-[var(--foreground)] shadow-sm" : "text-[var(--muted)] hover:text-[var(--foreground)]",
              )}
            >
              <Grid3X3 className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              aria-label="List view"
              aria-pressed={viewMode === "list"}
              className={cn(
                "inline-flex h-[37px] w-[37px] shrink-0 items-center justify-center rounded-md transition-colors",
                viewMode === "list" ? "bg-[var(--card)] text-[var(--foreground)] shadow-sm" : "text-[var(--muted)] hover:text-[var(--foreground)]",
              )}
            >
              <List className="size-3.5" />
            </button>
          </div>
        </div>
      </div>

      <div
        className="flex min-h-5 flex-wrap items-center justify-between gap-x-3 gap-y-1 px-1 text-[11px] text-[var(--muted)]"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        <span>
          {filteredArticles.length === articles.length
            ? `${articles.length} reports`
            : `Showing ${filteredArticles.length} of ${articles.length} reports`}
        </span>
        {searchQuery.trim() && (
          <span className="max-w-full truncate">
            Search: <span className="font-medium text-[var(--foreground)]">“{searchQuery.trim()}”</span>
          </span>
        )}
      </div>

      {/* Active Filter Banner */}
      {selectedEventFilter && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#c7e3e8] bg-[var(--accent-soft)] px-3.5 py-2 text-xs">
          <span className="min-w-0 text-[var(--muted)]">
            Showing articles clustered for active event
          </span>
          <button
            type="button"
            onClick={onClearEventFilter}
            className="shrink-0 font-medium text-[var(--accent-deep)] hover:underline"
          >
            Show all articles ({articles.length})
          </button>
        </div>
      )}

      {/* Articles Stream */}
      {filteredArticles.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--card-border)] bg-[var(--card)] p-12 text-center">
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
            const displayScore = article.baselineScore ?? 0;

            return (
              <motion.div
                key={article.id}
                className="min-w-0"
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
                    <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
                      <div className="flex min-w-0 flex-1 basis-full items-center gap-2 sm:basis-auto">
                        <div className="relative h-9 w-16 shrink-0 overflow-hidden rounded-md border border-[var(--card-border)] bg-[var(--background)]">
                          <Image
                            src={getPublicationVisual(article.outletDomain).src}
                            alt={getPublicationVisual(article.outletDomain).alt}
                            fill
                            sizes="64px"
                            className="object-cover"
                          />
                        </div>
                        <span className="min-w-0 flex-1 truncate text-xs font-semibold text-[var(--accent-deep)]">
                          {article.outletName}
                        </span>
                        <span
                          className={cn(
                            "rounded px-1.5 py-0.2 text-[10px] font-medium",
                            displayScore < -12
                              ? "bg-[var(--surface-left)] text-[var(--left-color)]"
                              : displayScore > 12
                                ? "bg-[var(--surface-right)] text-[var(--right-color)]"
                                : "bg-[var(--surface-center)] text-[var(--center-color)]",
                          )}
                        >
                          <SpectrumBadge score={article.baselineScore} style={spectrumStyle} />
                        </span>
                      </div>

                      <div className="ml-auto flex shrink-0 items-center gap-1.5">
                        <span suppressHydrationWarning className="text-[11px] tabular-nums text-[var(--muted)]">
                          {relativeTime(article.publishedAt)}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleSaveArticle(article.id);
                          }}
                          aria-label={isSaved ? "Remove from saved articles" : "Save article for offline reading"}
                          className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg text-[var(--muted)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--foreground)]"
                        >
                          {isSaved ? (
                            <BookmarkCheck className="size-3.5 text-[var(--success)]" />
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
                    {article.snippet && !compactView && (
                      <p className="mt-2 text-xs leading-relaxed text-[var(--muted)] line-clamp-2">
                        {article.snippet}
                      </p>
                    )}
                  </div>

                  {/* Footer: Metadata & Analysis Button */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--card-border)] pt-3">
                    <div className="flex min-w-0 flex-1 items-center gap-2 text-[11px] text-[var(--muted)]">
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
                        className="h-7 gap-1 px-2 text-xs text-[var(--accent-deep)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-deep)]"
                      >
                        <FileSearch className="size-3" />
                        <span>Read analysis</span>
                        <ArrowUpRight className="size-3" />
                      </Button>
                    ) : (
                      <Badge variant="outline" className="text-[10px]">
                        Analysis pending
                      </Badge>
                    )}
                    <a
                      href={article.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      onClick={(event) => event.stopPropagation()}
                      className="inline-flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-medium text-[var(--accent-deep)] hover:bg-[var(--accent-soft)]"
                    >
                      <span>Read original</span>
                      <ArrowUpRight className="size-3" aria-hidden />
                    </a>
                  </div>
                </SpotlightCard>
              </motion.div>
            );
          })}
        </div>
      ) : (
        /* Compact List View */
        <div className="divide-y divide-[var(--card-border)] rounded-2xl border border-[var(--card-border)] bg-[var(--card)]">
          {filteredArticles.map((article) => {
            const isSaved = savedArticleIds.includes(article.id);
            const displayScore = article.baselineScore ?? 0;
            const publicationVisual = getPublicationVisual(article.outletDomain);

            return (
              <div
                key={article.id}
                className="group flex flex-col gap-2 p-4 transition-colors hover:bg-[var(--accent-soft)]/45 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="grid min-w-0 flex-1 grid-cols-[5rem_minmax(0,1fr)] items-start gap-3 sm:flex">
                  <div className="relative mt-0.5 h-10 w-20 shrink-0 overflow-hidden rounded-md border border-[var(--card-border)] bg-[var(--background)] sm:h-14 sm:w-28">
                    <Image
                      src={publicationVisual.src}
                      alt={publicationVisual.alt}
                      fill
                      sizes="112px"
                      className="object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-[var(--accent)]">{article.outletName}</span>
                      <span className="text-[var(--muted)]">·</span>
                      <span suppressHydrationWarning className="text-[var(--muted)] tabular-nums">{relativeTime(article.publishedAt)}</span>
                      <span
                        className={cn(
                          "rounded px-1.5 py-0.2 text-[10px] font-medium",
                          displayScore < -12
                            ? "bg-[var(--surface-left)] text-[var(--left-color)]"
                            : displayScore > 12
                              ? "bg-[var(--surface-right)] text-[var(--right-color)]"
                              : "bg-[var(--surface-center)] text-[var(--center-color)]",
                        )}
                      >
                        <SpectrumBadge score={article.baselineScore} style={spectrumStyle} />
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => article.analysis && setSelected(article)}
                      className="mt-1 block text-left text-sm font-medium text-[var(--foreground)] transition-colors hover:text-[var(--accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--card)]"
                    >
                      {article.title}
                    </button>
                  </div>
                </div>

                <div className="flex w-full shrink-0 items-center justify-end gap-3 sm:w-auto">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleSaveArticle(article.id);
                    }}
                    aria-label={isSaved ? "Remove from saved articles" : "Save article for offline reading"}
                    className="inline-flex size-10 items-center justify-center rounded-lg text-[var(--muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--foreground)]"
                  >
                    {isSaved ? <BookmarkCheck className="size-4 text-[var(--success)]" /> : <Bookmark className="size-4" />}
                  </button>
                  {article.analysis ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelected(article)}
                      className="h-8 gap-1 px-2 text-xs text-[var(--accent-deep)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-deep)]"
                    >
                      <FileSearch className="size-3" />
                      <span>Read analysis</span>
                    </Button>
                  ) : (
                    <Badge variant="outline" className="text-xs">
                      Pending
                    </Badge>
                  )}
                  <a
                    href={article.url}
                    target="_blank"
                    rel="noreferrer noopener"
                    onClick={(event) => event.stopPropagation()}
                    className="inline-flex size-10 items-center justify-center rounded-lg text-[var(--accent-deep)] hover:bg-[var(--accent-soft)]"
                    aria-label={`Read original article: ${article.title}`}
                    title="Read original article"
                  >
                    <ArrowUpRight className="size-4" aria-hidden />
                  </a>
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
