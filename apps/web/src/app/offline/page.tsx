"use client";

import { WifiOff, ArrowLeft, ExternalLink } from "lucide-react";
import Link from "next/link";
import { useUserStore } from "@/lib/user-store";
import { relativeTime } from "@/lib/utils";

export default function OfflinePage() {
  const { isLoaded, preferences, cachedTopics, cachedArticles, savedArticleIds } = useUserStore();
  const topics = Object.values(cachedTopics).sort((a, b) => b.cachedAt.localeCompare(a.cachedAt));
  const savedArticles = savedArticleIds
    .map((id) => cachedArticles[id])
    .filter((article): article is NonNullable<typeof article> => Boolean(article));

  return (
    <main className="mx-auto max-w-4xl px-4 pb-32 pt-12 sm:px-6 sm:pb-24 sm:pt-16">
      <div className="mx-auto max-w-2xl text-center">
        <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-lg border border-[#ead9bf] bg-[#fbf3e6] text-[var(--warning)] shadow-xs">
          <WifiOff className="size-5" />
        </div>
        <div className="inline-flex items-center gap-2">
          <span className="ledger-stamp border border-[#ead9bf] bg-[#fbf3e6] text-[var(--warning)]">
            ON THIS DEVICE
          </span>

        </div>
        <h1 className="mt-3 font-serif text-2xl font-bold tracking-tight text-[var(--foreground)] sm:text-3xl">
          Your offline library
        </h1>
        <p className="mx-auto mt-2.5 max-w-md font-sans text-sm leading-relaxed text-[var(--muted)]">
          Read briefings saved in this browser. Original publisher links need an internet connection.
        </p>
      </div>

      {!isLoaded ? (
        <p className="mt-10 text-center font-mono text-xs text-[var(--muted)]">Loading local cache…</p>
      ) : !preferences.offlineEnabled ? (
        <div className="mx-auto mt-10 max-w-xl rounded-xl border border-[#ead9bf] bg-[#fbf3e6] p-5 text-center font-mono text-xs text-[var(--warning)]">
          Offline caching is disabled in Preferences. Enable offline background sync while connected to save future briefings here.
        </div>
      ) : (
        <div className="mt-10 space-y-10">
          <section>
            <div className="mb-4 flex items-center justify-between border-b border-[var(--card-border)] pb-2.5">
              <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                Saved briefings ({topics.length})
              </h2>
              <span className="font-mono text-[10px] text-[var(--muted)] uppercase"></span>
            </div>
            {topics.length === 0 ? (
              <div className="ledger-sheet rounded-xl border border-dashed border-[var(--card-border)] bg-[var(--card)] p-8 text-center font-mono text-xs text-[var(--muted)]">
                Open a topic while online to cache its current briefing.
              </div>
            ) : (
              <div className="space-y-4">
                {topics.map(({ topic, articles, cachedAt }) => (
                  <article key={topic.slug} className="ledger-sheet rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-5.5 shadow-xs transition-all hover:border-[var(--accent)]">
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--card-border)]/60 pb-3">
                      <div>
                        <span className="rounded border border-[var(--card-border)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--muted)] uppercase">
                          {topic.category}
                        </span>
                        <h3 className="mt-1.5 font-serif text-lg font-bold text-[var(--foreground)]">{topic.displayName}</h3>
                        <p suppressHydrationWarning className="mt-1 font-mono text-[11px] text-[var(--muted)]">
                          Cached {relativeTime(cachedAt)} · {articles.length} reports indexed
                        </p>
                      </div>
                      <Link href={`/topic/${topic.slug}`} className="inline-flex items-center gap-1 rounded-md border border-[var(--card-border)] px-2.5 py-1.5 font-mono text-xs font-medium text-[var(--accent-deep)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]">
                        <span>Open topic</span>
                        <ExternalLink className="size-3" aria-hidden />
                      </Link>
                    </div>
                    <p className="mt-4 font-sans text-sm leading-relaxed text-[var(--foreground)]/85">{topic.situationMd}</p>
                    {articles.length > 0 && (
                      <div className="mt-4 space-y-2 border-t border-[var(--card-border)]/60 pt-4">
                        <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">Reports in this briefing</p>
                        {articles.slice(0, 5).map((article) => (
                          <div key={article.id} className="flex items-start justify-between gap-3 text-xs">
                            <span className="min-w-0 font-medium text-[var(--foreground)] break-words">{article.title}</span>
                            <a href={article.url} target="_blank" rel="noreferrer noopener" className="inline-flex size-10 shrink-0 items-center justify-center rounded-md text-[var(--accent-deep)] hover:bg-[var(--accent-soft)]" aria-label={`Read original article: ${article.title}`}>
                              <ExternalLink className="size-3.5" aria-hidden />
                            </a>
                          </div>
                        ))}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>

          <section>
            <div className="mb-4 flex items-center justify-between border-b border-[var(--card-border)] pb-2.5">
              <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                Saved articles ({savedArticles.length})
              </h2>
              <span className="font-mono text-[10px] text-[var(--muted)] uppercase"></span>
            </div>
            {savedArticles.length === 0 ? (
              <div className="ledger-sheet rounded-xl border border-dashed border-[var(--card-border)] bg-[var(--card)] p-8 text-center font-mono text-xs text-[var(--muted)]">
                Bookmarked reports are cached when you view them online.
              </div>
            ) : (
              <div className="divide-y divide-[var(--card-border)] rounded-xl border border-[var(--card-border)] bg-[var(--card)] overflow-hidden shadow-xs">
                {savedArticles.map((article) => (
                  <div key={article.id} className="flex items-center justify-between gap-3 p-4 transition-colors hover:bg-[var(--accent-soft)]/30">
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--accent-deep)]">{article.outletName}</p>
                      <p className="mt-1 break-words font-serif text-sm font-bold text-[var(--foreground)]">{article.title}</p>
                    </div>
                    <a href={article.url} target="_blank" rel="noreferrer noopener" className="shrink-0 inline-flex size-10 items-center justify-center rounded-md border border-[var(--card-border)] text-[var(--accent-deep)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]" aria-label={`Read original article: ${article.title}`}>
                      <ExternalLink className="size-3.5" aria-hidden />
                    </a>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      <div className="mt-12 flex justify-center border-t border-[var(--card-border)] pt-8">
        <Link href="/" className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent-deep)] px-4 py-2 font-mono text-xs font-semibold text-white shadow-sm transition-all hover:bg-[var(--accent)]">
          <ArrowLeft className="size-3.5" />
          <span>Return to briefings</span>
        </Link>
      </div>
    </main>
  );
}
