import { and, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { canonicalizeUrl, isLikelySyndication, DEFAULT_TITLE_SIMILARITY } from "./dedupe";
import { isEligibleFeedItem } from "./feed-filter";
import { countWords, extractArticleText, makeExcerpt, stripHtml } from "./html";
import { parseRssFeed, type RssItem } from "./rss";
import { snapshotKey, type SnapshotStore } from "./snapshot";
import type { Embedder } from "./embeddings";
import type { Database } from "@news/db";
import * as schema from "@news/db/schema";
import type { SourceKind } from "@news/core";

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
  /** Optional JSON request used by configured discovery APIs. */
  fetchJson?: (
    url: string,
    headers?: Record<string, string>,
    options?: FeedFetchOptions,
  ) => Promise<unknown>;
};

export type FeedFetchOptions = {
  timeoutMs?: number;
  maxAttempts?: number;
  /** Override the default RSS Accept header for feeds with strict negotiation. */
  accept?: string;
  /** Override the default user-agent for feeds with strict bot negotiation. */
  userAgent?: string;
};

export type RssSource = {
  url: string;
  /** Provenance lane for the publisher behind this feed. */
  sourceKind?: SourceKind;
  /** Try these URLs in order when the primary feed is unavailable or invalid. */
  fallbackUrls?: string[];
  /** Set false when the source query already performs topic filtering. */
  keywordFilter?: boolean;
  /** Override topic filtering for fallback URLs whose feed is broader. */
  fallbackKeywordFilter?: boolean;
  /** Some free aggregators are slower than publisher feeds. */
  fetchTimeoutMs?: number;
  /** Avoid spending a whole cron window retrying a slow discovery source. */
  fetchMaxAttempts?: number;
  /** Some publishers reject the broad RSS Accept header; use their accepted value. */
  accept?: string;
  /** Some publishers reject the default bot identity; keep the override explicit. */
  userAgent?: string;
  /** Optional per-source cap for feeds that expose a very long archive. */
  maxItems?: number;
};

export type NewsApiSource = {
  /** News API /v2/everything query. Maximum length is bounded to the API limit. */
  query: string;
  language?: string;
  domains?: string[];
  searchIn?: Array<"title" | "description" | "content">;
  pageSize?: number;
  /** Maximum number of result pages to consume per refresh (default 3, hard-capped). */
  maxPages?: number;
  /** Minimum interval between successful discovery requests for this query. */
  refreshIntervalMinutes?: number;
  fetchTimeoutMs?: number;
  fetchMaxAttempts?: number;
};

export type TopicQuery = {
  rssFeeds?: string[];
  rssSources?: RssSource[];
  /** Optional broad discovery lane. It is active only when NEWS_API_KEY exists. */
  newsApi?: NewsApiSource | NewsApiSource[];
  keywords?: string[];
  /** Keep old feed entries from flooding the live topic window. */
  maxAgeHours?: number;
  /** Bound work from a malformed or unexpectedly large feed. */
  maxItemsPerFeed?: number;
};

export type OutletRecord = {
  id: string;
  name: string;
  domain: string;
  sourceKind?: SourceKind;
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

export type RecentArticleRecord = {
  id: string;
  title: string;
  canonicalUrl: string;
  /** Used to keep one failing publisher from monopolizing the repair queue. */
  outletId?: string;
  /** Optional metadata used to repair partially persisted articles. */
  publishedAt?: Date;
  snapshotKey?: string | null;
  excerpt?: string | null;
  wordCount?: number | null;
  dedupeOf?: string | null;
  hasEmbedding?: boolean;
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
  ): Promise<RecentArticleRecord[]>;
  insertArticle(row: Omit<ArticleRecord, "id">): Promise<{ id: string; inserted: boolean } | null>;
  insertSyndication(
    row: Omit<ArticleRecord, "id" | "snapshotKey" | "wordCount">,
  ): Promise<{ id: string; inserted: boolean } | null>;
  setArticleSnapshotKey(articleId: string, snapshotKey: string): Promise<void>;
  /** Update content fields when a later scrape repairs an incomplete row. */
  updateArticleContent?(articleId: string, content: { excerpt: string | null; wordCount: number | null }): Promise<void>;
  upsertEmbedding(articleId: string, embedding: number[], model: string): Promise<void>;
  getFeedCache?(feedUrl: string): Promise<FeedCacheRecord | null>;
  upsertFeedCache?(row: FeedCacheRecord): Promise<void>;
  createOutlet?(row: { name: string; domain: string; sourceKind?: SourceKind }): Promise<OutletRecord | null>;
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
  /** Number of feeds fetched concurrently; item persistence stays ordered. */
  feedConcurrency?: number;
  /** Optional key for the broad News API discovery lane. */
  newsApiKey?: string;
  /** Collect source evidence even when embedding enrichment is unavailable. */
  skipEmbeddings?: boolean;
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
  backfillAttempts: number;
  backfilled: number;
  backfillFailures: number;
  newsApiFetched: number;
  newsApiNotModified: number;
  newsApiFailures: number;
  newsApiPartialFailures: number;
  newsApiPagesFetched: number;
  newsApiResultsTruncated: number;
  articleFetchFailures: number;
  articleContentUpdateFailures: number;
  /** Fresh article rows retained for later snapshot/embedding enrichment. */
  articleEnrichmentDeferred: number;
  /** Unexpected per-item failures isolated without aborting the topic batch. */
  itemFailures: number;
  unknownOutlets: number;
  unresolvedOutlets: number;
  snapshots: number;
  snapshotFailures: number;
  embeddingFailures: number;
  durationMs: number;
};

/* ── Default fetcher ────────────────────────────────────────────── */

const DEFAULT_FETCH_TIMEOUT_MS = 15_000;
const DEFAULT_MAX_ATTEMPTS = 2;
const DEFAULT_WRITE_ATTEMPTS = 2;
const MAX_BACKFILL_ARTICLES = 40;
const MAX_FRESH_ARTICLE_ENRICHMENTS = 40;
const EMBEDDING_BATCH_SIZE = 32;
const SYNDICATION_TIME_WINDOW_MS = 72 * 60 * 60 * 1_000;
const MAX_PARSED_FEED_ITEMS = 1_000;
const DEFAULT_NEWS_API_MAX_PAGES = 3;
const MAX_NEWS_API_PAGES = 5;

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

function retryDelayMs(attempt: number, response?: Response): number {
  const retryAfter = response?.headers.get("retry-after")?.trim();
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds)) return Math.min(10_000, Math.max(0, Math.round(seconds * 1_000)));
    const timestamp = Date.parse(retryAfter);
    if (Number.isFinite(timestamp)) return Math.min(10_000, Math.max(0, timestamp - Date.now()));
  }
  return Math.min(5_000, 250 * 2 ** Math.max(0, attempt - 1));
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

type ArticleBackfillResult = {
  complete: boolean;
  articleFetchFailures: number;
  snapshotWrites: number;
  snapshotFailures: number;
  embeddingFailures: number;
  embedded: number;
  errors: string[];
};

/**
 * Pick incomplete articles round-robin by outlet. `recent` is already ordered
 * newest-first, so this keeps the newest repair candidate from each publisher
 * in every pass while preventing one broken publisher from starving the rest.
 */
export function selectBackfillCandidates(
  recent: RecentArticleRecord[],
  limit = MAX_BACKFILL_ARTICLES,
  includeEmbeddingBackfill = true,
): RecentArticleRecord[] {
  if (limit <= 0) return [];
  const queues = new Map<string, RecentArticleRecord[]>();
  for (const article of recent) {
    const needsSnapshot = article.snapshotKey === null || article.snapshotKey === undefined;
    const needsEmbedding = includeEmbeddingBackfill && article.hasEmbedding === false;
    if (article.dedupeOf || (!needsSnapshot && !needsEmbedding)) continue;
    const key = article.outletId ?? `article:${article.id}`;
    const queue = queues.get(key) ?? [];
    queue.push(article);
    queues.set(key, queue);
  }

  const selected: RecentArticleRecord[] = [];
  while (selected.length < limit) {
    let madeProgress = false;
    for (const queue of queues.values()) {
      const article = queue.shift();
      if (!article) continue;
      selected.push(article);
      madeProgress = true;
      if (selected.length >= limit) break;
    }
    if (!madeProgress) break;
  }
  return selected;
}

/**
 * Repair an article that was durably inserted before one of its best-effort
 * enrichment steps succeeded. Ingest is intentionally insert-first so a
 * publisher outage never loses the headline; this bounded retry pass makes
 * sure that a transient outage also does not permanently deprive the article
 * of its snapshot or embedding on every future exact-URL dedupe.
 */
async function backfillArticle(
  article: RecentArticleRecord,
  topicId: string,
  deps: IngestDeps,
): Promise<ArticleBackfillResult> {
  const needsSnapshot = article.snapshotKey === null || article.snapshotKey === undefined;
  const needsEmbedding = !deps.skipEmbeddings && article.hasEmbedding === false;
  let cleanText = "";
  let snapshotBytes: Uint8Array | null = null;
  const errors: string[] = [];
  let articleFetchFailures = 0;
  let snapshotWrites = 0;
  let snapshotFailures = 0;
  let embeddingFailures = 0;
  let embedded = 0;
  let contentUpdateFailed = false;

  if (article.snapshotKey) {
    try {
      const stored = await deps.snapshotStore.get(article.snapshotKey);
      if (stored) cleanText = extractArticleText(new TextDecoder().decode(stored));
    } catch (error) {
      errors.push(`Snapshot read failed: ${article.canonicalUrl}`);
      console.error(`[ingest] snapshot read failed: ${article.canonicalUrl}`, error);
    }
  }

  if (!cleanText && (needsSnapshot || needsEmbedding)) {
    try {
      const html = await deps.fetcher.fetchHtml(article.canonicalUrl);
      snapshotBytes = new TextEncoder().encode(html);
      cleanText = extractArticleText(html);
    } catch (error) {
      articleFetchFailures += 1;
      errors.push(`Article backfill fetch failed: ${article.canonicalUrl}`);
      console.error(`[ingest] article backfill fetch failed: ${article.canonicalUrl}`, error);
    }
  }

  if (cleanText) {
    const excerpt = makeExcerpt(cleanText);
    const wordCount = countWords(cleanText) || null;
    const contentChanged = article.excerpt !== excerpt || article.wordCount !== wordCount;
    if (deps.db.updateArticleContent && contentChanged) {
      try {
        await operationWithRetry(() => deps.db.updateArticleContent!(article.id, { excerpt: excerpt || null, wordCount }));
      } catch (error) {
        contentUpdateFailed = true;
        errors.push(`Article content update failed: ${article.canonicalUrl}`);
        console.error(`[ingest] article content update failed: ${article.canonicalUrl}`, error);
      }
    }
  }

  if (needsSnapshot && snapshotBytes && article.publishedAt) {
    const key = snapshotKey({ topicId, articleId: article.id, publishedAt: article.publishedAt });
    try {
      await operationWithRetry(async () => {
        await deps.snapshotStore.put(key, snapshotBytes!);
        await deps.db.setArticleSnapshotKey(article.id, key);
      });
      snapshotWrites += 1;
    } catch (error) {
      snapshotFailures += 1;
      errors.push(`Snapshot backfill failed: ${article.canonicalUrl}`);
      console.error(`[ingest] snapshot backfill failed: ${article.canonicalUrl}`, error);
    }
  }

  if (needsEmbedding) {
    const embeddingText = cleanText || article.excerpt || "";
    if (embeddingText.trim()) {
      try {
        await operationWithRetry(async () => {
          const vec = await deps.embedder.embed(`${article.title}\n\n${makeExcerpt(embeddingText)}`);
          await deps.db.upsertEmbedding(article.id, vec, "text-embedding-3-small");
        });
        embedded += 1;
      } catch (error) {
        embeddingFailures += 1;
        errors.push(`Embedding backfill failed: ${article.canonicalUrl}`);
        console.error(`[ingest] embedding backfill failed: ${article.canonicalUrl}`, error);
      }
    }
  }

  const snapshotReady = !needsSnapshot || snapshotWrites > 0;
  const embeddingReady = !needsEmbedding || embedded > 0;
  return {
    complete: snapshotReady && embeddingReady && !contentUpdateFailed,
    articleFetchFailures,
    snapshotWrites,
    snapshotFailures,
    embeddingFailures,
    embedded,
    errors,
  };
}

type PendingEmbedding = {
  articleId: string;
  title: string;
  text: string;
  canonicalUrl: string;
};

type PendingArticleEnrichment = {
  articleId: string;
  topicId: string;
  canonicalUrl: string;
  title: string;
  publishedAt: Date;
  feedExcerpt: string;
};

type ArticleEnrichmentResult = {
  articleFetchFailures: number;
  articleContentUpdateFailures: number;
  snapshotWrites: number;
  snapshotFailures: number;
  embedding: PendingEmbedding | null;
  errors: string[];
};

async function enrichInsertedArticle(
  article: PendingArticleEnrichment,
  deps: IngestDeps,
): Promise<ArticleEnrichmentResult> {
  let cleanText = "";
  let snapshotBytes: Uint8Array | null = null;
  let articleFetchFailures = 0;
  let articleContentUpdateFailures = 0;
  let snapshotWrites = 0;
  let snapshotFailures = 0;
  const errors: string[] = [];

  try {
    const html = await deps.fetcher.fetchHtml(article.canonicalUrl);
    snapshotBytes = new TextEncoder().encode(html);
    cleanText = extractArticleText(html);
  } catch (error) {
    articleFetchFailures += 1;
    errors.push(`Article fetch failed: ${article.canonicalUrl}`);
    console.error(`[ingest] HTML fetch failed: ${article.canonicalUrl}`, error);
  }

  const excerpt = makeExcerpt(cleanText || article.feedExcerpt);
  const wordCount = cleanText ? countWords(cleanText) || null : null;
  let contentUpdateFailed = false;
  if (cleanText && deps.db.updateArticleContent && (article.feedExcerpt !== excerpt || wordCount !== null)) {
    try {
      await operationWithRetry(() => deps.db.updateArticleContent!(article.articleId, { excerpt: excerpt || null, wordCount }));
    } catch (error) {
      contentUpdateFailed = true;
      articleContentUpdateFailures += 1;
      errors.push(`Article content update failed: ${article.canonicalUrl}`);
      console.error(`[ingest] article content update failed: ${article.canonicalUrl}`, error);
    }
  }

  // Leave the article without a snapshot key when its content update failed.
  // The next bounded backfill will retry the complete enrichment instead of
  // considering a partially persisted article complete.
  if (!contentUpdateFailed && snapshotBytes && snapshotBytes.length > 0) {
    const key = snapshotKey({
      topicId: article.topicId,
      articleId: article.articleId,
      publishedAt: article.publishedAt,
    });
    try {
      await operationWithRetry(async () => {
        await deps.snapshotStore.put(key, snapshotBytes!);
        await deps.db.setArticleSnapshotKey(article.articleId, key);
      });
      snapshotWrites += 1;
    } catch (error) {
      snapshotFailures += 1;
      errors.push(`Snapshot failed: ${article.canonicalUrl}`);
      console.error(`[ingest] snapshot failed for ${article.canonicalUrl}`, error);
    }
  }

  return {
    articleFetchFailures,
    articleContentUpdateFailures,
    snapshotWrites,
    snapshotFailures,
    embedding: cleanText || excerpt
      ? {
          articleId: article.articleId,
          title: article.title,
          text: `${article.title}\n\n${excerpt}`,
          canonicalUrl: article.canonicalUrl,
        }
      : null,
    errors,
  };
}

type EmbeddingFlushResult = {
  embedded: number;
  failures: number;
  errors: string[];
};

function isEmbeddingVector(value: unknown): value is number[] {
  return Array.isArray(value)
    && value.length > 0
    && value.every((component) => typeof component === "number" && Number.isFinite(component));
}

/**
 * Batch fresh embeddings to keep a busy ingest cycle within provider and
 * Worker time budgets. If a batch is rejected, retry each article separately
 * so one malformed or oversized input cannot lose the rest of the batch.
 */
async function flushEmbeddings(
  pending: PendingEmbedding[],
  deps: IngestDeps,
): Promise<EmbeddingFlushResult> {
  if (deps.skipEmbeddings) {
    return pending.length > 0
      ? {
          embedded: 0,
          failures: pending.length,
          errors: ["Embeddings skipped: OPENAI_API_KEY is not configured"],
        }
      : { embedded: 0, failures: 0, errors: [] };
  }
  let embedded = 0;
  let failures = 0;
  const errors: string[] = [];

  for (let offset = 0; offset < pending.length; offset += EMBEDDING_BATCH_SIZE) {
    const batch = pending.slice(offset, offset + EMBEDDING_BATCH_SIZE);
    let vectors: number[][] | null = null;
    try {
      const result = await operationWithRetry(() => deps.embedder.embedBatch(
        batch.map((item) => item.text),
      ));
      if (result.length !== batch.length || result.some((vector) => !isEmbeddingVector(vector))) {
        throw new Error(`embedding batch returned ${result.length} vectors for ${batch.length} inputs`);
      }
      vectors = result;
    } catch (error) {
      // The single-item path below is intentionally the recovery path. Do not
      // mark the whole batch as lost until each item has had its own chance.
      console.warn(`[ingest] embedding batch failed; falling back to single items`, error);
    }

    if (vectors) {
      for (const [index, item] of batch.entries()) {
        try {
          await operationWithRetry(() => deps.db.upsertEmbedding(item.articleId, vectors![index]!, "text-embedding-3-small"));
          embedded += 1;
        } catch (error) {
          failures += 1;
          errors.push(`Embedding persistence failed: ${item.canonicalUrl}`);
          console.error(`[ingest] embedding persistence failed: ${item.canonicalUrl}`, error);
        }
      }
      continue;
    }

    for (const item of batch) {
      try {
        const vector = await operationWithRetry(() => deps.embedder.embed(item.text));
        if (!isEmbeddingVector(vector)) throw new Error("single embedding returned an invalid vector");
        await operationWithRetry(() => deps.db.upsertEmbedding(item.articleId, vector, "text-embedding-3-small"));
        embedded += 1;
      } catch (error) {
        failures += 1;
        errors.push(`Embedding failed: ${item.canonicalUrl}`);
        console.error(`[ingest] embedding failed: ${item.canonicalUrl}`, error);
      }
    }
  }

  return { embedded, failures, errors };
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
      await wait(retryDelayMs(attempt));
      continue;
    } finally {
      clearTimeout(timeout);
    }

    if (response.ok || response.status === 304) return response;
    const error = new Error(`fetch ${response.status} ${url}`);
    if (!isRetryableStatus(response.status) || attempt >= options.maxAttempts) throw error;
    lastError = error;
    await wait(retryDelayMs(attempt, response));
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
        accept: feedOptions.accept ?? "application/rss+xml, application/atom+xml, application/xml, text/xml, */*;q=0.1",
        "user-agent": feedOptions.userAgent ?? "news-bot/0.1 (+ingest)",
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
    async fetchJson(url, headers = {}, fetchOptions = {}) {
      const response = await requestWithRetry(
        impl,
        url,
        {
          headers: {
            accept: "application/json",
            "user-agent": "news-bot/0.1 (+ingest)",
            ...headers,
          },
        },
        {
          timeoutMs: fetchOptions.timeoutMs ?? requestOptions.timeoutMs,
          maxAttempts: fetchOptions.maxAttempts ?? requestOptions.maxAttempts,
        },
      );
      return response.json();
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
    async createOutlet({ name, domain, sourceKind = "publisher" }) {
      const inserted = await db
        .insert(schema.outlets)
        .values({ name, domain, sourceKind })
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
          outletId: schema.articles.outletId,
          publishedAt: schema.articles.publishedAt,
          snapshotKey: schema.articles.snapshotKey,
          excerpt: schema.articles.excerpt,
          wordCount: schema.articles.wordCount,
          dedupeOf: schema.articles.dedupeOf,
        })
        .from(schema.articles)
        .where(
          and(
            eq(schema.articles.topicId, topicId),
            gte(schema.articles.publishedAt, since),
          ),
        )
        .orderBy(desc(schema.articles.publishedAt))
        .limit(limit);
      const articleIds = rows.map((row) => row.id);
      const embeddingRows = articleIds.length
        ? await db
            .select({ articleId: schema.articleEmbeddings.articleId })
            .from(schema.articleEmbeddings)
            .where(inArray(schema.articleEmbeddings.articleId, articleIds))
        : [];
      const embeddedIds = new Set(embeddingRows.map((row) => row.articleId));
      return rows.map((row) => ({ ...row, hasEmbedding: embeddedIds.has(row.id) }));
    },
    async insertArticle(row) {
      const inserted = await db
        .insert(schema.articles)
        .values(row as typeof schema.articles.$inferInsert)
        .onConflictDoNothing({ target: [schema.articles.topicId, schema.articles.canonicalUrl] })
        .returning({ id: schema.articles.id });
      if (inserted[0]) return { id: inserted[0].id, inserted: true };
      const existing = await db
        .select({ id: schema.articles.id })
        .from(schema.articles)
        .where(and(
          eq(schema.articles.topicId, row.topicId),
          eq(schema.articles.canonicalUrl, row.canonicalUrl),
        ))
        .limit(1);
      return existing[0] ? { id: existing[0].id, inserted: false } : null;
    },
    async insertSyndication(row) {
      const inserted = await db
        .insert(schema.articles)
        .values(row as typeof schema.articles.$inferInsert)
        .onConflictDoNothing({ target: [schema.articles.topicId, schema.articles.canonicalUrl] })
        .returning({ id: schema.articles.id });
      return inserted[0] ? { id: inserted[0].id, inserted: true } : null;
    },
    async setArticleSnapshotKey(articleId, key) {
      await db
        .update(schema.articles)
        .set({ snapshotKey: key, fetchedAt: new Date() })
        .where(eq(schema.articles.id, articleId));
    },
    async updateArticleContent(articleId, content) {
      await db
        .update(schema.articles)
        .set({ ...content, fetchedAt: new Date() })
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
      // Embedding backfills change the evidence available to clustering and
      // briefing even when the article text itself was already present.
      await db
        .update(schema.articles)
        .set({ fetchedAt: new Date() })
        .where(eq(schema.articles.id, articleId));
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
  const knownNames: Record<string, string> = {
    "kyivindependent.com": "The Kyiv Independent",
    "ukrinform.net": "Ukrinform",
    "united24media.com": "United24 Media",
    "rfi.fr": "RFI",
    "independent.co.uk": "The Independent",
    "openai.com": "OpenAI",
    "deepmind.google": "Google DeepMind",
    "nature.com": "Nature",
    "e360.yale.edu": "Yale Environment 360",
    "insideclimatenews.org": "Inside Climate News",
    "grist.org": "Grist",
    "yaleclimateconnections.org": "Yale Climate Connections",
  };
  if (knownNames[domain]) return knownNames[domain];
  return domain
    .split(".")
    .filter(Boolean)
    .map((part) => part[0]?.toUpperCase() + part.slice(1))
    .join(".");
}

async function resolveOutlet(
  deps: IngestDeps,
  url: string,
  sourceKind: SourceKind = "publisher",
): Promise<{ outlet: OutletRecord; wasUnknown: boolean } | null> {
  const domain = domainOf(url);
  if (!domain) return null;

  const known = await deps.db.getOutletByDomain(domain);
  if (known) return { outlet: known, wasUnknown: false };
  if (!deps.db.createOutlet) return null;

  const created = await deps.db.createOutlet({
    domain,
    name: outletNameFromDomain(domain),
    sourceKind,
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
    backfillAttempts: 0,
    backfilled: 0,
    backfillFailures: 0,
    newsApiFetched: 0,
    newsApiNotModified: 0,
    newsApiFailures: 0,
    newsApiPartialFailures: 0,
    newsApiPagesFetched: 0,
    newsApiResultsTruncated: 0,
    articleFetchFailures: 0,
    articleContentUpdateFailures: 0,
    articleEnrichmentDeferred: 0,
    itemFailures: 0,
    unknownOutlets: 0,
    unresolvedOutlets: 0,
    snapshots: 0,
    snapshotFailures: 0,
    embeddingFailures: 0,
    durationMs,
  };
}

function isLikelyRecentSyndication(
  item: RssItem,
  existing: RecentArticleRecord,
  threshold: number,
): boolean {
  if (!existing.title || !isLikelySyndication(item.title, existing.title, threshold)) return false;
  // Legacy/test records may omit publication time; retain the old similarity
  // behavior for those records. Persisted rows always carry this guard so a
  // recurring headline several days later is not discarded as a wire copy.
  if (!existing.publishedAt) return true;
  return Math.abs(item.publishedAt.getTime() - existing.publishedAt.getTime()) <= SYNDICATION_TIME_WINDOW_MS;
}

/**
 * Apply the per-source work cap after relevance and freshness filtering.
 * Broad feeds often put unrelated headlines ahead of a topic-specific report;
 * capping first would silently reduce recall for that topic.
 */
export function selectFeedItems(
  items: RssItem[],
  source: RssSource,
  query: TopicQuery,
  now: Date,
): RssItem[] {
  const relevant = items.filter((item) => isEligibleFeedItem(item, source, query, now));
  const maxItems = source.maxItems;
  if (!maxItems || maxItems <= 0) return relevant;

  // Select the newest eligible items, then retain their source order for
  // deterministic syndication/dedupe handling.
  const retained = new Set(
    [...relevant]
      .sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime())
      .slice(0, Math.floor(maxItems)),
  );
  return items.filter((item) => retained.has(item));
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
      // Keep an explicit metadata lane authoritative even when the same URL
      // was also listed in the legacy rssFeeds array first.
      sourceKind: source.sourceKind ?? existing?.sourceKind,
      fallbackUrls: [...new Set([
        ...(existing?.fallbackUrls ?? []),
        ...(Array.isArray(source.fallbackUrls) ? source.fallbackUrls : []),
      ])].filter((url) => typeof url === "string" && /^https?:\/\//i.test(url) && url !== source.url),
      keywordFilter: source.keywordFilter ?? existing?.keywordFilter ?? true,
      fallbackKeywordFilter: source.fallbackKeywordFilter ?? existing?.fallbackKeywordFilter,
      fetchTimeoutMs: source.fetchTimeoutMs ?? existing?.fetchTimeoutMs,
      fetchMaxAttempts: source.fetchMaxAttempts ?? existing?.fetchMaxAttempts,
      accept: source.accept ?? existing?.accept,
      userAgent: source.userAgent ?? existing?.userAgent,
      maxItems: source.maxItems ?? existing?.maxItems ?? query.maxItemsPerFeed,
    });
  }
  const primaryUrls = new Set(byUrl.keys());
  return [...byUrl.values()].map((source) => ({
    ...source,
    sourceKind: source.sourceKind ?? "publisher",
    fallbackUrls: source.fallbackUrls?.filter((url) => !primaryUrls.has(url)),
  }));
}

function normalizeNewsApiSources(query: TopicQuery): NewsApiSource[] {
  const raw = Array.isArray(query.newsApi)
    ? query.newsApi
    : query.newsApi
      ? [query.newsApi]
      : [];
  return raw
    .filter((source): source is NewsApiSource => Boolean(source) && typeof source.query === "string")
    .map((source) => ({
      query: source.query.trim().slice(0, 500),
      language: source.language?.trim().slice(0, 2),
      domains: Array.isArray(source.domains)
        ? source.domains.filter((domain): domain is string => typeof domain === "string").slice(0, 20)
        : undefined,
      searchIn: Array.isArray(source.searchIn)
        ? source.searchIn.filter((field): field is "title" | "description" | "content" =>
          field === "title" || field === "description" || field === "content")
        : undefined,
      pageSize: source.pageSize,
      maxPages: source.maxPages,
      refreshIntervalMinutes: source.refreshIntervalMinutes,
      fetchTimeoutMs: source.fetchTimeoutMs,
      fetchMaxAttempts: source.fetchMaxAttempts,
    }))
    .filter((source) => source.query.length > 0);
}

type FeedLoadResult =
  | { source: RssSource; filterSource: RssSource; status: "ok"; items: RssItem[]; cache: FeedCacheRecord }
  | { source: RssSource; status: "not_modified"; items: [] }
  | { source: RssSource; status: "failed"; items: []; error: string };

type SingleFeedLoadResult =
  | { status: "ok"; items: RssItem[]; cache: FeedCacheRecord }
  | { status: "not_modified"; items: [] }
  | { status: "failed"; error: string };

async function mapWithConcurrency<T, R>(
  values: T[],
  concurrency: number,
  operation: (value: T) => Promise<R>,
): Promise<R[]> {
  const output = new Array<R>(values.length);
  let nextIndex = 0;
  const workerCount = Math.min(Math.max(1, Math.floor(concurrency)), values.length);

  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (true) {
        const index = nextIndex;
        nextIndex += 1;
        if (index >= values.length) return;
        output[index] = await operation(values[index]!);
      }
    }),
  );

  return output;
}

function looksLikeFeedDocument(body: string): boolean {
  // A surprising number of retired feeds return a 200 HTML landing page.
  // Treat that as a source failure so a fallback can be tried and monitors do
  // not report a dead source as healthy.
  return /<(?:rss|feed|rdf:RDF)(?:\s|>)/i.test(body);
}

async function loadSingleFeed(
  feedUrl: string,
  source: RssSource,
  deps: IngestDeps,
  now: Date,
): Promise<SingleFeedLoadResult> {
  let cached: FeedCacheRecord | null = null;
  if (deps.db.getFeedCache) {
    try {
      cached = await deps.db.getFeedCache(feedUrl);
    } catch (err) {
      // A cache read is an optimization, not a prerequisite for collecting a
      // usable feed. Continue without validators and retain the error in logs.
      console.error(`[ingest] feed cache read failed: ${feedUrl}`, err);
    }
  }
  let feed: FeedFetchResult;

  try {
    if (deps.fetcher.fetchFeed) {
      feed = await deps.fetcher.fetchFeed(
        feedUrl,
        cached ? { etag: cached.etag, lastModified: cached.lastModified } : undefined,
        source.fetchTimeoutMs || source.fetchMaxAttempts || source.accept || source.userAgent
          ? {
              timeoutMs: source.fetchTimeoutMs,
              maxAttempts: source.fetchMaxAttempts,
              accept: source.accept,
              userAgent: source.userAgent,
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
    const message = err instanceof Error ? err.message.slice(0, 500) : String(err).slice(0, 500);
    await updateFeedCache(deps, {
      feedUrl,
      etag: cached?.etag ?? null,
      lastModified: cached?.lastModified ?? null,
      checkedAt: now,
      lastStatus: null,
      lastError: message,
    });
    console.error(`[ingest] RSS fetch failed: ${feedUrl}`, err);
    return { status: "failed", error: `RSS fetch failed: ${feedUrl}` };
  }

  const cache = {
    feedUrl,
    etag: feed.etag ?? cached?.etag ?? null,
    lastModified: feed.lastModified ?? cached?.lastModified ?? null,
    checkedAt: now,
    lastStatus: feed.status,
    lastError: null,
  } satisfies FeedCacheRecord;

  // A 304 means there are no source items to persist in this cycle, so it is
  // safe to commit the validator immediately. A fresh 200 is committed only
  // after item processing succeeds; otherwise the next cycle must replay it.
  if (feed.status === 304) {
    await updateFeedCache(deps, cache);
    return { status: "not_modified", items: [] };
  }
  if (feed.status < 200 || feed.status >= 300 || feed.body === null) {
    const error = `Unexpected feed response ${feed.status}: ${feedUrl}`;
    await updateFeedCache(deps, {
      feedUrl,
      etag: feed.etag ?? cached?.etag ?? null,
      lastModified: feed.lastModified ?? cached?.lastModified ?? null,
      checkedAt: now,
      lastStatus: feed.status,
      lastError: error,
    });
    return { status: "failed", error };
  }

  try {
    if (!looksLikeFeedDocument(feed.body)) {
      throw new Error("Response was not an RSS, Atom, or RSS 1.0 document");
    }
    const parsedItems = parseRssFeed(feed.body);
    // Bound parser work by recency, but preserve the publisher's item order
    // for processing. Dedupe semantics should not change merely because a
    // feed's entries arrive newest-first or oldest-first.
    const retainedIndexes = new Set(
      parsedItems
        .map((item, index) => ({ item, index }))
        .sort((a, b) => b.item.publishedAt.getTime() - a.item.publishedAt.getTime())
        .slice(0, MAX_PARSED_FEED_ITEMS)
        .map(({ index }) => index),
    );
    const items = parsedItems.filter((_, index) => retainedIndexes.has(index));
    if (items.length === 0 && source.fallbackUrls?.length) {
      throw new Error("Feed contained no parseable dated items");
    }
    return {
      status: "ok",
      items,
      cache,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message.slice(0, 500) : String(err).slice(0, 500);
    await updateFeedCache(deps, {
      feedUrl,
      // The response was not parseable, so its validators cannot be trusted:
      // retaining them could turn the next retry into a 304 and bypass the
      // configured fallback chain permanently.
      etag: null,
      lastModified: null,
      checkedAt: now,
      lastStatus: feed.status,
      lastError: message,
    });
    console.error(`[ingest] RSS parse failed: ${feedUrl}`, err);
    return { status: "failed", error: `RSS parse failed: ${feedUrl}` };
  }
}

async function loadFeed(
  source: RssSource,
  deps: IngestDeps,
  now: Date,
  query: TopicQuery,
): Promise<FeedLoadResult> {
  const urls = [...new Set([source.url, ...(source.fallbackUrls ?? [])])];
  const failures: string[] = [];
  let sawNotModified = false;
  let lastSuccessful: { items: RssItem[]; cache: FeedCacheRecord; filterSource: RssSource } | null = null;

  for (const feedUrl of urls) {
    const result = await loadSingleFeed(feedUrl, source, deps, now);
    if (result.status === "ok") {
      const filterSource = feedUrl === source.url || source.fallbackKeywordFilter === undefined
        ? source
        : { ...source, keywordFilter: source.fallbackKeywordFilter };
      lastSuccessful = { ...result, filterSource };
      // Do not let a valid but stale/irrelevant primary feed mask a fallback
      // that currently carries topic evidence. The final fallback is still
      // accepted when it has no eligible items, preserving normal cache
      // behavior without an unbounded retry chain.
      if (
        feedUrl !== urls[urls.length - 1]
        && selectFeedItems(result.items, filterSource, query, now).length === 0
      ) {
        // No selected items can fail persistence, so this response can be
        // acknowledged immediately even though a later fallback will supply
        // the current topic evidence. Without this commit, a quiet primary
        // would be downloaded in full on every cron cycle instead of becoming
        // a cheap conditional request.
        await updateFeedCache(deps, result.cache);
        continue;
      }
      return { source, filterSource, status: "ok", items: result.items, cache: result.cache };
    }
    if (result.status === "not_modified") {
      // A conditional 304 only says that this URL is unchanged. Its unchanged
      // contents may still be stale or irrelevant to the topic, so continue
      // through an explicitly configured fallback lane before declaring that
      // the source has no new evidence.
      sawNotModified = true;
      continue;
    }
    failures.push(result.error);
  }

  if (sawNotModified) return { source, status: "not_modified", items: [] };
  if (lastSuccessful) {
    // A healthy primary with no eligible entries is still a usable source when
    // every fallback is unavailable. Preserve that evidence state and avoid
    // turning an optional fallback outage into a false primary failure.
    return {
      source,
      filterSource: lastSuccessful.filterSource,
      status: "ok",
      items: lastSuccessful.items,
      cache: lastSuccessful.cache,
    };
  }
  return {
    source,
    status: "failed",
    items: [],
    error: failures.join("; ").slice(0, 1_000) || `RSS fetch failed: ${source.url}`,
  };
}

const NEWS_API_ENDPOINT = "https://newsapi.org/v2/everything";

function newsApiRequestUrl(
  source: NewsApiSource,
  query: TopicQuery,
  now: Date,
  page = 1,
): string {
  const url = new URL(NEWS_API_ENDPOINT);
  url.searchParams.set("q", source.query.slice(0, 500));
  const maxAgeHours = query.maxAgeHours ?? 7 * 24;
  if (maxAgeHours > 0) {
    url.searchParams.set(
      "from",
      new Date(now.getTime() - maxAgeHours * 60 * 60 * 1_000).toISOString(),
    );
  }
  url.searchParams.set("to", now.toISOString());
  url.searchParams.set("sortBy", "publishedAt");
  url.searchParams.set("pageSize", String(Math.min(100, Math.max(1, Math.floor(source.pageSize ?? 100)))));
  url.searchParams.set("page", String(Math.max(1, Math.floor(page))));
  if (source.language) url.searchParams.set("language", source.language);
  if (source.domains?.length) url.searchParams.set("domains", source.domains.join(","));
  if (source.searchIn?.length) url.searchParams.set("searchIn", source.searchIn.join(","));
  return url.toString();
}

function parseNewsApiDate(value: unknown): Date | null {
  if (typeof value !== "string") return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
}

type ParsedNewsApiPage = {
  items: RssItem[];
  totalResults: number | null;
};

function parseNewsApiPage(payload: unknown): ParsedNewsApiPage {
  if (!payload || typeof payload !== "object") {
    throw new Error("News API returned a non-object response");
  }
  const body = payload as {
    status?: unknown;
    code?: unknown;
    message?: unknown;
    totalResults?: unknown;
    articles?: unknown;
  };
  if (body.status !== "ok") {
    const code = typeof body.code === "string" ? body.code : "unknown_error";
    const message = typeof body.message === "string" ? body.message.slice(0, 300) : "request failed";
    throw new Error(`News API ${code}: ${message}`);
  }
  if (!Array.isArray(body.articles)) {
    throw new Error("News API response did not contain an articles array");
  }

  const items = body.articles.flatMap((candidate): RssItem[] => {
    if (!candidate || typeof candidate !== "object") return [];
    const article = candidate as Record<string, unknown>;
    const url = typeof article.url === "string" ? article.url.trim() : "";
    const title = typeof article.title === "string" ? article.title.trim() : "";
    const publishedAt = parseNewsApiDate(article.publishedAt);
    if (!/^https?:\/\//i.test(url) || !title || title === "[Removed]" || !publishedAt) return [];
    const description = [article.description, article.content]
      .find((value): value is string => typeof value === "string" && value.trim().length > 0)
      ?.trim() ?? null;
    return [{
      guid: url,
      url,
      title,
      author: typeof article.author === "string" ? article.author.trim() || null : null,
      publishedAt,
      excerpt: description,
      categories: [],
    }];
  });
  const totalResults = typeof body.totalResults === "number" && Number.isFinite(body.totalResults)
    ? Math.max(items.length, Math.floor(body.totalResults))
    : null;
  return { items, totalResults };
}

type NewsApiLoadResult =
  | { status: "ok"; items: RssItem[]; pagesFetched: number; truncated: boolean; cache: FeedCacheRecord }
  | { status: "not_modified"; items: []; pagesFetched: number; truncated: false }
  | { status: "partial"; items: RssItem[]; pagesFetched: number; truncated: boolean; reason: "page_failure" | "truncated"; error: string; cache?: FeedCacheRecord }
  | { status: "failed"; items: []; pagesFetched: number; truncated: false; error: string };

const DEFAULT_NEWS_API_REFRESH_INTERVAL_MINUTES = 30;

function newsApiCacheKey(source: NewsApiSource, query: TopicQuery): string {
  return [
    "newsapi",
    source.query,
    source.language ?? "",
    source.domains?.join(",") ?? "",
    source.searchIn?.join(",") ?? "",
    source.pageSize ?? "",
    source.maxPages ?? "",
    query.maxAgeHours ?? 7 * 24,
  ].join("|").slice(0, 1_000);
}

async function loadNewsApi(
  source: NewsApiSource,
  query: TopicQuery,
  deps: IngestDeps,
  now: Date,
): Promise<NewsApiLoadResult> {
  const apiKey = deps.newsApiKey?.trim();
  if (!apiKey) {
    return { status: "failed", items: [], pagesFetched: 0, truncated: false, error: "News API key is not configured" };
  }
  if (!deps.fetcher.fetchJson) {
    return { status: "failed", items: [], pagesFetched: 0, truncated: false, error: "Fetcher does not support JSON discovery" };
  }

  const refreshIntervalMinutes = source.refreshIntervalMinutes === undefined
    ? DEFAULT_NEWS_API_REFRESH_INTERVAL_MINUTES
    : typeof source.refreshIntervalMinutes === "number" && Number.isFinite(source.refreshIntervalMinutes)
      ? Math.max(0, Math.floor(source.refreshIntervalMinutes))
      : DEFAULT_NEWS_API_REFRESH_INTERVAL_MINUTES;
  const pageSize = typeof source.pageSize === "number" && Number.isFinite(source.pageSize)
    ? Math.min(100, Math.max(1, Math.floor(source.pageSize)))
    : 100;
  const maxPages = typeof source.maxPages === "number" && Number.isFinite(source.maxPages)
    ? Math.min(MAX_NEWS_API_PAGES, Math.max(1, Math.floor(source.maxPages)))
    : DEFAULT_NEWS_API_MAX_PAGES;
  const cacheKey = newsApiCacheKey(source, query);
  if (refreshIntervalMinutes > 0 && deps.db.getFeedCache) {
    try {
      const cached = await deps.db.getFeedCache(cacheKey);
      if (
        cached?.lastStatus === 200 &&
        !cached.lastError &&
        now.getTime() - cached.checkedAt.getTime() < refreshIntervalMinutes * 60 * 1_000
      ) {
    return { status: "not_modified", items: [], pagesFetched: 0, truncated: false };
      }
    } catch (error) {
      // Discovery caching is an optimization; a cache read failure must not
      // suppress a fresh API request.
      console.error(`[ingest] News API cache read failed: ${cacheKey}`, error);
    }
  }

  try {
    const requestPage = async (page: number): Promise<ParsedNewsApiPage> => {
      const payload = await deps.fetcher.fetchJson!(
        newsApiRequestUrl({ ...source, pageSize }, query, now, page),
        { "x-api-key": apiKey },
        {
          timeoutMs: source.fetchTimeoutMs,
          maxAttempts: source.fetchMaxAttempts,
        },
      );
      return parseNewsApiPage(payload);
    };
    const firstPage = await requestPage(1);
    const items = [...firstPage.items];
    let pagesFetched = 1;
    const availablePages = firstPage.totalResults === null
      ? 1
      : Math.max(1, Math.ceil(firstPage.totalResults / pageSize));
    const pagesToFetch = Math.min(maxPages, availablePages);
    const truncated = availablePages > maxPages;

    for (let page = 2; page <= pagesToFetch; page += 1) {
      try {
        const nextPage = await requestPage(page);
        items.push(...nextPage.items);
        pagesFetched += 1;
      } catch (pageError) {
        const message = pageError instanceof Error ? pageError.message.slice(0, 500) : String(pageError).slice(0, 500);
        await updateFeedCache(deps, {
          feedUrl: cacheKey,
          etag: null,
          lastModified: null,
          checkedAt: now,
          lastStatus: null,
          lastError: `page ${page} failed: ${message}`,
        });
        return {
          status: "partial",
          items,
          pagesFetched,
          truncated,
          reason: "page_failure",
          error: `News API page ${page} failed: ${message}`,
        };
      }
    }

    const cache = {
      feedUrl: cacheKey,
      etag: null,
      lastModified: null,
      checkedAt: now,
      lastStatus: 200,
      lastError: null,
    } satisfies FeedCacheRecord;
    if (truncated) {
      return {
        status: "partial",
        items,
        pagesFetched,
        truncated: true,
        reason: "truncated",
        error: `News API results capped at ${maxPages * pageSize} of ${firstPage.totalResults} available results`,
        cache,
      };
    }
    return { status: "ok", items, pagesFetched, truncated: false, cache };
  } catch (error) {
    const message = error instanceof Error ? error.message.slice(0, 500) : String(error).slice(0, 500);
    await updateFeedCache(deps, {
      feedUrl: cacheKey,
      etag: null,
      lastModified: null,
      checkedAt: now,
      lastStatus: null,
      lastError: message,
    });
    console.error("[ingest] News API discovery failed", error);
    return { status: "failed", items: [], pagesFetched: 0, truncated: false, error: `News API discovery failed: ${message}` };
  }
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
  let backfillAttempts = 0;
  let backfilled = 0;
  let backfillFailures = 0;
  let newsApiFetched = 0;
  let newsApiNotModified = 0;
  let newsApiFailures = 0;
  let newsApiPartialFailures = 0;
  let newsApiPagesFetched = 0;
  let newsApiResultsTruncated = 0;
  let articleFetchFailures = 0;
  let articleContentUpdateFailures = 0;
  let articleEnrichmentDeferred = 0;
  let itemFailures = 0;
  let unknownOutlets = 0;
  let unresolvedOutlets = 0;
  let snapshots = 0;
  let snapshotFailures = 0;
  let embeddingFailures = 0;
  const errors: string[] = [];
  const pendingEmbeddings: PendingEmbedding[] = [];
  const pendingEnrichments: PendingArticleEnrichment[] = [];

  const recent = await deps.db.listRecentArticles(
    topic.id,
    new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000),
    500,
  );

  // Repair incomplete rows before processing this cycle's feed items. This
  // also runs when every feed returns 304, so a transient article/R2/provider
  // failure is not hidden behind exact-URL dedupe forever.
  const backfillCandidates = selectBackfillCandidates(recent, MAX_BACKFILL_ARTICLES, !deps.skipEmbeddings);
  backfillAttempts = backfillCandidates.length;
  const backfillResults = await mapWithConcurrency(
    backfillCandidates,
    Math.min(4, deps.feedConcurrency ?? 4),
    (article) => backfillArticle(article, topic.id, deps),
  );
  for (const result of backfillResults) {
    if (result.complete) backfilled += 1;
    else backfillFailures += 1;
    articleFetchFailures += result.articleFetchFailures;
    snapshots += result.snapshotWrites;
    snapshotFailures += result.snapshotFailures;
    embedded += result.embedded;
    embeddingFailures += result.embeddingFailures;
    errors.push(...result.errors);
  }

  feedsFetched = feeds.length;
  const feedLoads = await mapWithConcurrency(
    feeds,
    deps.feedConcurrency ?? 4,
    (source) => loadFeed(source, deps, now, query),
  );

  const newsApiSources = deps.newsApiKey?.trim() ? normalizeNewsApiSources(query) : [];
  const newsApiLoads = await mapWithConcurrency(
    newsApiSources,
    Math.min(2, deps.feedConcurrency ?? 4),
    (source) => loadNewsApi(source, query, deps, now),
  );

  const itemBatches: Array<{ source: RssSource; items: RssItem[]; fetchedCount: number; cache?: FeedCacheRecord }> = [];
  const sourcesNeedingReplay = new Set<string>();
  for (const loaded of feedLoads) {
    if (loaded.status === "failed") {
      feedFailures += 1;
      errors.push(loaded.error);
      continue;
    }
    if (loaded.status === "not_modified") {
      feedsNotModified += 1;
      continue;
    }

    itemBatches.push({
      source: loaded.filterSource,
      items: selectFeedItems(loaded.items, loaded.filterSource, query, now),
      fetchedCount: loaded.items.length,
      cache: loaded.cache,
    });
  }

  for (const [index, loaded] of newsApiLoads.entries()) {
    if (loaded.status === "failed") {
      newsApiFailures += 1;
      errors.push(loaded.error);
      continue;
    }
    if (loaded.status === "not_modified") {
      newsApiNotModified += 1;
      continue;
    }
    newsApiPagesFetched += loaded.pagesFetched;
    if (loaded.truncated) newsApiResultsTruncated += 1;
    if (loaded.status === "partial" && loaded.reason === "page_failure") {
      newsApiPartialFailures += 1;
    }
    if (loaded.status === "partial") errors.push(loaded.error);
    newsApiFetched += loaded.items.length;
    itemBatches.push({
      source: {
        url: `${NEWS_API_ENDPOINT}#${index + 1}`,
        keywordFilter: false,
        maxItems: loaded.items.length,
      },
      items: loaded.items,
      fetchedCount: loaded.items.length,
      cache: loaded.cache,
    });
  }

  for (const batch of itemBatches) {
    const source = batch.source;

    // `fetched` is the raw source-response count. Relevance and per-source
    // caps affect the work below, while inserted/deduped show durable
    // outcomes.
    fetched += batch.fetchedCount;
    for (const item of batch.items) {
      try {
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
          (r) => isLikelyRecentSyndication(item, r, threshold),
        );
        if (nearDuplicate) {
          const resolved = await resolveOutlet(deps, item.url, source.sourceKind ?? "publisher");
          if (!resolved) {
            unresolvedOutlets += 1;
            if (batch.cache) sourcesNeedingReplay.add(batch.cache.feedUrl);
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
          if (!created) {
            throw new Error("Syndication insert returned no durable record");
          }
          if (created.inserted) {
            deduped += 1;
            // Keep same-run syndications in the comparison set so a story
            // repeated by several feeds is not repeatedly reclassified as new.
            recent.push({ id: created.id, title: item.title, canonicalUrl: canonical, publishedAt: item.publishedAt });
          }
          continue;
        }

        // Fresh article — reserve the headline before attempting publisher
        // enrichment. This keeps collection durable when HTML is slow or
        // unavailable; the bounded enrichment pass below can be retried by
        // the next cycle's backfill.
        const resolved = await resolveOutlet(deps, item.url, source.sourceKind ?? "publisher");
        if (!resolved) {
          unresolvedOutlets += 1;
          if (batch.cache) sourcesNeedingReplay.add(batch.cache.feedUrl);
          continue;
        }
        if (resolved.wasUnknown) unknownOutlets += 1;

        const feedExcerpt = item.excerpt ? makeExcerpt(stripHtml(item.excerpt)) : "";
        const created = await deps.db.insertArticle({
          topicId: topic.id,
          outletId: resolved.outlet.id,
          canonicalUrl: canonical,
          title: item.title,
          author: item.author,
          publishedAt: item.publishedAt,
          wordCount: null,
          snapshotKey: null,
          excerpt: feedExcerpt || null,
          dedupeOf: null,
        });
        if (!created) {
          throw new Error("Article insert returned no durable record");
        }
        if (!created.inserted) {
          deduped += 1;
          continue;
        }

        inserted += 1;
        pendingEnrichments.push({
          articleId: created.id,
          topicId: topic.id,
          canonicalUrl: canonical,
          title: item.title,
          publishedAt: item.publishedAt,
          feedExcerpt,
        });
        recent.push({ id: created.id, title: item.title, canonicalUrl: canonical, publishedAt: item.publishedAt });
      } catch (err) {
        itemFailures += 1;
        if (batch.cache) sourcesNeedingReplay.add(batch.cache.feedUrl);
        const canonical = canonicalizeUrl(item.url) ?? item.url;
        errors.push(`Article item failed: ${canonical}`);
        console.error(`[ingest] item processing failed: ${canonical}`, err);
      }
    }
  }

  // HTML enrichment is deliberately separate from ordered headline
  // reservation. A slow publisher therefore consumes only one bounded worker
  // rather than blocking every later feed item from becoming durable. Keep a
  // per-cycle budget as well: the remaining rows are already durable and will
  // be selected by the next cycle's snapshot-null backfill queue.
  const enrichmentsToRun = pendingEnrichments
    .sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime() || a.articleId.localeCompare(b.articleId))
    .slice(0, MAX_FRESH_ARTICLE_ENRICHMENTS);
  articleEnrichmentDeferred = pendingEnrichments.length - enrichmentsToRun.length;
  const enrichmentResults = await mapWithConcurrency(
    enrichmentsToRun,
    Math.min(4, deps.feedConcurrency ?? 4),
    (article) => enrichInsertedArticle(article, deps),
  );
  for (const result of enrichmentResults) {
    articleFetchFailures += result.articleFetchFailures;
    articleContentUpdateFailures += result.articleContentUpdateFailures;
    snapshots += result.snapshotWrites;
    snapshotFailures += result.snapshotFailures;
    if (result.embedding) pendingEmbeddings.push(result.embedding);
    errors.push(...result.errors);
  }

  // Do not acknowledge a fresh source response until every candidate has had
  // a durable outcome. Otherwise a successful HTTP response followed by one
  // failed insert can turn the next cycle into a 304 and lose that item.
  for (const batch of itemBatches) {
    if (!batch.cache) continue;
    await updateFeedCache(deps, sourcesNeedingReplay.has(batch.cache.feedUrl)
      ? {
          ...batch.cache,
          etag: null,
          lastModified: null,
          lastStatus: null,
          lastError: "item processing incomplete; replay required",
        }
      : batch.cache);
  }

  const embeddingResult = await flushEmbeddings(pendingEmbeddings, deps);
  embedded += embeddingResult.embedded;
  embeddingFailures += embeddingResult.failures;
  errors.push(...embeddingResult.errors);

  const failureCount = feedFailures + newsApiFailures + newsApiPartialFailures + newsApiResultsTruncated + backfillFailures + articleFetchFailures + articleContentUpdateFailures + articleEnrichmentDeferred + itemFailures + unresolvedOutlets + snapshotFailures + embeddingFailures;
  const configuredSources = feeds.length + newsApiSources.length;
  const failedSources = feedFailures + newsApiFailures;
  return {
    topicSlug: topic.slug,
    status: configuredSources > 0 && failedSources === configuredSources
      ? "failed"
      : failureCount > 0
        ? "partial"
        : "ok",
    errors: errors.slice(0, 20),
    fetched,
    inserted,
    deduped,
    embedded,
    feedsFetched,
    feedsNotModified,
    feedFailures,
    backfillAttempts,
    backfilled,
    backfillFailures,
    newsApiFetched,
    newsApiNotModified,
    newsApiFailures,
    newsApiPartialFailures,
    newsApiPagesFetched,
    newsApiResultsTruncated,
    articleFetchFailures,
    articleContentUpdateFailures,
    articleEnrichmentDeferred,
    itemFailures,
    unknownOutlets,
    unresolvedOutlets,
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
