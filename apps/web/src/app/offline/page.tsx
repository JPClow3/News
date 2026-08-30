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
        <div className="mx-auto mb-6 flex size-14 items-center justify-center rounded-2xl bg-[#fbf3e6] text-[var(--warning)] shadow-sm">
          <WifiOff className="size-7" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--foreground)] sm:text-3xl">
          You are currently offline
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[var(--muted)]">
          This page only shows briefings and articles that were actually cached on this device.
        </p>
      </div>

      {!isLoaded ? (
        <p className="mt-10 text-center text-sm text-[var(--muted)]">Loading local cache…</p>
      ) : !preferences.offlineEnabled ? (
        <div className="mx-auto mt-10 max-w-xl rounded-2xl border border-[#ead9bf] bg-[#fbf3e6] p-5 text-center text-sm text-[var(--warning)]">
          Offline caching is disabled in Preferences. Turn it on while online to save future briefings here.
        </div>
      ) : (
        <div className="mt-10 space-y-8">
          <section>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">Cached briefings</h2>
              <span className="text-xs text-[var(--muted)]">{topics.length}</span>
            </div>
            {topics.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--card-border)] bg-[var(--card)] p-8 text-center text-sm text-[var(--muted)]">
                Open a topic while online to cache its current briefing.
              </div>
            ) : (
              <div className="space-y-4">
                {topics.map(({ topic, articles, cachedAt }) => (
                  <article key={topic.slug} className="rounded-2xl border border-[var(--card-border)] bg-[var(--card)] p-5 shadow-sm">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="text-lg font-semibold text-[var(--foreground)]">{topic.displayName}</h3>
                        <p className="mt-1 text-xs text-[var(--muted)]">Cached {relativeTime(cachedAt)} · {articles.length} reports</p>
                      </div>
                      <Link href={`/topic/${topic.slug}`} className="inline-flex items-center gap-1 rounded-lg border border-[var(--card-border)] px-2.5 py-1.5 text-xs font-medium text-[var(--accent-deep)] hover:bg-[var(--accent-soft)]">
                        Open route
                        <ExternalLink className="size-3" aria-hidden />
                      </Link>
                    </div>
                    <p className="mt-4 text-sm leading-relaxed text-[var(--foreground)]/85">{topic.situationMd}</p>
                    {articles.length > 0 && (
                      <div className="mt-4 space-y-2 border-t border-[var(--card-border)] pt-4">
                        {articles.slice(0, 5).map((article) => (
                          <div key={article.id} className="flex items-start justify-between gap-3 text-sm">
                            <span className="min-w-0 font-medium text-[var(--foreground)]">{article.title}</span>
                            <a href={article.url} target="_blank" rel="noreferrer noopener" className="shrink-0 text-[var(--accent-deep)]" aria-label={`Read original article: ${article.title}`}>
                              <ExternalLink className="size-4" aria-hidden />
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
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">Bookmarked reports</h2>
              <span className="text-xs text-[var(--muted)]">{savedArticles.length}</span>
            </div>
            {savedArticles.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--card-border)] bg-[var(--card)] p-8 text-center text-sm text-[var(--muted)]">
                Bookmarked reports are cached when you view them online.
              </div>
            ) : (
              <div className="divide-y divide-[var(--card-border)] rounded-2xl border border-[var(--card-border)] bg-[var(--card)]">
                {savedArticles.map((article) => (
                  <div key={article.id} className="flex items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[var(--accent)]">{article.outletName}</p>
                      <p className="mt-1 truncate text-sm font-medium text-[var(--foreground)]">{article.title}</p>
                    </div>
                    <a href={article.url} target="_blank" rel="noreferrer noopener" className="shrink-0 text-[var(--accent-deep)]" aria-label={`Read original article: ${article.title}`}>
                      <ExternalLink className="size-4" aria-hidden />
                    </a>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      <div className="mt-10 flex justify-center">
        <Link href="/" className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent-deep)] px-4 py-2 text-xs font-medium text-white shadow-sm hover:bg-[var(--accent)]">
          <ArrowLeft className="size-3.5" />
          Return home
        </Link>
      </div>
    </main>
  );
}
