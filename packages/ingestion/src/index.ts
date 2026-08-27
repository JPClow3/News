import { and, eq, gte, sql } from "drizzle-orm";
import { canonicalizeUrl, isLikelySyndication, DEFAULT_TITLE_SIMILARITY } from "./dedupe";
import { countWords, makeExcerpt, stripHtml } from "./html";
import { parseRssFeed, type RssItem } from "./rss";
import { snapshotKey, type SnapshotStore } from "./snapshot";
import type { Embedder } from "./embeddings";
import type { Database } from "@news/db";
import * as schema from "@news/db/schema";

/* ── Public types ───────────────────────────────────────────────── */

export type HttpFetch = (url: string, init?: RequestInit) => Promise<Response>;

export type Fetcher = {
  fetchText(url: string): Promise<string>;
  fetchHtml(url: string): Promise<string>;
};

export type TopicQuery = {
  rssFeeds?: string[];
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
  wordCount: number | null;
  dedupeOf: string | null;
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
  insertArticle(row: Omit<ArticleRecord, "id">): Promise<string | null>;
  insertSyndication(
    row: Omit<ArticleRecord, "id" | "snapshotKey" | "wordCount">,
  ): Promise<string | null>;
  setArticleSnapshotKey(articleId: string, snapshotKey: string): Promise<void>;
  upsertEmbedding(articleId: string, embedding: number[], model: string): Promise<void>;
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
  fetched: number;
  inserted: number;
  deduped: number;
  embedded: number;
  durationMs: number;
};

/* ── Default fetcher ────────────────────────────────────────────── */

export function createDefaultFetcher(impl: HttpFetch = fetch): Fetcher {
  return {
    async fetchText(url) {
      const res = await impl(url, { headers: { "user-agent": "news-bot/0.1 (+ingest)" } });
      if (!res.ok) throw new Error(`fetchText ${res.status} ${url}`);
      return res.text();
    },
    async fetchHtml(url) {
      const res = await impl(url, {
        headers: { "user-agent": "news-bot/0.1 (+ingest)", accept: "text/html" },
      });
      if (!res.ok) throw new Error(`fetchHtml ${res.status} ${url}`);
      return res.text();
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
      if (inserted[0]) return inserted[0].id;
      const existing = await db
        .select({ id: schema.articles.id })
        .from(schema.articles)
        .where(eq(schema.articles.canonicalUrl, row.canonicalUrl))
        .limit(1);
      return existing[0]?.id ?? null;
    },
    async insertSyndication(row) {
      const inserted = await db
        .insert(schema.articles)
        .values(row as typeof schema.articles.$inferInsert)
        .onConflictDoNothing({ target: schema.articles.canonicalUrl })
        .returning({ id: schema.articles.id });
      return inserted[0]?.id ?? null;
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
  };
}

/* ── Helpers ────────────────────────────────────────────────────── */

function domainOf(url: string): string | null {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

function matchesQuery(item: RssItem, query: TopicQuery): boolean {
  const keywords = query.keywords ?? [];
  if (keywords.length === 0) return true;
  const haystack = `${item.title}\n${item.excerpt ?? ""}`.toLowerCase();
  return keywords.some((k) => haystack.includes(k.toLowerCase()));
}

/* ── Per-topic ingest ───────────────────────────────────────────── */

export async function runIngestForTopic(
  topic: { id: string; slug: string; query: Record<string, unknown> },
  deps: IngestDeps,
): Promise<IngestResult> {
  const start = Date.now();
  const now = deps.now?.() ?? new Date();
  const query = (topic.query ?? {}) as TopicQuery;
  const feeds = query.rssFeeds ?? [];
  const threshold = deps.titleSimilarityThreshold ?? DEFAULT_TITLE_SIMILARITY;

  let fetched = 0;
  let inserted = 0;
  let deduped = 0;
  let embedded = 0;

  for (const feedUrl of feeds) {
    let items: RssItem[] = [];
    try {
      const xml = await deps.fetcher.fetchText(feedUrl);
      items = parseRssFeed(xml);
    } catch (err) {
      console.error(`[ingest] RSS fetch failed: ${feedUrl}`, err);
      continue;
    }

    const recent = await deps.db.listRecentArticles(
      topic.id,
      new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000),
      500,
    );

    for (const item of items) {
      fetched += 1;
      if (!matchesQuery(item, query)) continue;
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
        const outlet = await deps.db.getOutletByDomain(domainOf(item.url) ?? "");
        if (!outlet) continue;
        const created = await deps.db.insertSyndication({
          topicId: topic.id,
          outletId: outlet.id,
          canonicalUrl: canonical,
          title: item.title,
          author: item.author,
          publishedAt: item.publishedAt,
          dedupeOf: nearDuplicate.id,
        });
        if (created) deduped += 1;
        continue;
      }

      // Fresh article — insert + snapshot + embed.
      const outlet = await deps.db.getOutletByDomain(domainOf(item.url) ?? "");
      if (!outlet) continue;

      let cleanText = "";
      let snapshotBytes: Uint8Array | null = null;
      try {
        const html = await deps.fetcher.fetchHtml(canonical);
        snapshotBytes = new TextEncoder().encode(html);
        cleanText = stripHtml(html);
      } catch (err) {
        console.error(`[ingest] HTML fetch failed: ${canonical}`, err);
      }

      const excerpt = makeExcerpt(cleanText);
      const wordCount = countWords(cleanText) || null;

      const articleId = await deps.db.insertArticle({
        topicId: topic.id,
        outletId: outlet.id,
        canonicalUrl: canonical,
        title: item.title,
        author: item.author,
        publishedAt: item.publishedAt,
        wordCount,
        snapshotKey: null,
        dedupeOf: null,
      });
      if (!articleId) continue;

      if (snapshotBytes && snapshotBytes.length > 0) {
        const key = snapshotKey({
          topicId: topic.id,
          articleId,
          publishedAt: item.publishedAt,
        });
        await deps.snapshotStore.put(key, snapshotBytes);
        await deps.db.setArticleSnapshotKey(articleId, key);
      }

      inserted += 1;

      if (cleanText) {
        try {
          const vec = await deps.embedder.embed(`${item.title}\n\n${excerpt}`);
          await deps.db.upsertEmbedding(articleId, vec, "text-embedding-3-small");
          embedded += 1;
        } catch (err) {
          console.error(`[ingest] embed failed for ${canonical}`, err);
        }
      }

      recent.push({ id: articleId, title: item.title, canonicalUrl: canonical });
    }
  }

  return {
    topicSlug: topic.slug,
    fetched,
    inserted,
    deduped,
    embedded,
    durationMs: Date.now() - start,
  };
}

export async function runIngestForAllTopics(deps: IngestDeps): Promise<IngestResult[]> {
  const topics = await deps.db.listActiveTopics();
  const out: IngestResult[] = [];
  for (const topic of topics) {
    try {
      out.push(await runIngestForTopic(topic, deps));
    } catch (err) {
      console.error(`[ingest] topic ${topic.slug} failed`, err);
      out.push({
        topicSlug: topic.slug,
        fetched: 0,
        inserted: 0,
        deduped: 0,
        embedded: 0,
        durationMs: 0,
      });
    }
  }
  return out;
}

export { sql };
