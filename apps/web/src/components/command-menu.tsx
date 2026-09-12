"use client";

import * as React from "react";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import {
  Search,
  Compass,
  Scale,
  FileSearch,
  ArrowRight,
  Bookmark,
  Settings,
  X,
} from "lucide-react";
import { MOCK_ARTICLES, OUTLETS_DIRECTORY, type MockArticle } from "@/lib/mock-data";
import { TopicIcon } from "./topic-icon";
import { useTopicCatalog } from "@/lib/topic-catalog";

type SearchArticle = Pick<MockArticle, "id" | "topicSlug" | "title" | "outletName" | "snippet"> & { excerpt?: string | null };
type SearchOutlet = { id: string; name: string; domain: string; category: string; baselineLean: number | null; reliabilityScore: number | null; description: string };

export function CommandMenu({
  open,
  onOpenChange,
  onOpenSettings,
  onOpenSaved,
  onOpenExplore,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenSettings?: () => void;
  onOpenSaved?: () => void;
  onOpenExplore?: () => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const allTopics = useTopicCatalog();
  const [catalogArticles, setCatalogArticles] = useState<SearchArticle[]>([]);
  const [catalogOutlets, setCatalogOutlets] = useState<SearchOutlet[]>([]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetch("/api/catalog")
      .then((response) => response.ok ? response.json() as Promise<{ articles?: SearchArticle[]; outlets?: SearchOutlet[] }> : null)
      .then((payload: { articles?: SearchArticle[]; outlets?: SearchOutlet[] } | null) => {
        if (cancelled || !payload) return;
        setCatalogArticles((payload.articles ?? []).map((article) => ({
          ...article,
          snippet: article.snippet ?? article.excerpt ?? "",
        })));
        setCatalogOutlets((payload.outlets ?? []).map((outlet) => ({
          id: outlet.id,
          name: outlet.name,
          domain: outlet.domain,
          baselineLean: outlet.baselineLean ?? null,
          category: outlet.category ?? "Live outlet",
          reliabilityScore: outlet.reliabilityScore ?? null,
          description: outlet.description ?? "Live outlet record; editorial metadata has not been calibrated yet.",
        })));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open]);

  const q = query.toLowerCase().trim();

  const matchingTopics = allTopics.filter(
    (t) =>
      t.displayName.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q),
  );

  const allArticles = [...catalogArticles, ...MOCK_ARTICLES].filter(
    (article, index, list) => list.findIndex((candidate) => candidate.id === article.id) === index,
  );
  const matchingArticles = allArticles.filter(
    (a) =>
      a.title.toLowerCase().includes(q) ||
      a.outletName.toLowerCase().includes(q) ||
      a.snippet?.toLowerCase().includes(q),
  ).slice(0, 4);

  const allOutlets = [...OUTLETS_DIRECTORY, ...catalogOutlets].filter(
    (outlet, index, list) => list.findIndex((candidate) => candidate.id === outlet.id || candidate.domain === outlet.domain) === index,
  );
  const matchingOutlets = allOutlets.filter(
    (o) =>
      o.name.toLowerCase().includes(q) ||
      o.category.toLowerCase().includes(q) ||
      o.description.toLowerCase().includes(q),
  ).slice(0, 3);

  const navigateTo = (path: string) => {
    onOpenChange(false);
    setQuery("");
    router.push(path);
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md data-[state=open]:animate-in data-[state=closed]:animate-out" />
        <Dialog.Content className="ledger-sheet fixed left-1/2 top-[5dvh] z-50 flex max-h-[90dvh] w-[min(92vw,640px)] -translate-x-1/2 flex-col overflow-hidden rounded-xl border border-[var(--card-border)] bg-[var(--card)] shadow-2xl focus:outline-none">
          <Dialog.Title className="sr-only">Search Signal Ledger</Dialog.Title>
          <Dialog.Description className="sr-only">Find topics, outlets and reports, or open your saved articles and preferences.</Dialog.Description>
          {/* Folio Strip */}
          <div className="flex items-center justify-between border-b border-[var(--card-border)] bg-[var(--background)]/80 px-4 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
            <span>Search the ledger</span>
          </div>

          {/* Search Header */}
          <div className="flex items-center gap-3 border-b border-[var(--card-border)] px-4 py-3.5">
            <Search className="size-5 text-[var(--accent)]" />
            <input
              type="text"
              aria-label="Search topics, outlets and reports"
              placeholder="Search topics, major developments, outlets, articles..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus
              className="min-w-0 flex-1 bg-transparent font-sans text-base text-[var(--foreground)] placeholder-[var(--muted)] focus:outline-none"
            />
            <Dialog.Close aria-label="Close search" className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg text-[var(--muted)] hover:bg-[var(--accent-soft)]"><X className="size-4" /></Dialog.Close>
          </div>

          {/* Results List */}
          <div className="min-h-0 overflow-y-auto p-3.5 space-y-4">
            {/* Quick Actions if query is empty */}
            {!q && (
              <div className="space-y-1.5">
                <p className="px-2 font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                  Quick Navigation
                </p>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <button
                    onClick={() => {
                      onOpenChange(false);
                      onOpenExplore?.();
                    }}
                    className="flex items-center gap-2.5 rounded-lg border border-[var(--card-border)] bg-[var(--background)]/40 p-3 text-left text-[var(--foreground)] transition-all hover:border-[var(--accent)] hover:bg-white"
                  >
                    <Compass className="size-4 text-[var(--accent)]" />
                    <span className="font-medium">Explore All Topics</span>
                  </button>
                  <button
                    onClick={() => navigateTo("/outlets")}
                    className="flex items-center gap-2.5 rounded-lg border border-[var(--card-border)] bg-[var(--background)]/40 p-3 text-left text-[var(--foreground)] transition-all hover:border-[var(--accent)] hover:bg-white"
                  >
                    <Scale className="size-4 text-[var(--accent)]" />
                    <span className="font-medium">Media Bias Spectrum</span>
                  </button>
                  <button
                    onClick={() => {
                      onOpenChange(false);
                      onOpenSaved?.();
                    }}
                    className="flex items-center gap-2.5 rounded-lg border border-[var(--card-border)] bg-[var(--background)]/40 p-3 text-left text-[var(--foreground)] transition-all hover:border-[var(--accent)] hover:bg-white"
                  >
                    <Bookmark className="size-4 text-[var(--success)]" />
                    <span className="font-medium">Saved Articles</span>
                  </button>
                  <button
                    onClick={() => {
                      onOpenChange(false);
                      onOpenSettings?.();
                    }}
                    className="flex items-center gap-2.5 rounded-lg border border-[var(--card-border)] bg-[var(--background)]/40 p-3 text-left text-[var(--foreground)] transition-all hover:border-[var(--accent)] hover:bg-white"
                  >
                    <Settings className="size-4 text-[var(--warning)]" />
                    <span className="font-medium">Preferences &amp; Settings</span>
                  </button>
                </div>
              </div>
            )}

            {/* Topics Section */}
            {matchingTopics.length > 0 && (
              <div className="space-y-1">
                <p className="px-2 font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                  Topics ({matchingTopics.length})
                </p>
                {matchingTopics.map((topic) => (
                  <button
                    key={topic.slug}
                    onClick={() => navigateTo(`/topic/${topic.slug}`)}
                    className="group flex w-full items-center justify-between gap-3 rounded-lg border border-transparent p-2.5 text-left transition-all hover:border-[var(--card-border)] hover:bg-[var(--accent-soft)]/35"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-[var(--card-border)] bg-[var(--background)] text-[var(--accent-deep)]">
                        <TopicIcon slug={topic.slug} icon={topic.icon} className="size-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-serif text-sm font-bold text-[var(--foreground)] transition-colors group-hover:text-[var(--accent)] truncate">
                          {topic.displayName}
                        </p>
                        <p className="font-mono text-xs text-[var(--muted)] truncate">
                          {topic.category} · {topic.deltas.length} deltas tracked
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="size-4 text-[var(--muted)] opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
                  </button>
                ))}
              </div>
            )}

            {/* Outlets Section */}
            {matchingOutlets.length > 0 && (
              <div className="space-y-1">
                <p className="px-2 font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                  Media Outlets & Reliability
                </p>
                {matchingOutlets.map((outlet) => (
                  <button
                    key={outlet.id}
                    onClick={() => navigateTo(`/outlets#${outlet.id}`)}
                    className="group flex w-full items-center justify-between gap-3 rounded-xl p-2 text-left hover:bg-[var(--accent-soft)]"
                  >
                    <div>
                      <p className="text-xs font-semibold text-[var(--foreground)] group-hover:text-[var(--accent)]">
                        {outlet.name}
                      </p>
                      <p className="text-[11px] text-[var(--muted)]">
                        {outlet.category} · Score: {outlet.baselineLean === null ? "Not calibrated" : outlet.baselineLean > 0 ? `+${outlet.baselineLean}` : outlet.baselineLean} ({outlet.reliabilityScore === null ? "unrated" : `${outlet.reliabilityScore}%`} reliability)
                      </p>
                    </div>
                    <Scale className="size-3.5 text-[var(--muted)]" />
                  </button>
                ))}
              </div>
            )}

            {/* Articles Section */}
            {matchingArticles.length > 0 && (
              <div className="space-y-1">
                <p className="px-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                  Recent Articles
                </p>
                {matchingArticles.map((article) => (
                  <button
                    key={article.id}
                    onClick={() => navigateTo(`/topic/${article.topicSlug}`)}
                    className="group flex w-full items-center justify-between gap-3 rounded-xl p-2 text-left hover:bg-[var(--accent-soft)]"
                  >
                    <div className="min-w-0 flex-1">
                      <span className="text-[10px] font-semibold text-[var(--accent)]">{article.outletName}</span>
                      <p className="truncate text-xs font-medium text-[var(--foreground)]">
                        {article.title}
                      </p>
                    </div>
                    <FileSearch className="size-3.5 shrink-0 text-[var(--success)]" />
                  </button>
                ))}
              </div>
            )}

            {q && matchingTopics.length === 0 && matchingArticles.length === 0 && matchingOutlets.length === 0 && (
              <div className="py-8 text-center text-xs text-[var(--muted)]">
                No matching topics or articles found for &ldquo;{query}&rdquo;
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="hidden shrink-0 items-center justify-between border-t border-[var(--card-border)] bg-[var(--background)] px-4 py-2 text-xs text-[var(--muted)] sm:flex">
            <span>Press <kbd className="rounded border border-[var(--card-border)] px-1 py-0.2 font-mono text-[10px]">ESC</kbd> to close</span>
            <span>Tab to navigate · Enter to select</span>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
