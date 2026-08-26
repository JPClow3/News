"use client";

import * as React from "react";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import {
  Search,
  Compass,
  Scale,
  Sparkles,
  ArrowRight,
  Bookmark,
  Settings,
} from "lucide-react";
import { getAllTopics, MOCK_ARTICLES, OUTLETS_DIRECTORY } from "@/lib/mock-data";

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
  const allTopics = getAllTopics();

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

  const q = query.toLowerCase().trim();

  const matchingTopics = allTopics.filter(
    (t) =>
      t.displayName.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q),
  );

  const matchingArticles = MOCK_ARTICLES.filter(
    (a) =>
      a.title.toLowerCase().includes(q) ||
      a.outletName.toLowerCase().includes(q) ||
      a.snippet?.toLowerCase().includes(q),
  ).slice(0, 4);

  const matchingOutlets = OUTLETS_DIRECTORY.filter(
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
        <Dialog.Content className="fixed left-1/2 top-[15%] z-50 w-[min(92vw,620px)] -translate-x-1/2 overflow-hidden rounded-2xl border border-[var(--card-border)] bg-[var(--card)] shadow-2xl focus:outline-none">
          {/* Search Header */}
          <div className="flex items-center gap-3 border-b border-[var(--card-border)] px-4 py-3.5">
            <Search className="size-5 text-[var(--muted)]" />
            <input
              type="text"
              placeholder="Search topics, major developments, outlets, articles..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus
              className="flex-1 bg-transparent text-sm text-[var(--foreground)] placeholder-[var(--muted)] focus:outline-none"
            />
            <kbd className="hidden sm:inline-flex items-center gap-0.5 rounded border border-[var(--card-border)] bg-white/5 px-1.5 py-0.5 text-[10px] font-mono text-[var(--muted)]">
              ESC
            </kbd>
          </div>

          {/* Results List */}
          <div className="max-h-[60vh] overflow-y-auto p-3 space-y-4">
            {/* Quick Actions if query is empty */}
            {!q && (
              <div className="space-y-1">
                <p className="px-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                  Quick Navigation
                </p>
                <div className="grid grid-cols-2 gap-1.5 text-xs">
                  <button
                    onClick={() => {
                      onOpenChange(false);
                      onOpenExplore?.();
                    }}
                    className="flex items-center gap-2 rounded-xl p-2.5 text-left text-[var(--foreground)] hover:bg-white/5 transition-colors"
                  >
                    <Compass className="size-4 text-[var(--accent)]" />
                    <span>Explore All Topics</span>
                  </button>
                  <button
                    onClick={() => navigateTo("/outlets")}
                    className="flex items-center gap-2 rounded-xl p-2.5 text-left text-[var(--foreground)] hover:bg-white/5 transition-colors"
                  >
                    <Scale className="size-4 text-purple-400" />
                    <span>Media Bias Spectrum</span>
                  </button>
                  <button
                    onClick={() => {
                      onOpenChange(false);
                      onOpenSaved?.();
                    }}
                    className="flex items-center gap-2 rounded-xl p-2.5 text-left text-[var(--foreground)] hover:bg-white/5 transition-colors"
                  >
                    <Bookmark className="size-4 text-emerald-400" />
                    <span>Saved Articles</span>
                  </button>
                  <button
                    onClick={() => {
                      onOpenChange(false);
                      onOpenSettings?.();
                    }}
                    className="flex items-center gap-2 rounded-xl p-2.5 text-left text-[var(--foreground)] hover:bg-white/5 transition-colors"
                  >
                    <Settings className="size-4 text-amber-400" />
                    <span>Preferences & Settings</span>
                  </button>
                </div>
              </div>
            )}

            {/* Topics Section */}
            {matchingTopics.length > 0 && (
              <div className="space-y-1">
                <p className="px-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                  Topics ({matchingTopics.length})
                </p>
                {matchingTopics.map((topic) => (
                  <button
                    key={topic.slug}
                    onClick={() => navigateTo(`/topic/${topic.slug}`)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl p-2.5 text-left transition-colors hover:bg-white/5 group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="text-xl shrink-0" aria-hidden>{topic.icon}</span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[var(--foreground)] group-hover:text-[var(--accent)] transition-colors truncate">
                          {topic.displayName}
                        </p>
                        <p className="text-xs text-[var(--muted)] truncate">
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
                <p className="px-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                  Media Outlets & Reliability
                </p>
                {matchingOutlets.map((outlet) => (
                  <button
                    key={outlet.id}
                    onClick={() => navigateTo(`/outlets#${outlet.id}`)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl p-2 text-left hover:bg-white/5 group"
                  >
                    <div>
                      <p className="text-xs font-semibold text-[var(--foreground)] group-hover:text-[var(--accent)]">
                        {outlet.name}
                      </p>
                      <p className="text-[11px] text-[var(--muted)]">
                        {outlet.category} · Score: {outlet.baselineLean > 0 ? `+${outlet.baselineLean}` : outlet.baselineLean} ({outlet.reliabilityScore}% reliability)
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
                  Recent Verified Articles
                </p>
                {matchingArticles.map((article) => (
                  <button
                    key={article.id}
                    onClick={() => navigateTo(`/topic/${article.topicSlug}`)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl p-2 text-left hover:bg-white/5 group"
                  >
                    <div className="min-w-0 flex-1">
                      <span className="text-[10px] font-semibold text-[var(--accent)]">{article.outletName}</span>
                      <p className="truncate text-xs font-medium text-[var(--foreground)] group-hover:text-white">
                        {article.title}
                      </p>
                    </div>
                    <Sparkles className="size-3.5 shrink-0 text-emerald-400" />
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
          <div className="flex items-center justify-between border-t border-[var(--card-border)] bg-black/20 px-4 py-2 text-[11px] text-[var(--muted)]">
            <span>Press <kbd className="rounded border border-white/10 px-1 py-0.2 font-mono text-[10px]">ESC</kbd> to close</span>
            <span>Use ↑↓ to navigate</span>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
