import { describe, expect, it } from "vitest";
import { InMemorySnapshotStore } from "./snapshot";
import { createStubEmbedder } from "./embeddings";
import {
  runIngestForAllTopics,
  runIngestForTopic,
  type FeedCacheRecord,
  type IngestDatabase,
  type OutletRecord,
  type TopicRecord,
} from "./index";

/* ── In-memory fake database ────────────────────────────────────── */

type State = {
  outlets: OutletRecord[];
  topics: TopicRecord[];
  articles: Array<{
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
  }>;
  embeddings: Array<{ articleId: string; embedding: number[]; model: string }>;
  feedCache: Map<string, FeedCacheRecord>;
  ingestRuns: Array<{
    id: string;
    topicId: string;
    startedAt: Date;
    finishedAt: Date | null;
    status: "running" | "ok" | "partial" | "failed";
    metrics: Record<string, number>;
    errors: string[];
  }>;
};

function makeFakeDb(seed: {
  outlets?: OutletRecord[];
  topics?: TopicRecord[];
} = {}): IngestDatabase & { state: State; counters: { inserted: number; embedded: number; snapshotsWritten: number } } {
  const state: State = {
    outlets: seed.outlets ?? [
      { id: "outlet-reuters", name: "Reuters", domain: "reuters.com", baselineLean: -8, baselineSource: "allsides-2026-01", baselineConfidence: 88 },
      { id: "outlet-ap", name: "Associated Press", domain: "apnews.com", baselineLean: -3, baselineSource: "allsides-2026-01", baselineConfidence: 90 },
      { id: "outlet-bbc", name: "BBC News", domain: "bbc.com", baselineLean: -15, baselineSource: "allsides-2026-01", baselineConfidence: 80 },
    ],
    topics: seed.topics ?? [],
    articles: [],
    embeddings: [],
    feedCache: new Map(),
    ingestRuns: [],
  };
  const counters = { inserted: 0, embedded: 0, snapshotsWritten: 0 };
  let nextId = 1;

  return {
    state,
    counters,
    async listActiveTopics() {
      return state.topics.filter((t) => t.status === "active");
    },
    async getOutletByDomain(domain) {
      return state.outlets.find((o) => o.domain === domain) ?? null;
    },
    async createOutlet({ name, domain }) {
      const existing = state.outlets.find((o) => o.domain === domain);
      if (existing) return existing;
      const outlet = {
        id: `outlet-${nextId++}`,
        name,
        domain,
        baselineLean: null,
        baselineSource: null,
        baselineConfidence: null,
      };
      state.outlets.push(outlet);
      return outlet;
    },
    async listRecentArticles(topicId, since) {
      return state.articles
        .filter((a) => a.topicId === topicId && a.publishedAt.getTime() >= since.getTime())
        .map((a) => ({ id: a.id, title: a.title, canonicalUrl: a.canonicalUrl }));
    },
    async insertArticle(row) {
      if (state.articles.find((a) => a.canonicalUrl === row.canonicalUrl)) {
        return {
          id: state.articles.find((a) => a.canonicalUrl === row.canonicalUrl)!.id,
          inserted: false,
        };
      }
      const id = `art-${nextId++}`;
      state.articles.push({ ...row, id });
      counters.inserted += 1;
      return { id, inserted: true };
    },
    async insertSyndication(row) {
      if (state.articles.find((a) => a.canonicalUrl === row.canonicalUrl)) {
        return null;
      }
      const id = `art-${nextId++}`;
      state.articles.push({
        ...row,
        id,
        snapshotKey: null,
        wordCount: null,
      });
      return { id, inserted: true };
    },
    async setArticleSnapshotKey(articleId, key) {
      const target = state.articles.find((a) => a.id === articleId);
      if (target) {
        target.snapshotKey = key;
        counters.snapshotsWritten += 1;
      }
    },
    async upsertEmbedding(articleId, embedding, model) {
      const idx = state.embeddings.findIndex((e) => e.articleId === articleId);
      if (idx >= 0) state.embeddings[idx] = { articleId, embedding, model };
      else state.embeddings.push({ articleId, embedding, model });
      counters.embedded += 1;
    },
    async getFeedCache(feedUrl) {
      return state.feedCache.get(feedUrl) ?? null;
    },
    async upsertFeedCache(row) {
      state.feedCache.set(row.feedUrl, row);
    },
    async startIngestRun(topicId, startedAt) {
      const id = `run-${nextId++}`;
      state.ingestRuns.push({ id, topicId, startedAt, finishedAt: null, status: "running", metrics: {}, errors: [] });
      return id;
    },
    async finishIngestRun(id, result, finishedAt) {
      const run = state.ingestRuns.find((candidate) => candidate.id === id);
      if (!run) return;
      run.finishedAt = finishedAt;
      run.status = result.status;
      run.errors = result.errors;
      run.metrics = Object.fromEntries(
        Object.entries(result).filter(([, value]) => typeof value === "number"),
      ) as Record<string, number>;
    },
  };
}

/* ── Fixtures ────────────────────────────────────────────────────── */

function makeTopic(slug = "russia-ukraine-war"): TopicRecord {
  return {
    id: "topic-1",
    slug,
    displayName: "Russia–Ukraine War",
    icon: "🇺🇦",
    query: {
      rssFeeds: ["https://example.test/feed.xml"],
      // Match the news lexicon of the fixture: Ukraine/Russia for the first
      // two items; Pokrovsk for the third.
      keywords: ["ukraine", "russia", "pokrovsk"],
    },
    status: "active",
  };
}

const RSS = `<?xml version="1.0"?>
<rss version="2.0">
  <channel>
    <item>
      <title>Russia launches overnight drone barrage on western Ukraine</title>
      <link>https://www.reuters.com/world/europe/drones-ukraine/</link>
      <pubDate>Mon, 26 Aug 2026 04:30:00 +0000</pubDate>
    </item>
    <item>
      <title>Russia launches overnight drone barrage on western Ukraine | Reuters wire copy</title>
      <link>https://apnews.com/article/ukraine-drones-reuters-wire/</link>
      <pubDate>Mon, 26 Aug 2026 04:35:00 +0000</pubDate>
    </item>
    <item>
      <title>Pokrovsk front largely unchanged, say Ukrainian officials</title>
      <link>https://www.bbc.com/news/world-europe-pokrovsk/</link>
      <pubDate>Mon, 26 Aug 2026 05:00:00 +0000</pubDate>
    </item>
  </channel>
</rss>`;

const fakeFetcher = {
  async fetchText(url: string) {
    if (url === "https://example.test/feed.xml") return RSS;
    throw new Error("unexpected fetchText: " + url);
  },
  async fetchHtml(url: string) {
    if (
      url.startsWith("https://www.reuters.com/") ||
      url.startsWith("https://apnews.com/") ||
      url.startsWith("https://www.bbc.com/")
    ) {
      return `<html><body><h1>${url}</h1><p>Drone strikes hit infrastructure across Lviv and Odesa overnight. Officials reported 61 interceptions out of 73 drones launched by Russia.</p></body></html>`;
    }
    throw new Error("unexpected fetchHtml: " + url);
  },
};

/* ── Tests ──────────────────────────────────────────────────────── */

describe("runIngestForTopic (e2e)", () => {
  it("inserts unique stories, marks syndications, writes snapshots, embeds", async () => {
    const db = makeFakeDb();
    const snapshotStore = new InMemorySnapshotStore();
    const embedder = createStubEmbedder();

    const result = await runIngestForTopic(makeTopic(), {
      db,
      fetcher: fakeFetcher,
      embedder,
      snapshotStore,
    });

    expect(result.fetched).toBe(3);
    expect(result.inserted).toBe(2);
    expect(result.deduped).toBe(1);
    expect(result.embedded).toBe(2);
    expect(db.counters.snapshotsWritten).toBe(2);
    expect(snapshotStore.size()).toBe(2);
    // Two unique stories (Reuters + BBC) + one syndication pointer (AP).
    expect(db.state.articles).toHaveLength(3);
    const syndications = db.state.articles.filter((a) => a.dedupeOf !== null);
    expect(syndications).toHaveLength(1);
  });

  it("dedupes by canonical URL on second run", async () => {
    const db = makeFakeDb();
    const snapshotStore = new InMemorySnapshotStore();
    const embedder = createStubEmbedder();

    await runIngestForTopic(makeTopic(), { db, fetcher: fakeFetcher, embedder, snapshotStore });

    const second = await runIngestForTopic(makeTopic(), {
      db,
      fetcher: fakeFetcher,
      embedder,
      snapshotStore,
    });

    expect(second.fetched).toBe(3);
    // All 3 URLs are already in the DB from the first run → all deduped.
    expect(second.inserted).toBe(0);
    expect(second.deduped).toBe(3);
  });

  it("skips items with no keyword match", async () => {
    const topic: TopicRecord = {
      ...makeTopic("ai-regulation"),
      query: { rssFeeds: ["https://example.test/feed.xml"], keywords: ["anthropic", "openai"] },
    };
    const db = makeFakeDb();
    const snapshotStore = new InMemorySnapshotStore();
    const embedder = createStubEmbedder();

    const result = await runIngestForTopic(topic, {
      db,
      fetcher: fakeFetcher,
      embedder,
      snapshotStore,
    });

    expect(result.fetched).toBe(3);
    expect(result.inserted).toBe(0);
    expect(result.deduped).toBe(0);
  });

  it("returns a result with zero counters when no RSS feeds are configured", async () => {
    const topic: TopicRecord = {
      ...makeTopic(),
      query: { keywords: ["ukraine"] },
    };
    const db = makeFakeDb();
    const snapshotStore = new InMemorySnapshotStore();
    const embedder = createStubEmbedder();

    const result = await runIngestForTopic(topic, {
      db,
      fetcher: fakeFetcher,
      embedder,
      snapshotStore,
    });

    expect(result).toMatchObject({ topicSlug: "russia-ukraine-war", fetched: 0, inserted: 0, deduped: 0, embedded: 0 });
  });

  it("uses a persisted validator and skips an unchanged feed after a 304", async () => {
    const db = makeFakeDb();
    let requestCount = 0;
    let receivedValidators: { etag?: string | null; lastModified?: string | null } | undefined;
    const fetcher = {
      async fetchText() {
        return RSS;
      },
      async fetchHtml() {
        return "<article><p>Fresh article text that is long enough to be extracted for the test.</p></article>";
      },
      async fetchFeed(_url: string, validators?: { etag?: string | null; lastModified?: string | null }) {
        requestCount += 1;
        receivedValidators = validators;
        if (requestCount === 1) {
          return {
            status: 200,
            body: RSS,
            etag: '"feed-v1"',
            lastModified: "Wed, 26 Aug 2026 05:00:00 GMT",
          };
        }
        return {
          status: 304,
          body: null,
          etag: null,
          lastModified: null,
        };
      },
    };
    const snapshotStore = new InMemorySnapshotStore();
    const deps = { db, fetcher, embedder: createStubEmbedder(), snapshotStore };

    const first = await runIngestForTopic(makeTopic(), deps);
    const second = await runIngestForTopic(makeTopic(), deps);

    expect(first.feedsFetched).toBe(1);
    expect(second.feedsNotModified).toBe(1);
    expect(second.fetched).toBe(0);
    expect(receivedValidators).toEqual({
      etag: '"feed-v1"',
      lastModified: "Wed, 26 Aug 2026 05:00:00 GMT",
    });
  });

  it("supports per-source timeouts and pre-filtered discovery feeds", async () => {
    const db = makeFakeDb();
    const discoveryFeed = `<?xml version="1.0"?><rss version="2.0"><channel><item>
      <title>Global discovery result without the local keyword</title>
      <link>https://www.reuters.com/world/europe/discovery-result/</link>
      <pubDate>Sat, 29 Aug 2026 12:00:00 +0000</pubDate>
    </item></channel></rss>`;
    let receivedOptions: { timeoutMs?: number; maxAttempts?: number } | undefined;
    const result = await runIngestForTopic(
      {
        ...makeTopic(),
        query: {
          keywords: ["ukraine"],
          rssSources: [
            {
              url: "https://example.test/gdelt.rss",
              keywordFilter: false,
              fetchTimeoutMs: 45000,
              fetchMaxAttempts: 1,
            },
          ],
        },
      },
      {
        db,
        fetcher: {
          async fetchText() {
            throw new Error("unexpected legacy feed request");
          },
          async fetchFeed(_url, _validators, options) {
            receivedOptions = options;
            return { status: 200, body: discoveryFeed, etag: null, lastModified: null };
          },
          async fetchHtml() {
            return "<article><p>Discovery result article text for embedding.</p></article>";
          },
        },
        embedder: createStubEmbedder(8),
        snapshotStore: new InMemorySnapshotStore(),
      },
    );

    expect(result.inserted).toBe(1);
    expect(result.feedFailures).toBe(0);
    expect(receivedOptions).toEqual({ timeoutMs: 45000, maxAttempts: 1 });
  });

  it("keeps the feed excerpt and discovers an unknown outlet when HTML is unavailable", async () => {
    const db = makeFakeDb();
    const feed = `<?xml version="1.0"?><rss version="2.0"><channel><item>
      <title>New outlet reports Ukraine infrastructure damage</title>
      <link>https://new-outlet.example/articles/ukraine-damage</link>
      <pubDate>Sat, 29 Aug 2026 12:00:00 +0000</pubDate>
      <description><![CDATA[Ukraine infrastructure was damaged in an overnight strike, according to local officials.]]></description>
    </item></channel></rss>`;
    const result = await runIngestForTopic(
      { ...makeTopic(), query: { rssFeeds: ["https://example.test/new-feed.xml"] } },
      {
        db,
        fetcher: {
          async fetchText() {
            return feed;
          },
          async fetchHtml() {
            throw new Error("publisher blocked article request");
          },
        },
        embedder: createStubEmbedder(8),
        snapshotStore: new InMemorySnapshotStore(),
      },
    );

    expect(result).toMatchObject({
      status: "partial",
      fetched: 1,
      inserted: 1,
      embedded: 1,
      articleFetchFailures: 1,
      unknownOutlets: 1,
      snapshots: 0,
      snapshotFailures: 0,
    });
    expect(result.errors).toContain("Article fetch failed: https://new-outlet.example/articles/ukraine-damage");
    expect(db.state.articles[0]?.excerpt).toContain("Ukraine infrastructure was damaged");
    expect(db.state.outlets.some((outlet) => outlet.domain === "new-outlet.example")).toBe(true);
  });

  it("retries transient writes and persists the final topic run outcome", async () => {
    const db = makeFakeDb({ topics: [makeTopic()] });
    const baseEmbedder = createStubEmbedder(8);
    let snapshotAttempts = 0;
    let embeddingAttempts = 0;
    const snapshotStore = {
      async put() {
        snapshotAttempts += 1;
        if (snapshotAttempts === 1) throw new Error("temporary R2 error");
      },
      async get() {
        return null;
      },
    };
    const embedder = {
      async embed(text: string) {
        embeddingAttempts += 1;
        if (embeddingAttempts === 1) throw new Error("temporary embedding error");
        return baseEmbedder.embed(text);
      },
      async embedBatch(texts: string[]) {
        return Promise.all(texts.map((text) => baseEmbedder.embed(text)));
      },
    };

    const [result] = await runIngestForAllTopics({
      db,
      fetcher: fakeFetcher,
      embedder,
      snapshotStore,
    });

    expect(result?.status).toBe("ok");
    expect(snapshotAttempts).toBe(3);
    expect(embeddingAttempts).toBe(3);
    expect(db.state.ingestRuns).toHaveLength(1);
    expect(db.state.ingestRuns[0]).toMatchObject({ status: "ok", errors: [] });
    expect(db.state.ingestRuns[0]?.finishedAt).toBeInstanceOf(Date);
  });
});
