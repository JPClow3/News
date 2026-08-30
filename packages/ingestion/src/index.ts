import { and, eq, gte, sql } from "drizzle-orm";
import { canonicalizeUrl, isLikelySyndication, DEFAULT_TITLE_SIMILARITY } from "./dedupe";
import { countWords, extractArticleText, makeExcerpt, stripHtml } from "./html";
import { parseRssFeed, type RssItem } from "./rss";
import { snapshotKey, type SnapshotStore } from "./snapshot";
import type { Embedder } from "./embeddings";
import type { Database } from "@news/db";
import * as schema from "@news/db/schema";

/* ── Public types ───────────────────────────────────────────────── */

export type HttpFetch = (url: string, init?: RequestInit) => Promise<Response>;

export type FetchValidators = {
  etag?: string | null;
  lastModified?: string | null;
};

export type FeedFetchResult = {
  status: number;
  body: string | null;
  etag: string | null;
  lastModified: string | null;
};

export type Fetcher = {
  fetchText(url: string): Promise<string>;
  fetchHtml(url: string): Promise<string>;
  /** Optional richer feed request used for conditional GETs. */
  fetchFeed?: (
    url: string,
    validators?: FetchValidators,
    options?: FeedFetchOptions,
  ) => Promise<FeedFetchResult>;
};

export type FeedFetchOptions = {
  timeoutMs?: number;
  maxAttempts?: number;
};

export type RssSource = {
  url: string;
  /** Set false when the source query already performs topic filtering. */
  keywordFilter?: boolean;
  /** Some free aggregators are slower than publisher feeds. */
  fetchTimeoutMs?: number;
  /** Avoid spending a whole cron window retrying a slow discovery source. */
  fetchMaxAttempts?: number;
};

export type TopicQuery = {
  rssFeeds?: string[];
  rssSources?: RssSource[];
  keywords?: string[];
};

export type OutletRecord = {
  id: string;
  name: string;
  domain: string;
  baselineLean: number | null;
  baselineSource: string | null;
  baselineConfidence: number | null;
};

export type ArticleRecord = {
  id: string;
  topicId: string;
  outletId: string;
  canonicalUrl: string;
  title: string;
  author: string | null;
  publishedAt: Date;
  snapshotKey: string | null;
  excerpt: string | null;
  wordCount: number | null;
  dedupeOf: string | null;
};

export type FeedCacheRecord = {
  feedUrl: string;
  etag: string | null;
  lastModified: string | null;
  checkedAt: Date;
  lastStatus: number | null;
  lastError: string | null;
};

export type TopicRecord = {
  id: string;
  slug: string;
  displayName: string;
  icon: string;
  query: Record<string, unknown>;
  status: "active" | "paused";
};

/**
 * Narrow database surface the ingest pipeline needs. The default
 * implementation is `createDatabaseAdapter(db)`, which wraps a Drizzle
 * `Database`. Tests provide a fake with the same shape so they never have
 * to recreate Drizzle's chained query builder.
 */
export type IngestDatabase = {
  listActiveTopics(): Promise<TopicRecord[]>;
  getOutletByDomain(domain: string): Promise<OutletRecord | null>;
  listRecentArticles(
    topicId: string,
    since: Date,
    limit?: number,
  ): Promise<Array<{ id: string; title: string; canonicalUrl: string }>>;
  insertArticle(row: Omit<ArticleRecord, "id">): Promise<{ id: string; inserted: boolean } | null>;
  insertSyndication(
    row: Omit<ArticleRecord, "id" | "snapshotKey" | "wordCount">,
  ): Promise<{ id: string; inserted: boolean } | null>;
  setArticleSnapshotKey(articleId: string, snapshotKey: string): Promise<void>;
  upsertEmbedding(articleId: string, embedding: number[], model: string): Promise<void>;
  getFeedCache?(feedUrl: string): Promise<FeedCacheRecord | null>;
  upsertFeedCache?(row: FeedCacheRecord): Promise<void>;
  createOutlet?(row: { name: string; domain: string }): Promise<OutletRecord | null>;
  startIngestRun?(topicId: string, startedAt: Date): Promise<string | null>;
  finishIngestRun?(runId: string, result: IngestResult, finishedAt: Date): Promise<void>;
};

export type IngestDeps = {
  db: IngestDatabase;
  fetcher: Fetcher;
  embedder: Embedder;
  snapshotStore: SnapshotStore;
  now?: () => Date;
  titleSimilarityThreshold?: number;
};

export type IngestResult = {
  topicSlug: string;
  status: "ok" | "partial" | "failed";
  errors: string[];
  fetched: number;
  inserted: number;
  deduped: number;
  embedded: number;
  feedsFetched: number;
  feedsNotModified: number;
  feedFailures: number;
  articleFetchFailures: number;
  unknownOutlets: number;
  snapshots: number;
  snapshotFailures: number;
  embeddingFailures: number;
  durationMs: number;
};

/* ── Default fetcher ────────────────────────────────────────────── */

const DEFAULT_FETCH_TIMEOUT_MS = 15_000;
const DEFAULT_MAX_ATTEMPTS = 2;
const DEFAULT_WRITE_ATTEMPTS = 2;

type DefaultFetcherOptions = {
  timeoutMs?: number;
  maxAttempts?: number;
};

function isRetryableStatus(status: number): boolean {
  return status === 408 || status === 425 || status === 429 || status >= 500;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function operationWithRetry<T>(operation: () => Promise<T>): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= DEFAULT_WRITE_ATTEMPTS; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt < DEFAULT_WRITE_ATTEMPTS) await wait(100 * attempt);
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

async function requestWithRetry(
  impl: HttpFetch,
  url: string,
  init: RequestInit,
  options: Required<DefaultFetcherOptions>,
): Promise<Response> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= options.maxAttempts; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), options.timeoutMs);
    let response: Response;
    try {
      response = await impl(url, { ...init, signal: controller.signal });
    } catch (error) {
      lastError = error;
      if (attempt >= options.maxAttempts) throw error;
      clearTimeout(timeout);
      await wait(100 * attempt);
      continue;
    } finally {
      clearTimeout(timeout);
    }

    if (response.ok || response.status === 304) return response;
    const error = new Error(`fetch ${response.status} ${url}`);
    if (!isRetryableStatus(response.status) || attempt >= options.maxAttempts) throw error;
    lastError = error;
    await wait(100 * attempt);
  }

  throw lastError instanceof Error ? lastError : new Error(`fetch failed ${url}`);
}

function responseValidators(response: Response): Pick<FeedFetchResult, "etag" | "lastModified"> {
  return {
    etag: response.headers.get("etag"),
    lastModified: response.headers.get("last-modified"),
  };
}

export function createDefaultFetcher(
  impl: HttpFetch = fetch,
  options: DefaultFetcherOptions = {},
): Fetcher {
  const requestOptions: Required<DefaultFetcherOptions> = {
    timeoutMs: options.timeoutMs ?? DEFAULT_FETCH_TIMEOUT_MS,
    maxAttempts: options.maxAttempts ?? DEFAULT_MAX_ATTEMPTS,
  };

  return {
    async fetchText(url) {
      const res = await requestWithRetry(
        impl,
        url,
        {
          headers: {
            accept: "application/rss+xml, application/atom+xml, application/xml, text/xml, */*;q=0.1",
            "user-agent": "news-bot/0.1 (+ingest)",
          },
        },
        requestOptions,
      );
      return res.text();
    },
    async fetchHtml(url) {
      const res = await requestWithRetry(
        impl,
        url,
        {
          headers: { "user-agent": "news-bot/0.1 (+ingest)", accept: "text/html, application/xhtml+xml" },
        },
        requestOptions,
      );
      return res.text();
    },
    async fetchFeed(url, validators = {}, feedOptions = {}) {
      const headers: Record<string, string> = {
        accept: "application/rss+xml, application/atom+xml, application/xml, text/xml, */*;q=0.1",
        "user-agent": "news-bot/0.1 (+ingest)",
      };
      if (validators.etag) headers["if-none-match"] = validators.etag;
      if (validators.lastModified) headers["if-modified-since"] = validators.lastModified;

      const response = await requestWithRetry(
        impl,
        url,
        { headers },
        {
          timeoutMs: feedOptions.timeoutMs ?? requestOptions.timeoutMs,
          maxAttempts: feedOptions.maxAttempts ?? requestOptions.maxAttempts,
        },
      );
      const responseMeta = responseValidators(response);
      return {
        status: response.status,
        body: response.status === 304 ? null : await response.text(),
        ...responseMeta,
      };
    },
  };
}

/* ── Default Drizzle adapter ────────────────────────────────────── */

export function createDatabaseAdapter(db: Database): IngestDatabase {
  return {
    async listActiveTopics() {
      return db
        .select()
        .from(schema.topics)
        .where(eq(schema.topics.status, "active")) as Promise<TopicRecord[]>;
    },
    async getOutletByDomain(domain) {
      const rows = await db
        .select()
        .from(schema.outlets)
        .where(eq(schema.outlets.domain, domain))
        .limit(1);
      return (rows[0] ?? null) as OutletRecord | null;
    },
    async createOutlet({ name, domain }) {
      const inserted = await db
        .insert(schema.outlets)
        .values({ name, domain })
        .onConflictDoNothing({ target: schema.outlets.domain })
        .returning();
      if (inserted[0]) return inserted[0] as OutletRecord;
      const existing = await db
        .select()
        .from(schema.outlets)
        .where(eq(schema.outlets.domain, domain))
        .limit(1);
      return (existing[0] ?? null) as OutletRecord | null;
    },
    async listRecentArticles(topicId, since, limit = 500) {
      const rows = await db
        .select({
          id: schema.articles.id,
          title: schema.articles.title,
          canonicalUrl: schema.articles.canonicalUrl,
        })
        .from(schema.articles)
        .where(
          and(
            eq(schema.articles.topicId, topicId),
            gte(schema.articles.publishedAt, since),
          ),
        )
        .limit(limit);
      return rows;
    },
    async insertArticle(row) {
      const inserted = await db
        .insert(schema.articles)
        .values(row as typeof schema.articles.$inferInsert)
        .onConflictDoNothing({ target: schema.articles.canonicalUrl })
        .returning({ id: schema.articles.id });
      if (inserted[0]) return { id: inserted[0].id, inserted: true };
      const existing = await db
        .select({ id: schema.articles.id })
        .from(schema.articles)
        .where(eq(schema.articles.canonicalUrl, row.canonicalUrl))
        .limit(1);
      return existing[0] ? { id: existing[0].id, inserted: false } : null;
    },
    async insertSyndication(row) {
      const inserted = await db
        .insert(schema.articles)
        .values(row as typeof schema.articles.$inferInsert)
        .onConflictDoNothing({ target: schema.articles.canonicalUrl })
        .returning({ id: schema.articles.id });
      return inserted[0] ? { id: inserted[0].id, inserted: true } : null;
    },
    async setArticleSnapshotKey(articleId, key) {
      await db
        .update(schema.articles)
        .set({ snapshotKey: key })
        .where(eq(schema.articles.id, articleId));
    },
    async upsertEmbedding(articleId, embedding, model) {
      await db
        .insert(schema.articleEmbeddings)
        .values({ articleId, embedding, model })
        .onConflictDoUpdate({
          target: schema.articleEmbeddings.articleId,
          set: { embedding, model },
        });
    },
    async getFeedCache(feedUrl) {
      const rows = await db
        .select()
        .from(schema.feedCache)
        .where(eq(schema.feedCache.feedUrl, feedUrl))
        .limit(1);
      return (rows[0] ?? null) as FeedCacheRecord | null;
    },
    async upsertFeedCache(row) {
      await db
        .insert(schema.feedCache)
        .values(row)
        .onConflictDoUpdate({
          target: schema.feedCache.feedUrl,
          set: {
            etag: row.etag,
            lastModified: row.lastModified,
            checkedAt: row.checkedAt,
            lastStatus: row.lastStatus,
            lastError: row.lastError,
          },
        });
    },
    async startIngestRun(topicId, startedAt) {
      const rows = await db
        .insert(schema.ingestRuns)
        .values({ topicId, startedAt })
        .returning({ id: schema.ingestRuns.id });
      return rows[0]?.id ?? null;
    },
    async finishIngestRun(runId, result, finishedAt) {
      const metrics: Record<string, number> = {};
      for (const [key, value] of Object.entries(result)) {
        if (typeof value === "number") metrics[key] = value;
      }
      await db
        .update(schema.ingestRuns)
        .set({
          finishedAt,
          status: result.status,
          metrics,
          errors: result.errors,
        })
        .where(eq(schema.ingestRuns.id, runId));
    },
  };
}

/* ── Helpers ────────────────────────────────────────────────────── */

function domainOf(url: string): string | null {
  try {
    const domain = new URL(url).hostname.toLowerCase().replace(/^www\./, "");
    // Publishers commonly use multiple country domains for the same outlet.
    // Keep one calibrated outlet row instead of creating duplicate baselines.
    return domain === "bbc.co.uk" ? "bbc.com" : domain;
  } catch {
    return null;
  }
}

function outletNameFromDomain(domain: string): string {
  return domain
    .split(".")
    .filter(Boolean)
    .map((part) => part[0]?.toUpperCase() + part.slice(1))
    .join(".");
}

async function resolveOutlet(
  deps: IngestDeps,
  url: string,
): Promise<{ outlet: OutletRecord; wasUnknown: boolean } | null> {
  const domain = domainOf(url);
  if (!domain) return null;

  const known = await deps.db.getOutletByDomain(domain);
  if (known) return { outlet: known, wasUnknown: false };
  if (!deps.db.createOutlet) return null;

  const created = await deps.db.createOutlet({
    domain,
    name: outletNameFromDomain(domain),
  });
  return created ? { outlet: created, wasUnknown: true } : null;
}

async function updateFeedCache(
  deps: IngestDeps,
  row: FeedCacheRecord,
): Promise<void> {
  if (!deps.db.upsertFeedCache) return;
  try {
    await deps.db.upsertFeedCache(row);
  } catch (err) {
    // Cache persistence must never make a usable feed disappear from this run.
    console.error(`[ingest] feed cache update failed: ${row.feedUrl}`, err);
  }
}

function emptyResult(topicSlug: string, durationMs = 0): IngestResult {
  return {
    topicSlug,
    status: "failed",
    errors: ["Topic ingestion failed before counters were recorded."],
    fetched: 0,
    inserted: 0,
    deduped: 0,
    embedded: 0,
    feedsFetched: 0,
    feedsNotModified: 0,
    feedFailures: 0,
    articleFetchFailures: 0,
    unknownOutlets: 0,
    snapshots: 0,
    snapshotFailures: 0,
    embeddingFailures: 0,
    durationMs,
  };
}

function matchesQuery(item: RssItem, query: TopicQuery): boolean {
  const keywords = query.keywords ?? [];
  if (keywords.length === 0) return true;
  const haystack = `${item.title}\n${item.excerpt ?? ""}`.toLowerCase();
  return keywords.some((k) => haystack.includes(k.toLowerCase()));
}

function normalizeRssSources(query: TopicQuery): RssSource[] {
  const sources: RssSource[] = [
    ...(Array.isArray(query.rssFeeds)
      ? query.rssFeeds.map((url) => ({ url }))
      : []),
    ...(Array.isArray(query.rssSources) ? query.rssSources : []),
  ];
  const byUrl = new Map<string, RssSource>();
  for (const source of sources) {
    if (!source || typeof source.url !== "string" || !/^https?:\/\//i.test(source.url)) continue;
    const existing = byUrl.get(source.url);
    byUrl.set(source.url, {
      url: source.url,
      keywordFilter: source.keywordFilter ?? existing?.keywordFilter ?? true,
      fetchTimeoutMs: source.fetchTimeoutMs ?? existing?.fetchTimeoutMs,
      fetchMaxAttempts: source.fetchMaxAttempts ?? existing?.fetchMaxAttempts,
    });
  }
  return [...byUrl.values()];
}

/* ── Per-topic ingest ───────────────────────────────────────────── */

export async function runIngestForTopic(
  topic: { id: string; slug: string; query: Record<string, unknown> },
  deps: IngestDeps,
): Promise<IngestResult> {
  const start = Date.now();
  const now = deps.now?.() ?? new Date();
  const query = (topic.query ?? {}) as TopicQuery;
  const feeds = normalizeRssSources(query);
  const threshold = deps.titleSimilarityThreshold ?? DEFAULT_TITLE_SIMILARITY;

  let fetched = 0;
  let inserted = 0;
  let deduped = 0;
  let embedded = 0;
  let feedsFetched = 0;
  let feedsNotModified = 0;
  let feedFailures = 0;
  let articleFetchFailures = 0;
  let unknownOutlets = 0;
  let snapshots = 0;
  let snapshotFailures = 0;
  let embeddingFailures = 0;
  const errors: string[] = [];

  const recent = await deps.db.listRecentArticles(
    topic.id,
    new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000),
    500,
  );

  for (const source of feeds) {
    const feedUrl = source.url;
    feedsFetched += 1;
    const cached = deps.db.getFeedCache ? await deps.db.getFeedCache(feedUrl) : null;
    let feed: FeedFetchResult;
    try {
      if (deps.fetcher.fetchFeed) {
        feed = await deps.fetcher.fetchFeed(
          feedUrl,
          cached
            ? { etag: cached.etag, lastModified: cached.lastModified }
            : undefined,
          source.fetchTimeoutMs || source.fetchMaxAttempts
            ? {
                timeoutMs: source.fetchTimeoutMs,
                maxAttempts: source.fetchMaxAttempts,
              }
            : undefined,
        );
      } else {
        feed = {
          status: 200,
          body: await deps.fetcher.fetchText(feedUrl),
          etag: null,
          lastModified: null,
        };
      }
    } catch (err) {
      feedFailures += 1;
      errors.push(`RSS fetch failed: ${feedUrl}`);
      console.error(`[ingest] RSS fetch failed: ${feedUrl}`, err);
      await updateFeedCache(deps, {
        feedUrl,
        etag: cached?.etag ?? null,
        lastModified: cached?.lastModified ?? null,
        checkedAt: now,
        lastStatus: null,
        lastError: err instanceof Error ? err.message.slice(0, 500) : String(err).slice(0, 500),
      });
      continue;
    }

    await updateFeedCache(deps, {
      feedUrl,
      etag: feed.etag ?? cached?.etag ?? null,
      lastModified: feed.lastModified ?? cached?.lastModified ?? null,
      checkedAt: now,
      lastStatus: feed.status,
      lastError: null,
    });

    if (feed.status === 304) {
      feedsNotModified += 1;
      continue;
    }

    if (feed.status < 200 || feed.status >= 300 || feed.body === null) {
      feedFailures += 1;
      errors.push(`Unexpected feed response ${feed.status}: ${feedUrl}`);
      await updateFeedCache(deps, {
        feedUrl,
        etag: feed.etag ?? cached?.etag ?? null,
        lastModified: feed.lastModified ?? cached?.lastModified ?? null,
        checkedAt: now,
        lastStatus: feed.status,
        lastError: `unexpected feed response ${feed.status}`,
      });
      continue;
    }

    let items: RssItem[];
    try {
      items = parseRssFeed(feed.body);
    } catch (err) {
      feedFailures += 1;
      errors.push(`RSS parse failed: ${feedUrl}`);
      console.error(`[ingest] RSS parse failed: ${feedUrl}`, err);
      await updateFeedCache(deps, {
        feedUrl,
        etag: feed.etag ?? cached?.etag ?? null,
        lastModified: feed.lastModified ?? cached?.lastModified ?? null,
        checkedAt: now,
        lastStatus: feed.status,
        lastError: err instanceof Error ? err.message.slice(0, 500) : String(err).slice(0, 500),
      });
      continue;
    }

    for (const item of items) {
      fetched += 1;
      if (source.keywordFilter !== false && !matchesQuery(item, query)) continue;
      if (item.publishedAt.getTime() > now.getTime() + 5 * 60 * 1000) continue;

      const canonical = canonicalizeUrl(item.url);
      if (!canonical) continue;

      // Exact-URL dedupe.
      const exact = recent.find((r) => r.canonicalUrl === canonical);
      if (exact) {
        deduped += 1;
        continue;
      }

      // Title-similarity dedupe (syndication).
      const nearDuplicate = recent.find(
        (r) => r.title && isLikelySyndication(item.title, r.title, threshold),
      );
      if (nearDuplicate) {
        const resolved = await resolveOutlet(deps, item.url);
        if (!resolved) {
          unknownOutlets += 1;
          continue;
        }
        if (resolved.wasUnknown) unknownOutlets += 1;
        const created = await deps.db.insertSyndication({
          topicId: topic.id,
          outletId: resolved.outlet.id,
          canonicalUrl: canonical,
          title: item.title,
          author: item.author,
          publishedAt: item.publishedAt,
          excerpt: item.excerpt ? makeExcerpt(stripHtml(item.excerpt)) : null,
          dedupeOf: nearDuplicate.id,
        });
        if (created?.inserted) deduped += 1;
        continue;
      }

      // Fresh article — insert + snapshot + embed.
      const resolved = await resolveOutlet(deps, item.url);
      if (!resolved) {
        unknownOutlets += 1;
        continue;
      }
      if (resolved.wasUnknown) unknownOutlets += 1;

      let cleanText = "";
      let snapshotBytes: Uint8Array | null = null;
      try {
        const html = await deps.fetcher.fetchHtml(canonical);
        snapshotBytes = new TextEncoder().encode(html);
        cleanText = extractArticleText(html);
      } catch (err) {
        articleFetchFailures += 1;
        errors.push(`Article fetch failed: ${canonical}`);
        console.error(`[ingest] HTML fetch failed: ${canonical}`, err);
      }

      const feedExcerpt = item.excerpt ? makeExcerpt(stripHtml(item.excerpt)) : "";
      const excerpt = makeExcerpt(cleanText || feedExcerpt);
      const wordCount = cleanText ? countWords(cleanText) || null : null;

      const created = await deps.db.insertArticle({
        topicId: topic.id,
        outletId: resolved.outlet.id,
        canonicalUrl: canonical,
        title: item.title,
        author: item.author,
        publishedAt: item.publishedAt,
        wordCount,
        snapshotKey: null,
        excerpt: excerpt || null,
        dedupeOf: null,
      });
      if (!created) continue;
      if (!created.inserted) {
        deduped += 1;
        continue;
      }

      if (snapshotBytes && snapshotBytes.length > 0) {
        const key = snapshotKey({
          topicId: topic.id,
          articleId: created.id,
          publishedAt: item.publishedAt,
        });
        try {
          await operationWithRetry(async () => {
            await deps.snapshotStore.put(key, snapshotBytes);
            await deps.db.setArticleSnapshotKey(created.id, key);
          });
          snapshots += 1;
        } catch (err) {
          snapshotFailures += 1;
          errors.push(`Snapshot failed: ${canonical}`);
          console.error(`[ingest] snapshot failed for ${canonical}`, err);
        }
      }

      inserted += 1;

      if (cleanText || excerpt) {
        try {
          await operationWithRetry(async () => {
            const vec = await deps.embedder.embed(`${item.title}\n\n${excerpt}`);
            await deps.db.upsertEmbedding(created.id, vec, "text-embedding-3-small");
          });
          embedded += 1;
        } catch (err) {
          embeddingFailures += 1;
          errors.push(`Embedding failed: ${canonical}`);
          console.error(`[ingest] embed failed for ${canonical}`, err);
        }
      }

      recent.push({ id: created.id, title: item.title, canonicalUrl: canonical });
    }
  }

  const failureCount = feedFailures + articleFetchFailures + snapshotFailures + embeddingFailures;
  return {
    topicSlug: topic.slug,
    status: feeds.length > 0 && feedFailures === feeds.length ? "failed" : failureCount > 0 ? "partial" : "ok",
    errors: errors.slice(0, 20),
    fetched,
    inserted,
    deduped,
    embedded,
    feedsFetched,
    feedsNotModified,
    feedFailures,
    articleFetchFailures,
    unknownOutlets,
    snapshots,
    snapshotFailures,
    embeddingFailures,
    durationMs: Date.now() - start,
  };
}

export async function runIngestForAllTopics(deps: IngestDeps): Promise<IngestResult[]> {
  const topics = await deps.db.listActiveTopics();
  const out: IngestResult[] = [];
  for (const topic of topics) {
    const startedAt = deps.now?.() ?? new Date();
    let runId: string | null = null;
    if (deps.db.startIngestRun) {
      try {
        runId = await deps.db.startIngestRun(topic.id, startedAt);
      } catch (err) {
        // Observability must never prevent the ingest work itself.
        console.error(`[ingest] run audit start failed for ${topic.slug}`, err);
      }
    }

    let result: IngestResult;
    try {
      result = await runIngestForTopic(topic, deps);
    } catch (err) {
      console.error(`[ingest] topic ${topic.slug} failed`, err);
      result = emptyResult(topic.slug);
      result.errors = [err instanceof Error ? err.message : String(err)];
    }

    out.push(result);
    if (runId && deps.db.finishIngestRun) {
      try {
        await deps.db.finishIngestRun(runId, result, new Date());
      } catch (err) {
        console.error(`[ingest] run audit finish failed for ${topic.slug}`, err);
      }
    }
  }
  return out;
}

export { sql };
