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
import { effectiveLean, framingLabel } from "@news/core";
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
      const q = searchQuery.trim().toLowerCase();
      const matchTitle = article.title.toLowerCase().includes(q);
      const matchOutlet = article.outletName.toLowerCase().includes(q);
      const matchSnippet = article.snippet?.toLowerCase().includes(q);
      if (!matchTitle && !matchOutlet && !matchSnippet) return false;
    }

    // Political lean filter: prioritize article-level framing score when analyzed,
    // otherwise fall back to outlet baseline prior.
    if (leanFilter !== "all") {
      const score = effectiveLean(
        article.analysis?.framingScore,
        article.baselineScore,
        article.analysis?.framingConfidence,
      );
      if (score === null) return false;
      if (leanFilter === "left" && score >= -12) return false;
      if (leanFilter === "right" && score <= 12) return false;
      if (leanFilter === "center" && (score < -12 || score > 12)) return false;
    }

    // Analysis only filter
    if (analysisOnly && !article.analysis) return false;

    return true;
  });

  return (
    <div id="article-reports" className="scroll-mt-24 space-y-4">
      {/* Controls Bar: Search, Filters & View Mode */}
      <div className="ledger-sheet flex flex-col gap-3.5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-4 shadow-[var(--shadow)] xl:flex-row xl:flex-wrap xl:items-center xl:justify-between sm:p-4.5">
        {/* Search Input */}
        <div className="relative min-w-0 flex-1">
          <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[var(--accent)]" />
          <input
            type="text"
            aria-label="Search reports"
            placeholder="Search reports…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--background)] pl-10 pr-9 text-xs text-[var(--foreground)] placeholder-[var(--muted)] transition-all focus:border-[var(--accent)] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Clear article search"
              onClick={() => setSearchQuery("")}
              className="absolute right-1.5 top-1/2 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-[var(--muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--foreground)]"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        {/* Filter Pills & View Toggle */}
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2.5 sm:justify-end">
          {/* Political Lean Chips */}
          <div className="flex items-center gap-1 rounded-lg border border-[var(--card-border)] bg-[var(--background)] p-1 text-xs">
            <button
              type="button"
              aria-pressed={leanFilter === "all"}
              onClick={() => setLeanFilter("all")}
              className={cn(
                "min-h-10 rounded-md px-2.5 font-mono text-[11px] font-semibold transition-all",
                leanFilter === "all" ? "bg-[var(--card)] text-[var(--foreground)] shadow-xs" : "text-[var(--muted)] hover:text-[var(--foreground)]",
              )}
            >
              All
            </button>
            <button
              type="button"
              aria-pressed={leanFilter === "left"}
              onClick={() => setLeanFilter("left")}
              className={cn(
                "min-h-10 rounded-md px-2.5 font-mono text-[11px] font-semibold transition-all",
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
                "min-h-10 rounded-md px-2.5 font-mono text-[11px] font-semibold transition-all",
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
                "min-h-10 rounded-md px-2.5 font-mono text-[11px] font-semibold transition-all",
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
              "flex min-h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-all",
              analysisOnly
                ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-deep)] font-semibold shadow-xs"
                : "border-[var(--card-border)] bg-[var(--card)] text-[var(--muted)] hover:border-[var(--border-strong)] hover:text-[var(--foreground)]",
            )}
          >
            <FileSearch className="size-3.5 text-[var(--accent)]" />
            <span className="font-mono text-[11px]">With analysis</span>
          </button>

          {/* View Mode Toggle */}
          <div className="flex items-center gap-1 rounded-lg border border-[var(--card-border)] bg-[var(--background)] p-1">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              aria-label="Grid view"
              aria-pressed={viewMode === "grid"}
              className={cn(
                "inline-flex h-[37px] w-[37px] shrink-0 items-center justify-center rounded-md transition-colors",
                viewMode === "grid" ? "bg-[var(--card)] text-[var(--foreground)] shadow-xs" : "text-[var(--muted)] hover:text-[var(--foreground)]",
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
                viewMode === "list" ? "bg-[var(--card)] text-[var(--foreground)] shadow-xs" : "text-[var(--muted)] hover:text-[var(--foreground)]",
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
          <p className="text-sm font-medium text-[var(--foreground)]">{articles.length === 0 ? "No reports yet" : "No articles match your filters"}</p>
          <p className="mt-1 text-xs text-[var(--muted)]">{articles.length === 0 ? "Reports will appear here when reporting is available for this topic." : "Try relaxing your search terms or lean filter."}</p>
          {articles.length > 0 && <Button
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
          </Button>}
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
                <SpotlightCard className="h-full flex flex-col justify-between rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-4 sm:p-5">
                  <div>
                    {/* Header: Outlet badge, Published time, Bookmark */}
                    <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1.5">
                      <div className="flex min-w-0 flex-1 basis-full items-center gap-2.5 sm:basis-auto">
                        <div className="relative h-8 w-16 shrink-0 overflow-hidden rounded border border-[var(--card-border)] bg-[var(--background)]">
                          <Image
                            src={getPublicationVisual(article.outletDomain).src}
                            alt={getPublicationVisual(article.outletDomain).alt}
                            fill
                            sizes="64px"
                            className="object-cover"
                          />
                        </div>
                        <span className="min-w-0 flex-1 truncate font-mono text-xs font-bold uppercase tracking-wide text-[var(--accent-deep)]">
                          {article.outletName}
                        </span>
                        <span
                          className={cn(
                            "rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase",
                            displayScore < -12
                              ? "border border-[#cfe0ea] bg-[var(--surface-left)] text-[var(--left-color)]"
                              : displayScore > 12
                                ? "border border-[#efd3ce] bg-[var(--surface-right)] text-[var(--right-color)]"
                                : "border border-[#e0dad2] bg-[var(--surface-center)] text-[var(--center-color)]",
                          )}
                        >
                          <SpectrumBadge score={article.baselineScore} style={spectrumStyle} />
                        </span>
                      </div>

                      <div className="ml-auto flex shrink-0 items-center gap-1.5 font-mono text-[11px] text-[var(--muted)]">
                        <span suppressHydrationWarning className="tabular-nums">
                          {relativeTime(article.publishedAt)}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleSaveArticle(article.id);
                          }}
                          aria-label={isSaved ? "Remove from saved articles" : "Save article for offline reading"}
                          className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-[var(--muted)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--foreground)]"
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
                      className="mt-3 w-full text-left font-serif text-[15px] font-bold leading-snug text-[var(--foreground)] transition-colors hover:text-[var(--accent)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)] rounded"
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
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--card-border)]/70 pt-3">
                    <div className="flex min-w-0 flex-1 items-center gap-2 font-mono text-[11px] text-[var(--muted)]">
                      {article.author && (
                        <span className="truncate max-w-[120px]">{article.author}</span>
                      )}
                      {article.readTime && <span>· {article.readTime}</span>}
                    </div>

                    <div className="flex items-center gap-1.5">
                      {article.analysis ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setSelected(article)}
                          className="h-8 gap-1.5 rounded-lg px-2.5 text-xs text-[var(--accent-deep)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-deep)]"
                        >
                          <FileSearch className="size-3.5 text-[var(--accent)]" />
                          <span className="font-mono text-[11px]">Read analysis</span>
                          <ArrowUpRight className="size-3" />
                        </Button>
                      ) : (
                        <Badge variant="outline" className="font-mono text-[10px]">
                          Analysis pending
                        </Badge>
                      )}
                      <a
                        href={article.url}
                        target="_blank"
                        rel="noreferrer noopener"
                        onClick={(event) => event.stopPropagation()}
                        className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-[var(--accent-deep)] hover:bg-[var(--accent-soft)]"
                      >
                        <span className="font-mono text-[11px]">Read original</span>
                        <ArrowUpRight className="size-3" aria-hidden />
                      </a>
                    </div>
                  </div>
                </SpotlightCard>
              </motion.div>
            );
          })}
        </div>
      ) : (
        /* Compact List View */
        <div className="ledger-sheet divide-y divide-[var(--card-border)] rounded-xl border border-[var(--card-border)] bg-[var(--card)] shadow-[var(--shadow)]">
          {filteredArticles.map((article) => {
            const isSaved = savedArticleIds.includes(article.id);
            const displayScore = article.baselineScore ?? 0;
            const publicationVisual = getPublicationVisual(article.outletDomain);

            return (
              <div
                key={article.id}
                className="group flex flex-col gap-3 p-4 transition-colors hover:bg-[var(--accent-soft)]/35 xl:flex-row xl:flex-wrap xl:items-center xl:justify-between sm:p-4.5"
              >
                <div className="grid min-w-0 flex-1 grid-cols-[5rem_minmax(0,1fr)] items-start gap-3.5 sm:flex sm:items-center">
                  <div className="relative mt-0.5 h-11 w-20 shrink-0 overflow-hidden rounded border border-[var(--card-border)] bg-[var(--background)] sm:h-12 sm:w-24">
                    <Image
                      src={publicationVisual.src}
                      alt={publicationVisual.alt}
                      fill
                      sizes="96px"
                      className="object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--accent-deep)]">{article.outletName}</span>
                      <span className="text-[var(--card-border)]">·</span>
                      <span suppressHydrationWarning className="font-mono text-[11px] text-[var(--muted)] tabular-nums">{relativeTime(article.publishedAt)}</span>
                      <span
                        className={cn(
                          "rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase",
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
                      className="mt-1 block text-left font-serif text-[15px] font-bold text-[var(--foreground)] transition-colors hover:text-[var(--accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                    >
                      {article.title}
                    </button>
                  </div>
                </div>

                <div className="flex w-full shrink-0 items-center justify-end gap-2.5 sm:w-auto">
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
                      className="h-9 gap-1.5 rounded-lg px-2.5 text-xs text-[var(--accent-deep)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-deep)]"
                    >
                      <FileSearch className="size-3.5 text-[var(--accent)]" />
                      <span className="font-mono text-[11px]">Read analysis</span>
                    </Button>
                  ) : (
                    <Badge variant="outline" className="font-mono text-xs">
                      Pending
                    </Badge>
                  )}
                  <a
                    href={article.url}
                    target="_blank"
                    rel="noreferrer noopener"
                    onClick={(event) => event.stopPropagation()}
                    className="inline-flex size-10 items-center justify-center rounded-lg border border-[var(--card-border)] text-[var(--accent-deep)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]"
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
