import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InMemorySnapshotStore } from "./snapshot";
import { createStubEmbedder } from "./embeddings";
import {
  runIngestForAllTopics,
  runIngestForTopic,
  feedCacheKey,
  newsApiCacheKey,
  normalizeNewsApiSources,
  selectBackfillCandidates,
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
    sourceUrl?: string | null;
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
} = {}): IngestDatabase & { state: State; counters: { inserted: number; embedded: number; snapshotsWritten: number; contentUpdates: number } } {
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
  const counters = { inserted: 0, embedded: 0, snapshotsWritten: 0, contentUpdates: 0 };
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
    async createOutlet({ name, domain, sourceKind = "publisher" }) {
      const existing = state.outlets.find((o) => o.domain === domain);
      if (existing) return existing;
      const outlet = {
        id: `outlet-${nextId++}`,
        name,
        domain,
        sourceKind,
        baselineLean: null,
        baselineSource: null,
        baselineConfidence: null,
      };
      state.outlets.push(outlet);
      return outlet;
    },
    async listRecentArticles(topicId, since) {
      const recent = state.articles
        .filter((a) => a.topicId === topicId && a.publishedAt.getTime() >= since.getTime())
        .map((a) => ({
          id: a.id,
          title: a.title,
          canonicalUrl: a.canonicalUrl,
          sourceUrl: a.sourceUrl,
          outletId: a.outletId,
          publishedAt: a.publishedAt,
          snapshotKey: a.snapshotKey,
          excerpt: a.excerpt,
          wordCount: a.wordCount,
          dedupeOf: a.dedupeOf,
          hasEmbedding: state.embeddings.some((embedding) => embedding.articleId === a.id),
        }));
      return recent;
    },
    async insertArticle(row) {
      if (state.articles.find((a) => a.topicId === row.topicId && a.canonicalUrl === row.canonicalUrl)) {
        return {
          id: state.articles.find((a) => a.topicId === row.topicId && a.canonicalUrl === row.canonicalUrl)!.id,
          inserted: false,
        };
      }
      const id = `art-${nextId++}`;
      state.articles.push({ ...row, id });
      counters.inserted += 1;
      return { id, inserted: true };
    },
    async insertSyndication(row) {
      if (state.articles.find((a) => a.topicId === row.topicId && a.canonicalUrl === row.canonicalUrl)) {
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
    async setArticleSourceUrl(articleId, sourceUrl) {
      const target = state.articles.find((a) => a.id === articleId);
      if (target && !target.sourceUrl) target.sourceUrl = sourceUrl;
    },
    async updateArticleContent(articleId, content) {
      const target = state.articles.find((a) => a.id === articleId);
      if (target) {
        counters.contentUpdates += 1;
        Object.assign(target, content);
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
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-08-30T12:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("normalizes News API filters before request and cache construction", () => {
    expect(normalizeNewsApiSources({
      newsApi: {
        query: "  OpenAI  ",
        language: "EN-us",
        domains: [" Reuters.com ", "apnews.com", "reuters.com", ""],
        searchIn: ["content", "title", "title", "invalid" as never],
      },
    })).toEqual([{
      query: "OpenAI",
      language: "en",
      domains: ["apnews.com", "reuters.com"],
      searchIn: ["content", "title"],
      pageSize: undefined,
      maxPages: undefined,
      refreshIntervalMinutes: undefined,
      fetchTimeoutMs: undefined,
      fetchMaxAttempts: undefined,
    }]);
  });

  it("uses a stable cache identity for equivalent News API filters", () => {
    const query = { maxAgeHours: 72 };
    expect(newsApiCacheKey(
      {
        query: "  OpenAI  ",
        language: "EN",
        domains: ["Reuters.com", "apnews.com", "reuters.com"],
        searchIn: ["content", "title"],
        pageSize: 50,
        maxPages: 3,
      },
      query,
    )).toBe(newsApiCacheKey(
      {
        query: "OpenAI",
        language: "en",
        domains: ["apnews.com", "reuters.com"],
        searchIn: ["title", "content"],
        pageSize: 50,
        maxPages: 3,
      },
      query,
    ));
  });

  it("fetches a publisher with the original URL while storing its canonical identity", async () => {
    const db = makeFakeDb();
    const rawUrl = "https://www.reuters.com/world/europe/original-route?utm_source=feed";
    const requestedUrls: string[] = [];
    const result = await runIngestForTopic(
      {
        ...makeTopic(),
        query: { rssFeeds: ["https://example.test/original-url.xml"] },
      },
      {
        db,
        fetcher: {
          async fetchText() { throw new Error("unexpected legacy feed request"); },
          async fetchFeed() {
            return {
              status: 200,
              body: `<?xml version="1.0"?><rss version="2.0"><channel><item>
                <title>Ukraine preserves the publisher route during enrichment</title>
                <link>${rawUrl}</link>
                <pubDate>Sat, 29 Aug 2026 12:00:00 +0000</pubDate>
              </item></channel></rss>`,
              etag: null,
              lastModified: null,
            };
          },
          async fetchHtml(url) {
            requestedUrls.push(url);
            return "<article><p>Publisher evidence remains available through the original route while canonical identity removes only tracking parameters for deduplication.</p></article>";
          },
        },
        embedder: createStubEmbedder(8),
        snapshotStore: new InMemorySnapshotStore(),
        now: () => new Date("2026-08-29T13:00:00Z"),
      },
    );

    expect(result.inserted).toBe(1);
    expect(requestedUrls).toEqual([rawUrl]);
    expect(db.state.articles[0]?.canonicalUrl).toBe("https://www.reuters.com/world/europe/original-route");
    expect(db.state.articles[0]?.sourceUrl).toBe(rawUrl);
  });

  it("uses the persisted publisher URL when repairing an incomplete article", async () => {
    const db = makeFakeDb();
    const snapshotStore = new InMemorySnapshotStore();
    const rawUrl = "https://publisher.example/story?output=amp&utm_source=feed";
    const created = await db.insertArticle({
      topicId: "topic-1",
      outletId: "outlet-reuters",
      canonicalUrl: "https://publisher.example/story",
      sourceUrl: rawUrl,
      title: "A recoverable publisher report",
      author: null,
      publishedAt: new Date("2026-08-29T12:00:00Z"),
      excerpt: "Publisher feed excerpt retained while the first scrape was unavailable.",
      wordCount: null,
      snapshotKey: null,
      dedupeOf: null,
    });
    expect(created).not.toBeNull();
    expect(created?.inserted).toBe(true);
    const requestedUrls: string[] = [];
    const result = await runIngestForTopic(
      {
        ...makeTopic(),
        query: { rssFeeds: ["https://example.test/recovery-feed.xml"] },
      },
      {
        db,
        fetcher: {
          async fetchText() {
            return `<?xml version="1.0"?><rss version="2.0"><channel><item>
              <title>A recoverable publisher report</title>
              <link>${rawUrl}</link>
              <pubDate>Sat, 29 Aug 2026 12:00:00 +0000</pubDate>
            </item></channel></rss>`;
          },
          async fetchHtml(url) {
            requestedUrls.push(url);
            return "<article><p>Recovered publisher evidence contains enough durable context to repair the stored article and its embedding.</p></article>";
          },
        },
        embedder: createStubEmbedder(8),
        snapshotStore,
        now: () => new Date("2026-08-29T13:00:00Z"),
      },
    );

    expect(requestedUrls).toContain(rawUrl);
    expect(result).toMatchObject({ backfillAttempts: 1, backfilled: 1, inserted: 0 });
  });

  it("learns the original route when a legacy row is rediscovered", async () => {
    const db = makeFakeDb();
    const snapshotStore = new InMemorySnapshotStore();
    const canonicalUrl = "https://legacy.example/story";
    const rawUrl = `${canonicalUrl}?utm_source=legacy`;
    await db.insertArticle({
      topicId: "topic-1",
      outletId: "outlet-reuters",
      canonicalUrl,
      title: "A legacy article awaiting recovery",
      author: null,
      publishedAt: new Date("2026-08-29T12:00:00Z"),
      excerpt: "Legacy feed excerpt retained while the original route was not yet stored.",
      wordCount: null,
      snapshotKey: null,
      dedupeOf: null,
    });
    const requestedUrls: string[] = [];
    const feed = `<?xml version="1.0"?><rss version="2.0"><channel><item>
      <title> A legacy article awaiting recovery </title>
      <link>${rawUrl}</link>
      <pubDate>Sat, 29 Aug 2026 12:00:00 +0000</pubDate>
    </item></channel></rss>`;
    const fetcher = {
      async fetchText() { return feed; },
      async fetchHtml(url: string) {
        requestedUrls.push(url);
        if (url === canonicalUrl) throw new Error("canonical route has no article representation");
        return "<article><p>Recovered evidence from the original publisher route contains enough detail for durable storage and later digestion.</p></article>";
      },
    };

    const first = await runIngestForTopic(
      { ...makeTopic(), query: { rssFeeds: ["https://example.test/legacy-recovery.xml"] } },
      { db, fetcher, embedder: createStubEmbedder(8), snapshotStore, now: () => new Date("2026-08-29T13:00:00Z") },
    );
    const second = await runIngestForTopic(
      { ...makeTopic(), query: { rssFeeds: ["https://example.test/legacy-recovery.xml"] } },
      { db, fetcher, embedder: createStubEmbedder(8), snapshotStore, now: () => new Date("2026-08-29T14:00:00Z") },
    );

    expect(first.articleFetchFailures).toBe(1);
    expect(db.state.articles[0]?.sourceUrl).toBe(rawUrl);
    expect(requestedUrls).toEqual([canonicalUrl, rawUrl]);
    expect(second).toMatchObject({ backfillAttempts: 1, backfilled: 1, snapshots: 1, status: "ok" });
  });

  it("selects backfill work fairly across outlets", () => {
    const incomplete = (id: string, outletId: string) => ({
      id,
      title: id,
      canonicalUrl: `https://${id}.example/article`,
      outletId,
      snapshotKey: null,
      dedupeOf: null,
    });
    const rows = [
      incomplete("a1", "outlet-a"),
      incomplete("a2", "outlet-a"),
      incomplete("a3", "outlet-a"),
      incomplete("b1", "outlet-b"),
      incomplete("b2", "outlet-b"),
      incomplete("c1", "outlet-c"),
    ];

    expect(selectBackfillCandidates(rows, 4).map((row) => row.id)).toEqual(["a1", "b1", "c1", "a2"]);
  });

  it("does not spend backfill slots on hosts that block article fetches", () => {
    const rows = [
      {
        id: "nyt",
        title: "Times report",
        canonicalUrl: "https://www.nytimes.com/2026/08/29/world/story.html",
        snapshotKey: null,
        dedupeOf: null,
        hasEmbedding: true,
      },
      {
        id: "ok",
        title: "Wire report",
        canonicalUrl: "https://www.reuters.com/story",
        snapshotKey: null,
        dedupeOf: null,
        hasEmbedding: true,
      },
    ];

    expect(selectBackfillCandidates(rows, 4).map((row) => row.id)).toEqual(["ok"]);
  });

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

  it("does not persist a CDN challenge as article evidence", async () => {
    const db = makeFakeDb();
    const snapshotStore = new InMemorySnapshotStore();
    const feed = `<?xml version="1.0"?><rss version="2.0"><channel><item>
      <title>Ukraine officials publish a durable evidence update</title>
      <link>https://blocked.example/ukraine-update</link>
      <pubDate>Fri, 28 Aug 2026 12:00:00 +0000</pubDate>
      <description>Publisher excerpt retained while the full article is temporarily unavailable.</description>
    </item></channel></rss>`;
    const result = await runIngestForTopic(
      {
        ...makeTopic(),
        query: { rssFeeds: ["https://example.test/blocked-feed.xml"], keywords: ["ukraine"] },
      },
      {
        db,
        fetcher: {
          async fetchText() { throw new Error("unexpected legacy feed request"); },
          async fetchFeed() { return { status: 200, body: feed, etag: null, lastModified: null }; },
          async fetchHtml() {
            return "<html><head><title>Just a moment...</title></head><body>Checking your browser before accessing this site. Enable JavaScript and cookies to continue.</body></html>";
          },
        },
        embedder: createStubEmbedder(8),
        snapshotStore,
        now: () => new Date("2026-08-29T13:00:00Z"),
      },
    );

    expect(result).toMatchObject({ inserted: 1, articleFetchFailures: 1, snapshots: 0, status: "ok" });
    expect(db.state.articles[0]?.snapshotKey).toBeNull();
    expect(db.state.articles[0]?.excerpt).toContain("Publisher excerpt retained");
    expect(snapshotStore.size()).toBe(0);
  });

  it("skips paywalled article hosts without failing the run or retrying them", async () => {
    const db = makeFakeDb();
    const requested: string[] = [];
    const feed = `<?xml version="1.0"?><rss version="2.0"><channel>
      <item>
        <title>Ukraine officials publish an open wire update</title>
        <link>https://www.reuters.com/world/europe/open-wire</link>
        <pubDate>Sat, 29 Aug 2026 12:00:00 +0000</pubDate>
        <description>Open wire excerpt retained for the evidence record.</description>
      </item>
      <item>
        <title>Ukraine markets react in a paywalled report</title>
        <link>https://www.bloomberg.com/news/articles/ukraine-markets</link>
        <pubDate>Sat, 29 Aug 2026 12:05:00 +0000</pubDate>
        <description>Paywalled feed excerpt is enough to keep the headline without fetching the article.</description>
      </item>
      <item>
        <title>Ukraine policy desk files a subscriber note</title>
        <link>https://www.ft.com/content/ukraine-policy</link>
        <pubDate>Sat, 29 Aug 2026 12:06:00 +0000</pubDate>
        <description>Another subscriber excerpt that should not be fetched as HTML.</description>
      </item>
    </channel></rss>`;
    const deps = {
      db,
      fetcher: {
        async fetchText() { return feed; },
        async fetchHtml(url: string) {
          requested.push(url);
          if (url.includes("bloomberg.com") || url.includes("ft.com") || url.includes("nytimes.com") || url.includes("axios.com")) {
            throw new Error("publisher blocked article request");
          }
          return `<article><p>Open wire evidence for ${url}. Officials published enough detail to snapshot this report.</p></article>`;
        },
      },
      embedder: createStubEmbedder(8),
      snapshotStore: new InMemorySnapshotStore(),
      now: () => new Date("2026-08-29T13:00:00Z"),
    };
    const topic = {
      ...makeTopic(),
      query: { rssFeeds: ["https://example.test/mixed.xml"], keywords: ["ukraine"] },
    };

    const first = await runIngestForTopic(topic, deps);
    const second = await runIngestForTopic(topic, deps);

    expect(requested).toEqual(["https://www.reuters.com/world/europe/open-wire"]);
    expect(first).toMatchObject({
      status: "ok",
      inserted: 3,
      articleFetchFailures: 0,
      articleFetchesSkipped: 2,
      snapshots: 1,
    });
    expect(first.errors).not.toEqual(expect.arrayContaining([expect.stringMatching(/bloomberg|ft\.com/)]));
    expect(second).toMatchObject({
      status: "ok",
      inserted: 0,
      articleFetchesSkipped: 0,
      articleFetchFailures: 0,
      backfillAttempts: 0,
    });
  });

  it("reserves all headlines before bounded article enrichment begins", async () => {
    const db = makeFakeDb();
    const snapshotStore = new InMemorySnapshotStore();
    let activeFetches = 0;
    let maxActiveFetches = 0;
    let reservedWhenEnrichmentStarted = 0;
    const feed = `<?xml version="1.0"?><rss version="2.0"><channel>
      <item><title>Ukraine reports overnight power disruption</title><link>https://source-one.example/ukraine-power</link><pubDate>Sun, 30 Aug 2026 10:00:00 +0000</pubDate></item>
      <item><title>Ukraine officials publish a new aid corridor update</title><link>https://source-two.example/ukraine-aid</link><pubDate>Sun, 30 Aug 2026 09:00:00 +0000</pubDate></item>
      <item><title>Ukraine parliament debates emergency reconstruction funds</title><link>https://source-three.example/ukraine-funds</link><pubDate>Sun, 30 Aug 2026 08:00:00 +0000</pubDate></item>
    </channel></rss>`;

    const result = await runIngestForTopic(
      {
        ...makeTopic(),
        query: { rssFeeds: ["https://example.test/concurrent.xml"], keywords: ["ukraine"] },
      },
      {
        db,
        feedConcurrency: 2,
        fetcher: {
          async fetchText() {
            return feed;
          },
          async fetchHtml(url) {
            if (activeFetches === 0) reservedWhenEnrichmentStarted = db.state.articles.length;
            activeFetches += 1;
            maxActiveFetches = Math.max(maxActiveFetches, activeFetches);
            await new Promise((resolve) => setTimeout(resolve, 0));
            activeFetches -= 1;
            return `<article><p>Durable article evidence for ${url}. Officials published enough detail for a reliable briefing.</p></article>`;
          },
        },
        embedder: createStubEmbedder(8),
        snapshotStore,
      },
    );

    expect(result.inserted).toBe(3);
    expect(result.articleFetchFailures).toBe(0);
    expect(reservedWhenEnrichmentStarted).toBe(3);
    expect(maxActiveFetches).toBe(2);
    expect(activeFetches).toBe(0);
    expect(snapshotStore.size()).toBe(3);
  });

  it("defers excess fresh enrichment without dropping durable headlines", async () => {
    const db = makeFakeDb();
    const snapshotStore = new InMemorySnapshotStore();
    const feed = `<?xml version="1.0"?><rss version="2.0"><channel>${Array.from({ length: 42 }, (_, index) => `
      <item><title>Ukraine development sector-a${index}x milestone-b${index}x verified</title><link>https://source-${index}.example/ukraine-${index}</link><pubDate>Sun, 30 Aug 2026 10:00:00 +0000</pubDate></item>`).join("")}
    </channel></rss>`;

    const result = await runIngestForTopic(
      {
        ...makeTopic(),
        query: { rssFeeds: ["https://example.test/high-volume.xml"], keywords: ["ukraine"] },
      },
      {
        db,
        feedConcurrency: 4,
        now: () => new Date("2026-08-30T12:00:00Z"),
        fetcher: {
          async fetchText() {
            return feed;
          },
          async fetchHtml(url) {
            return `<article><p>Durable article evidence for ${url}. Officials published enough detail for a reliable briefing.</p></article>`;
          },
        },
        embedder: createStubEmbedder(8),
        snapshotStore,
      },
    );

    expect(result).toMatchObject({
      status: "partial",
      fetched: 42,
      inserted: 42,
      articleEnrichmentDeferred: 2,
      snapshots: 40,
      embedded: 40,
    });
    expect(db.state.articles).toHaveLength(42);
    expect(db.state.articles.filter((article) => article.snapshotKey === null)).toHaveLength(2);
    expect(snapshotStore.size()).toBe(40);
  });

  it("retains source evidence when embedding enrichment is unavailable", async () => {
    const db = makeFakeDb();
    let embedCalls = 0;
    const result = await runIngestForTopic(makeTopic(), {
      db,
      fetcher: fakeFetcher,
      embedder: {
        async embed() {
          embedCalls += 1;
          throw new Error("embedding provider unavailable");
        },
        async embedBatch() {
          embedCalls += 1;
          throw new Error("embedding provider unavailable");
        },
      },
      snapshotStore: new InMemorySnapshotStore(),
      skipEmbeddings: true,
    });

    expect(result).toMatchObject({
      status: "partial",
      inserted: 2,
      embedded: 0,
      embeddingFailures: 2,
    });
    expect(embedCalls).toBe(0);
    expect(db.state.articles).toHaveLength(3);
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

  it("retains the same publisher article independently for another topic", async () => {
    const db = makeFakeDb();
    const deps = {
      db,
      fetcher: fakeFetcher,
      embedder: createStubEmbedder(),
      snapshotStore: new InMemorySnapshotStore(),
      now: () => new Date("2026-08-29T13:00:00Z"),
    };
    const first = await runIngestForTopic(makeTopic(), deps);
    const second = await runIngestForTopic(
      { ...makeTopic("energy-transition"), id: "topic-2" },
      deps,
    );

    expect(first.inserted).toBe(2);
    expect(second.inserted).toBe(2);
    expect(db.state.articles.filter((article) => article.topicId === "topic-1")).toHaveLength(3);
    expect(db.state.articles.filter((article) => article.topicId === "topic-2")).toHaveLength(3);
  });

  it("does not let one topic's feed validators turn a shared feed into a 304 for another topic", async () => {
    const db = makeFakeDb();
    const conditionalRequests: Array<string | null | undefined> = [];
    const deps = {
      db,
      fetcher: {
        ...fakeFetcher,
        async fetchFeed(url: string, cache?: { etag?: string | null }) {
          conditionalRequests.push(cache?.etag);
          if (cache?.etag === '"shared-v1"') {
            return { status: 304, body: null, etag: '"shared-v1"', lastModified: null };
          }
          return { status: 200, body: await fakeFetcher.fetchText(url), etag: '"shared-v1"', lastModified: null };
        },
      },
      embedder: createStubEmbedder(),
      snapshotStore: new InMemorySnapshotStore(),
      now: () => new Date("2026-08-29T13:00:00Z"),
    };

    const first = await runIngestForTopic(makeTopic(), deps);
    const second = await runIngestForTopic(
      { ...makeTopic("energy-transition"), id: "topic-2" },
      deps,
    );

    expect(conditionalRequests).toEqual([undefined, undefined]);
    expect(first.inserted).toBe(2);
    expect(second.inserted).toBe(2);
    expect(db.state.feedCache.get(feedCacheKey("russia-ukraine-war", "https://example.test/feed.xml"))?.etag).toBe('"shared-v1"');
    expect(db.state.feedCache.get(feedCacheKey("energy-transition", "https://example.test/feed.xml"))?.etag).toBe('"shared-v1"');
  });

  it("retries a transient article write before isolating the item", async () => {
    const db = makeFakeDb();
    const insertArticle = db.insertArticle.bind(db);
    let failedAttempts = 0;
    db.insertArticle = async (row) => {
      if (row.canonicalUrl.endsWith("/drones-ukraine") && failedAttempts < 2) {
        failedAttempts += 1;
        throw new Error("temporary article write failure");
      }
      return insertArticle(row);
    };

    const result = await runIngestForTopic(makeTopic(), {
      db,
      fetcher: fakeFetcher,
      embedder: createStubEmbedder(),
      snapshotStore: new InMemorySnapshotStore(),
      now: () => new Date("2026-08-26T06:00:00Z"),
    });

    expect(failedAttempts).toBe(2);
    expect(result.status).toBe("ok");
    expect(result.itemFailures).toBe(0);
    expect(result.inserted).toBe(2);
  });

  it("isolates an item write failure and continues with later feed items", async () => {
    const db = makeFakeDb();
    const insertArticle = db.insertArticle.bind(db);
    db.insertArticle = async (row) => {
      if (row.canonicalUrl.endsWith("/drones-ukraine")) {
        throw new Error("temporary article write failure");
      }
      return insertArticle(row);
    };
    const result = await runIngestForTopic(makeTopic(), {
      db,
      fetcher: fakeFetcher,
      embedder: createStubEmbedder(),
      snapshotStore: new InMemorySnapshotStore(),
      now: () => new Date("2026-08-26T06:00:00Z"),
    });
    expect(result.status).toBe("partial");
    expect(result.itemFailures).toBe(1);
    expect(result.inserted).toBe(2);
    expect(db.state.articles.some((article) => article.canonicalUrl.includes("pokrovsk"))).toBe(true);
  });

  it("replays a fresh feed after an item write failure instead of accepting a 304", async () => {
    const db = makeFakeDb();
    const replayFeed = `<?xml version="1.0"?><rss version="2.0"><channel>
      <item><title>Ukraine cabinet approves emergency grid plan</title><link>https://www.reuters.com/world/europe/grid-plan</link><pubDate>Mon, 26 Aug 2026 04:30:00 +0000</pubDate></item>
      <item><title>Pokrovsk front largely unchanged, say Ukrainian officials</title><link>https://www.bbc.com/news/world-europe-pokrovsk/</link><pubDate>Mon, 26 Aug 2026 05:00:00 +0000</pubDate></item>
    </channel></rss>`;
    const validators: Array<string | null> = [];
    let feedCalls = 0;
    let failedInsertAttempts = 0;
    const insertArticle = db.insertArticle.bind(db);
    db.insertArticle = async (row) => {
      if (failedInsertAttempts < 3 && row.canonicalUrl.endsWith("/grid-plan")) {
        failedInsertAttempts += 1;
        throw new Error("temporary article write failure");
      }
      return insertArticle(row);
    };

    const deps = {
      db,
      fetcher: {
        async fetchText() { throw new Error("unexpected legacy feed request"); },
        async fetchFeed(_url: string, requestValidators?: { etag?: string | null }) {
          feedCalls += 1;
          validators.push(requestValidators?.etag ?? null);
          if (requestValidators?.etag === "feed-v1") {
            return { status: 304, body: null, etag: "feed-v1", lastModified: null };
          }
          return { status: 200, body: replayFeed, etag: "feed-v1", lastModified: null };
        },
        async fetchHtml(url: string) { return fakeFetcher.fetchHtml(url); },
      },
      embedder: createStubEmbedder(8),
      snapshotStore: new InMemorySnapshotStore(),
      now: () => new Date("2026-08-26T06:00:00Z"),
    };

    const first = await runIngestForTopic(makeTopic(), deps);
    const second = await runIngestForTopic(makeTopic(), deps);

    expect(first.itemFailures).toBe(1);
    expect(second.inserted).toBe(1);
    expect(feedCalls).toBe(2);
    expect(validators).toEqual([null, null]);
    expect(db.state.articles.some((article) => article.canonicalUrl.endsWith("/grid-plan"))).toBe(true);
  });

  it("replays when an article insert returns no durable record", async () => {
    const db = makeFakeDb();
    const replayFeed = `<?xml version="1.0"?><rss version="2.0"><channel>
      <item><title>Ukraine cabinet approves emergency grid plan</title><link>https://www.reuters.com/world/europe/grid-plan</link><pubDate>Mon, 26 Aug 2026 04:30:00 +0000</pubDate></item>
      <item><title>Pokrovsk front largely unchanged, say Ukrainian officials</title><link>https://www.bbc.com/news/world-europe-pokrovsk/</link><pubDate>Mon, 26 Aug 2026 05:00:00 +0000</pubDate></item>
    </channel></rss>`;
    const validators: Array<string | null> = [];
    let returnNullOnce = true;
    const insertArticle = db.insertArticle.bind(db);
    db.insertArticle = async (row) => {
      if (returnNullOnce && row.canonicalUrl.endsWith("/grid-plan")) {
        returnNullOnce = false;
        return null;
      }
      return insertArticle(row);
    };

    const deps = {
      db,
      fetcher: {
        async fetchText() { throw new Error("unexpected legacy feed request"); },
        async fetchFeed(_url: string, requestValidators?: { etag?: string | null }) {
          validators.push(requestValidators?.etag ?? null);
          if (requestValidators?.etag === "feed-v1") {
            return { status: 304, body: null, etag: "feed-v1", lastModified: null };
          }
          return { status: 200, body: replayFeed, etag: "feed-v1", lastModified: null };
        },
        async fetchHtml(url: string) { return fakeFetcher.fetchHtml(url); },
      },
      embedder: createStubEmbedder(8),
      snapshotStore: new InMemorySnapshotStore(),
      now: () => new Date("2026-08-26T06:00:00Z"),
    };

    const first = await runIngestForTopic(makeTopic(), deps);
    const second = await runIngestForTopic(makeTopic(), deps);

    expect(first.itemFailures).toBe(1);
    expect(second.inserted).toBe(1);
    expect(validators).toEqual([null, null]);
    expect(db.state.articles.some((article) => article.canonicalUrl.endsWith("/grid-plan"))).toBe(true);
  });

  it("replays when a syndication insert returns no durable record", async () => {
    const db = makeFakeDb();
    const replayFeed = `<?xml version="1.0"?><rss version="2.0"><channel>
      <item><title>Russia launches overnight drone barrage on western Ukraine</title><link>https://www.reuters.com/world/europe/drones-ukraine</link><pubDate>Mon, 26 Aug 2026 04:30:00 +0000</pubDate></item>
      <item><title>Russia launches overnight drone barrage on western Ukraine | Reuters wire copy</title><link>https://apnews.com/article/ukraine-drones-reuters-wire</link><pubDate>Mon, 26 Aug 2026 04:35:00 +0000</pubDate></item>
      <item><title>Pokrovsk front largely unchanged, say Ukrainian officials</title><link>https://www.bbc.com/news/world-europe-pokrovsk</link><pubDate>Mon, 26 Aug 2026 05:00:00 +0000</pubDate></item>
    </channel></rss>`;
    const validators: Array<string | null> = [];
    let returnNullOnce = true;
    const insertSyndication = db.insertSyndication.bind(db);
    db.insertSyndication = async (row) => {
      if (returnNullOnce && row.canonicalUrl.includes("apnews.com")) {
        returnNullOnce = false;
        return null;
      }
      return insertSyndication(row);
    };

    const deps = {
      db,
      fetcher: {
        async fetchText() { throw new Error("unexpected legacy feed request"); },
        async fetchFeed(_url: string, requestValidators?: { etag?: string | null }) {
          validators.push(requestValidators?.etag ?? null);
          if (requestValidators?.etag === "feed-v1") {
            return { status: 304, body: null, etag: "feed-v1", lastModified: null };
          }
          return { status: 200, body: replayFeed, etag: "feed-v1", lastModified: null };
        },
        async fetchHtml(url: string) { return fakeFetcher.fetchHtml(url); },
      },
      embedder: createStubEmbedder(8),
      snapshotStore: new InMemorySnapshotStore(),
      now: () => new Date("2026-08-26T06:00:00Z"),
    };

    const first = await runIngestForTopic(makeTopic(), deps);
    const second = await runIngestForTopic(makeTopic(), deps);

    expect(first.itemFailures).toBe(1);
    expect(second.deduped).toBe(3);
    expect(validators).toEqual([null, null]);
    expect(db.state.articles.filter((article) => article.dedupeOf !== null)).toHaveLength(1);
  });

  it("does not collapse recurring headlines outside the syndication time window", async () => {
    const db = makeFakeDb();
    const feed = `<?xml version="1.0"?><rss version="2.0"><channel>
      <item><title>Russia launches overnight drone barrage on western Ukraine</title><link>https://www.reuters.com/world/europe/drones-day-one</link><pubDate>Mon, 25 Aug 2026 04:30:00 +0000</pubDate></item>
      <item><title>Russia launches overnight drone barrage on western Ukraine</title><link>https://apnews.com/article/drones-day-five</link><pubDate>Sat, 29 Aug 2026 04:30:00 +0000</pubDate></item>
    </channel></rss>`;
    const result = await runIngestForTopic(makeTopic(), {
      db,
      fetcher: {
        async fetchText() { return feed; },
        async fetchHtml(url) { return `<article><p>Separate report text for ${url}, with enough context to retain this update as evidence.</p></article>`; },
      },
      embedder: createStubEmbedder(),
      snapshotStore: new InMemorySnapshotStore(),
      now: () => new Date("2026-08-29T13:00:00Z"),
    });

    expect(result.inserted).toBe(2);
    expect(result.deduped).toBe(0);
    expect(db.state.articles.every((article) => article.dedupeOf === null)).toBe(true);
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
    let receivedOptions: { timeoutMs?: number; maxAttempts?: number; accept?: string; userAgent?: string } | undefined;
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
              accept: "*/*",
              userAgent: "curl/8.0 news-bot/0.1 (+ingest)",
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
        now: () => new Date("2026-08-29T13:00:00Z"),
      },
    );

    expect(result.inserted).toBe(1);
    expect(result.feedFailures).toBe(0);
    expect(receivedOptions).toEqual({
      timeoutMs: 45000,
      maxAttempts: 1,
      accept: "*/*",
      userAgent: "curl/8.0 news-bot/0.1 (+ingest)",
    });
  });

  it("falls back to the next feed when a primary returns an invalid response", async () => {
    const db = makeFakeDb();
    const calls: string[] = [];
    const result = await runIngestForTopic(
      {
        ...makeTopic(),
        query: {
          rssSources: [{
            url: "https://example.test/retired.xml",
            fallbackUrls: ["https://example.test/replacement.xml"],
          }],
        },
      },
      {
        db,
        fetcher: {
          async fetchText() {
            throw new Error("unexpected legacy feed request");
          },
          async fetchFeed(url) {
            calls.push(url);
            if (url.endsWith("retired.xml")) {
              return { status: 200, body: "<html><body>retired feed</body></html>", etag: null, lastModified: null };
            }
            return { status: 200, body: RSS, etag: null, lastModified: null };
          },
          async fetchHtml() {
            return "<article><p>Replacement feed article text for the digest.</p></article>";
          },
        },
        embedder: createStubEmbedder(8),
        snapshotStore: new InMemorySnapshotStore(),
      },
    );

    expect(calls).toEqual([
      "https://example.test/retired.xml",
      "https://example.test/replacement.xml",
    ]);
    expect(result.feedFailures).toBe(0);
    expect(result.inserted).toBe(2);
  });

  it("falls back when a primary feed has no parseable dated items", async () => {
    const db = makeFakeDb();
    const calls: string[] = [];
    const result = await runIngestForTopic(
      {
        ...makeTopic(),
        query: {
          rssSources: [{
            url: "https://example.test/empty.xml",
            fallbackUrls: ["https://example.test/replacement.xml"],
          }],
        },
      },
      {
        db,
        fetcher: {
          async fetchText() { throw new Error("unexpected legacy feed request"); },
          async fetchFeed(url) {
            calls.push(url);
            if (url.endsWith("empty.xml")) {
              return { status: 200, body: "<?xml version=\"1.0\"?><rss version=\"2.0\"><channel><title>Empty</title></channel></rss>", etag: null, lastModified: null };
            }
            return { status: 200, body: RSS, etag: null, lastModified: null };
          },
          async fetchHtml(url) { return fakeFetcher.fetchHtml(url); },
        },
        embedder: createStubEmbedder(8),
        snapshotStore: new InMemorySnapshotStore(),
      },
    );

    expect(calls).toEqual([
      "https://example.test/empty.xml",
      "https://example.test/replacement.xml",
    ]);
    expect(result.feedFailures).toBe(0);
    expect(result.inserted).toBe(2);
  });

  it("marks an empty feed as failed when no fallback can supply evidence", async () => {
    const db = makeFakeDb();
    const result = await runIngestForTopic(
      {
        ...makeTopic(),
        query: {
          rssSources: [{ url: "https://example.test/empty.xml" }],
        },
      },
      {
        db,
        fetcher: {
          async fetchText() { throw new Error("unexpected legacy feed request"); },
          async fetchFeed() {
            return {
              status: 200,
              body: "<?xml version=\"1.0\"?><rss version=\"2.0\"><channel><title>Empty</title></channel></rss>",
              etag: '"empty-v1"',
              lastModified: null,
            };
          },
          async fetchHtml() { return "<article><p>unused</p></article>"; },
        },
        embedder: createStubEmbedder(8),
        snapshotStore: new InMemorySnapshotStore(),
      },
    );

    expect(result.status).toBe("failed");
    expect(result.feedFailures).toBe(1);
    expect(result.inserted).toBe(0);
    expect(result.errors).toContain("RSS parse failed: https://example.test/empty.xml");
    expect(db.state.feedCache.get(feedCacheKey(makeTopic().slug, "https://example.test/empty.xml"))).toMatchObject({
      lastStatus: 200,
      lastError: "Feed contained no parseable dated items",
      etag: null,
    });
  });

  it("falls back when a valid primary feed has no current topic evidence", async () => {
    const db = makeFakeDb();
    const calls: string[] = [];
    const stalePrimary = `<?xml version="1.0"?><rss version="2.0"><channel>
      <item><title>Old unrelated technology update</title><link>https://example.test/old</link><pubDate>Thu, 20 Aug 2026 12:00:00 +0000</pubDate></item>
    </channel></rss>`;
    const result = await runIngestForTopic(
      {
        ...makeTopic(),
        query: {
          rssSources: [{
            url: "https://example.test/stale.xml",
            fallbackUrls: ["https://example.test/current.xml"],
          }],
        },
      },
      {
        db,
        fetcher: {
          async fetchText() { throw new Error("unexpected legacy feed request"); },
          async fetchFeed(url) {
            calls.push(url);
            return {
              status: 200,
              body: url.endsWith("stale.xml") ? stalePrimary : RSS,
              etag: url.endsWith("stale.xml") ? '"stale-v1"' : null,
              lastModified: null,
            };
          },
          async fetchHtml() { return fakeFetcher.fetchHtml("https://www.reuters.com/article"); },
        },
        embedder: createStubEmbedder(8),
        snapshotStore: new InMemorySnapshotStore(),
        now: () => new Date("2026-08-29T13:00:00Z"),
      },
    );

    expect(calls).toEqual([
      "https://example.test/stale.xml",
      "https://example.test/current.xml",
    ]);
    expect(result.feedFailures).toBe(0);
    expect(result.inserted).toBe(2);
    expect(db.state.feedCache.get(feedCacheKey(makeTopic().slug, "https://example.test/stale.xml"))?.etag).toBe('"stale-v1"');
  });

  it("checks a configured fallback after a primary 304", async () => {
    const db = makeFakeDb();
    db.state.feedCache.set(feedCacheKey(makeTopic().slug, "https://example.test/stale.xml"), {
      feedUrl: feedCacheKey(makeTopic().slug, "https://example.test/stale.xml"),
      etag: '"unchanged-stale"',
      lastModified: null,
      checkedAt: new Date("2026-08-29T12:00:00Z"),
      lastStatus: 200,
      lastError: null,
    });
    const calls: string[] = [];
    const result = await runIngestForTopic(
      {
        ...makeTopic(),
        query: {
          rssSources: [{
            url: "https://example.test/stale.xml",
            fallbackUrls: ["https://example.test/current.xml"],
          }],
        },
      },
      {
        db,
        fetcher: {
          async fetchText() { throw new Error("unexpected legacy feed request"); },
          async fetchFeed(url) {
            calls.push(url);
            if (url.endsWith("stale.xml")) {
              return { status: 304, body: null, etag: '"unchanged-stale"', lastModified: null };
            }
            return { status: 200, body: RSS, etag: null, lastModified: null };
          },
          async fetchHtml() { return fakeFetcher.fetchHtml("https://www.reuters.com/article"); },
        },
        embedder: createStubEmbedder(8),
        snapshotStore: new InMemorySnapshotStore(),
        now: () => new Date("2026-08-29T13:00:00Z"),
      },
    );

    expect(calls).toEqual([
      "https://example.test/stale.xml",
      "https://example.test/current.xml",
    ]);
    expect(result.feedsNotModified).toBe(0);
    expect(result.inserted).toBe(2);
  });

  it("reapplies topic filtering to a broad fallback", async () => {
    const db = makeFakeDb();
    const fallbackFeed = `<?xml version="1.0"?><rss version="2.0"><channel>
      <item><title>Global markets rise after central bank decision</title><link>https://example.test/markets</link><pubDate>Sat, 29 Aug 2026 12:00:00 +0000</pubDate></item>
      <item><title>Ukraine infrastructure receives emergency support</title><link>https://example.test/ukraine</link><pubDate>Sat, 29 Aug 2026 12:05:00 +0000</pubDate></item>
    </channel></rss>`;
    const result = await runIngestForTopic(
      {
        ...makeTopic(),
        query: {
          rssSources: [{
            url: "https://example.test/scoped.xml",
            keywordFilter: false,
            fallbackKeywordFilter: true,
            fallbackUrls: ["https://example.test/broad.xml"],
          }],
          keywords: ["ukraine", "russia", "pokrovsk"],
        },
      },
      {
        db,
        fetcher: {
          async fetchText() { throw new Error("unexpected legacy feed request"); },
          async fetchFeed(url) {
            if (url.endsWith("scoped.xml")) {
              return { status: 200, body: "<?xml version=\"1.0\"?><rss version=\"2.0\"><channel><item><title>Old scoped Ukraine update</title><link>https://example.test/old-scoped</link><pubDate>Thu, 20 Aug 2026 12:00:00 +0000</pubDate></item></channel></rss>", etag: null, lastModified: null };
            }
            return { status: 200, body: fallbackFeed, etag: null, lastModified: null };
          },
          async fetchHtml() { return "<article><p>Ukraine infrastructure update with enough detail for the evidence record.</p></article>"; },
        },
        embedder: createStubEmbedder(8),
        snapshotStore: new InMemorySnapshotStore(),
        now: () => new Date("2026-08-29T13:00:00Z"),
      },
    );

    expect(result.inserted).toBe(1);
    expect(db.state.articles[0]?.title).toBe("Ukraine infrastructure receives emergency support");
  });

  it("does not let a parse-failed validator bypass fallback retries", async () => {
    const db = makeFakeDb();
    const primaryValidators: Array<string | null> = [];
    const calls: string[] = [];
    const result = await runIngestForTopic(
      {
        ...makeTopic(),
        query: {
          rssSources: [{
            url: "https://example.test/retired.xml",
            fallbackUrls: ["https://example.test/replacement.xml"],
          }],
        },
      },
      {
        db,
        fetcher: {
          async fetchText() { throw new Error("unexpected legacy feed request"); },
          async fetchFeed(url, validators) {
            calls.push(url);
            if (url.endsWith("retired.xml")) {
              primaryValidators.push(validators?.etag ?? null);
              if (validators?.etag === '"bad-v1"') {
                return { status: 304, body: null, etag: '"bad-v1"', lastModified: null };
              }
              return { status: 200, body: "<html><body>retired feed</body></html>", etag: '"bad-v1"', lastModified: null };
            }
            return { status: 200, body: RSS, etag: null, lastModified: null };
          },
          async fetchHtml(url) { return fakeFetcher.fetchHtml(url); },
        },
        embedder: createStubEmbedder(8),
        snapshotStore: new InMemorySnapshotStore(),
      },
    );

    // A second run must make the same primary attempt without the bad
    // validator, then use the ordered replacement again.
    await runIngestForTopic(
      {
        ...makeTopic(),
        query: {
          rssSources: [{
            url: "https://example.test/retired.xml",
            fallbackUrls: ["https://example.test/replacement.xml"],
          }],
        },
      },
      {
        db,
        fetcher: {
          async fetchText() { throw new Error("unexpected legacy feed request"); },
          async fetchFeed(url, validators) {
            calls.push(url);
            if (url.endsWith("retired.xml")) {
              primaryValidators.push(validators?.etag ?? null);
              if (validators?.etag === '"bad-v1"') {
                return { status: 304, body: null, etag: '"bad-v1"', lastModified: null };
              }
              return { status: 200, body: "<html><body>retired feed</body></html>", etag: '"bad-v1"', lastModified: null };
            }
            return { status: 200, body: RSS, etag: null, lastModified: null };
          },
          async fetchHtml(url) { return fakeFetcher.fetchHtml(url); },
        },
        embedder: createStubEmbedder(8),
        snapshotStore: new InMemorySnapshotStore(),
      },
    );

    expect(result.feedFailures).toBe(0);
    expect(primaryValidators).toEqual([null, null]);
    expect(calls).toEqual([
      "https://example.test/retired.xml",
      "https://example.test/replacement.xml",
      "https://example.test/retired.xml",
      "https://example.test/replacement.xml",
    ]);
  });

  it("caps feeds by newest publication date instead of trusting archive order", async () => {
    const db = makeFakeDb();
    const feed = `<?xml version="1.0"?><rss version="2.0"><channel>
      <item><title>Old archive item</title><link>https://example.test/old</link><pubDate>Thu, 27 Aug 2026 12:00:00 +0000</pubDate></item>
      <item><title>New item hidden after archive entry</title><link>https://example.test/new</link><pubDate>Sat, 29 Aug 2026 12:00:00 +0000</pubDate></item>
    </channel></rss>`;
    const result = await runIngestForTopic(
      { ...makeTopic(), query: { rssSources: [{ url: "https://example.test/archive.xml", maxItems: 1 }] } },
      {
        db,
        fetcher: {
          async fetchText() { throw new Error("unexpected legacy feed request"); },
          async fetchFeed() { return { status: 200, body: feed, etag: null, lastModified: null }; },
          async fetchHtml(url) { return `<article><p>Article text for ${url}.</p></article>`; },
        },
        embedder: createStubEmbedder(8),
        snapshotStore: new InMemorySnapshotStore(),
      },
    );

    expect(result.inserted).toBe(1);
    expect(db.state.articles[0]?.title).toBe("New item hidden after archive entry");
  });

  it("reports partial source health when RSS fails but discovery still succeeds", async () => {
    const db = makeFakeDb();
    const result = await runIngestForTopic(
      {
        ...makeTopic("ai-regulation"),
        query: {
          rssSources: [{ url: "https://example.test/retired.xml" }],
          newsApi: { query: "OpenAI" },
        },
      },
      {
        db,
        newsApiKey: "secret-test-key",
        fetcher: {
          async fetchText() { throw new Error("unexpected legacy feed request"); },
          async fetchFeed() { return { status: 503, body: null, etag: null, lastModified: null }; },
          async fetchJson() {
            return {
              status: "ok",
              articles: [{
                title: "Discovery result",
                url: "https://www.reuters.com/world/discovery-result",
                publishedAt: "2026-08-29T12:00:00Z",
                description: "Discovery article text.",
              }],
            };
          },
          async fetchHtml() { return "<article><p>Discovery article full text for the briefing.</p></article>"; },
        },
        embedder: createStubEmbedder(8),
        snapshotStore: new InMemorySnapshotStore(),
        now: () => new Date("2026-08-29T13:00:00Z"),
      },
    );

    expect(result.status).toBe("partial");
    expect(result.feedFailures).toBe(1);
    expect(result.newsApiFailures).toBe(0);
    expect(result.inserted).toBe(1);
  });

  it("marks dropped items when an outlet cannot be resolved", async () => {
    const fullDb = makeFakeDb();
    const { createOutlet: _createOutlet, ...db } = fullDb;
    const result = await runIngestForTopic(
      { ...makeTopic(), query: { rssFeeds: ["https://example.test/feed.xml"] } },
      {
        db,
        fetcher: {
          async fetchText() { throw new Error("unexpected legacy feed request"); },
          async fetchFeed() {
            return {
              status: 200,
              body: `<?xml version="1.0"?><rss version="2.0"><channel><item>
                <title>Unresolved source item</title>
                <link>https://unresolved.example/story</link>
                <pubDate>Sat, 29 Aug 2026 12:00:00 +0000</pubDate>
              </item></channel></rss>`,
              etag: null,
              lastModified: null,
            };
          },
          async fetchHtml() { throw new Error("should not fetch an unresolved outlet"); },
        },
        embedder: createStubEmbedder(8),
        snapshotStore: new InMemorySnapshotStore(),
      },
    );

    expect(result.status).toBe("partial");
    expect(result.unknownOutlets).toBe(0);
    expect(result.unresolvedOutlets).toBe(1);
    expect(result.inserted).toBe(0);
  });

  it("ingests optional News API discovery results without putting the key in the URL", async () => {
    const db = makeFakeDb();
    let requestUrl = "";
    let requestHeaders: Record<string, string> | undefined;
    const result = await runIngestForTopic(
      {
        ...makeTopic("ai-regulation"),
        query: {
          newsApi: {
            query: "OpenAI OR Anthropic",
            language: "en",
            pageSize: 25,
          },
        },
      },
      {
        db,
        newsApiKey: "secret-test-key",
        fetcher: {
          async fetchText() {
            throw new Error("unexpected legacy feed request");
          },
          async fetchJson(url, headers) {
            requestUrl = url;
            requestHeaders = headers;
            return {
              status: "ok",
              articles: [{
                source: { id: "reuters", name: "Reuters" },
                author: "Reporter",
                title: "OpenAI announces a new safety evaluation",
                description: "The company published a new evaluation framework.",
                url: "https://www.reuters.com/technology/openai-safety-evaluation/",
                publishedAt: "2026-08-29T12:00:00Z",
                content: null,
              }],
            };
          },
          async fetchHtml() {
            return "<article><p>OpenAI published a new safety evaluation framework for frontier systems.</p></article>";
          },
        },
        embedder: createStubEmbedder(8),
        snapshotStore: new InMemorySnapshotStore(),
        now: () => new Date("2026-08-29T13:00:00Z"),
      },
    );

    expect(requestUrl).toContain("https://newsapi.org/v2/everything?");
    expect(requestUrl).toContain("q=OpenAI+OR+Anthropic");
    expect(requestUrl).not.toContain("secret-test-key");
    expect(requestHeaders).toEqual({ "x-api-key": "secret-test-key" });
    expect(result).toMatchObject({
      newsApiFetched: 1,
      newsApiFailures: 0,
      inserted: 1,
      embedded: 1,
    });
  });

  it("does not cache a malformed non-empty News API response as a healthy empty result", async () => {
    const db = makeFakeDb();
    const result = await runIngestForTopic(
      {
        ...makeTopic("ai-regulation"),
        query: { newsApi: { query: "OpenAI", refreshIntervalMinutes: 60 } },
      },
      {
        db,
        newsApiKey: "secret-test-key",
        fetcher: {
          async fetchText() { throw new Error("unexpected legacy feed request"); },
          async fetchJson() {
            return {
              status: "ok",
              totalResults: 1,
              articles: [{ title: "[Removed]", url: null, publishedAt: null }],
            };
          },
          async fetchHtml() { throw new Error("unexpected article request"); },
        },
        embedder: createStubEmbedder(8),
        snapshotStore: new InMemorySnapshotStore(),
        now: () => new Date("2026-08-29T13:00:00Z"),
      },
    );

    expect(result).toMatchObject({
      status: "failed",
      newsApiFailures: 1,
      newsApiFetched: 0,
      inserted: 0,
    });
    expect([...db.state.feedCache.values()][0]).toMatchObject({
      lastStatus: null,
      lastError: "News API returned results but no usable articles",
    });
  });

  it("pages through high-volume News API results and records a bounded truncation", async () => {
    const db = makeFakeDb();
    const requestedPages: number[] = [];
    const titles = [
      "Frontier safety audit",
      "Compute investment expands",
      "Policy filing challenges",
      "Training data update",
    ];
    const makePage = (page: number) => ({
      status: "ok",
      totalResults: 5,
      articles: [0, 1].map((offset) => ({
        source: { id: "discovery-desk", name: "Discovery Desk" },
        title: titles[(page - 1) * 2 + offset],
        url: `https://discovery.example/story-${page}-${offset}`,
        publishedAt: `2026-08-29T${String(12 - page).padStart(2, "0")}:${String(offset).padStart(2, "0")}:00Z`,
        description: "A discovery result with enough source context for ingestion.",
      })),
    });
    const result = await runIngestForTopic(
      {
        ...makeTopic("ai-regulation"),
        query: { newsApi: { query: "OpenAI", pageSize: 2, maxPages: 2 } },
      },
      {
        db,
        newsApiKey: "secret-test-key",
        fetcher: {
          async fetchText() { throw new Error("unexpected legacy feed request"); },
          async fetchJson(url) {
            const page = Number(new URL(url).searchParams.get("page"));
            requestedPages.push(page);
            return makePage(page);
          },
          async fetchHtml(url) { return `<article><p>Full discovery evidence for ${url}, with enough detail for an embedding.</p></article>`; },
        },
        embedder: createStubEmbedder(8),
        snapshotStore: new InMemorySnapshotStore(),
        now: () => new Date("2026-08-29T13:00:00Z"),
      },
    );

    expect(requestedPages).toEqual([1, 2]);
    expect(result).toMatchObject({
      status: "partial",
      newsApiFetched: 4,
      newsApiPagesFetched: 2,
      newsApiResultsTruncated: 1,
      newsApiPartialFailures: 0,
      inserted: 4,
    });
    expect(db.state.outlets.find((outlet) => outlet.domain === "discovery.example")?.name).toBe("Discovery Desk");
  });

  it("keeps page-one News API results when a later page fails", async () => {
    const db = makeFakeDb();
    const requestedPages: number[] = [];
    const result = await runIngestForTopic(
      {
        ...makeTopic("ai-regulation"),
        query: { newsApi: { query: "OpenAI", pageSize: 2, maxPages: 3 } },
      },
      {
        db,
        newsApiKey: "secret-test-key",
        fetcher: {
          async fetchText() { throw new Error("unexpected legacy feed request"); },
          async fetchJson(url) {
            const page = Number(new URL(url).searchParams.get("page"));
            requestedPages.push(page);
            if (page === 2) throw new Error("temporary News API quota response");
            const titles = ["Safety audit confirms changes", "Compute investment shifts direction"];
            return {
              status: "ok",
              totalResults: 5,
              articles: [0, 1].map((offset) => ({
                title: titles[offset],
                url: `https://discovery.example/first-page-${offset}`,
                publishedAt: `2026-08-29T12:${String(offset).padStart(2, "0")}:00Z`,
                description: "A page-one discovery result with enough source context.",
              })),
            };
          },
          async fetchHtml(url) { return `<article><p>Full discovery evidence for ${url}, with enough detail for an embedding.</p></article>`; },
        },
        embedder: createStubEmbedder(8),
        snapshotStore: new InMemorySnapshotStore(),
        now: () => new Date("2026-08-29T13:00:00Z"),
      },
    );

    expect(requestedPages).toEqual([1, 2]);
    expect(result).toMatchObject({
      status: "partial",
      newsApiFetched: 2,
      newsApiPagesFetched: 1,
      newsApiFailures: 0,
      newsApiPartialFailures: 1,
      newsApiResultsTruncated: 0,
      inserted: 2,
    });
    expect([...db.state.feedCache.values()][0]?.lastStatus).toBeNull();
  });

  it("throttles successful News API discovery per query while keeping the result auditable", async () => {
    const db = makeFakeDb();
    let now = new Date("2026-08-29T13:00:00Z");
    let apiCalls = 0;
    const topic = {
      ...makeTopic("ai-regulation"),
      query: {
        newsApi: { query: "OpenAI", refreshIntervalMinutes: 60 },
      },
    };
    const deps = {
      db,
      newsApiKey: "secret-test-key",
      fetcher: {
        async fetchText() { throw new Error("unexpected legacy feed request"); },
        async fetchJson() {
          apiCalls += 1;
          return {
            status: "ok",
            articles: [{
              title: "OpenAI publishes a safety update",
              url: "https://www.reuters.com/technology/openai-update",
              publishedAt: "2026-08-29T12:00:00Z",
              description: "A new safety update was published.",
            }],
          };
        },
        async fetchHtml() { return "<article><p>OpenAI published a new safety update for frontier systems.</p></article>"; },
      },
      embedder: createStubEmbedder(8),
      snapshotStore: new InMemorySnapshotStore(),
      now: () => now,
    };

    const first = await runIngestForTopic(topic, deps);
    now = new Date("2026-08-29T13:15:00Z");
    const second = await runIngestForTopic(topic, deps);

    expect(first.newsApiFetched).toBe(1);
    expect(second.newsApiNotModified).toBe(1);
    expect(second.newsApiFetched).toBe(0);
    expect(apiCalls).toBe(1);
  });

  it("keeps the credential-free RSS lane healthy when the optional API key is absent", async () => {
    const result = await runIngestForTopic(
      {
        ...makeTopic(),
        query: { rssFeeds: ["https://example.test/feed.xml"], newsApi: { query: "Ukraine" } },
      },
      { db: makeFakeDb(), fetcher: fakeFetcher, embedder: createStubEmbedder(8), snapshotStore: new InMemorySnapshotStore() },
    );

    expect(result.newsApiFailures).toBe(0);
    expect(result.newsApiConfigured).toBe(1);
    expect(result.newsApiSkipped).toBe(1);
    expect(result.status).toBe("ok");
  });

  it("fails closed when a topic has no active collection source", async () => {
    const result = await runIngestForTopic(
      { ...makeTopic(), query: { keywords: ["ukraine"] } },
      {
        db: makeFakeDb(),
        fetcher: fakeFetcher,
        embedder: createStubEmbedder(8),
        snapshotStore: new InMemorySnapshotStore(),
      },
    );

    expect(result).toMatchObject({
      status: "failed",
      fetched: 0,
      newsApiConfigured: 0,
      newsApiSkipped: 0,
    });
    expect(result.errors).toContain("No RSS or active discovery sources are configured");
  });

  it("matches topic terms found in a feed category or article URL", async () => {
    const db = makeFakeDb();
    const result = await runIngestForTopic(
      {
        ...makeTopic("energy-transition"),
        query: { rssFeeds: ["https://example.test/feed.xml"], keywords: ["ukraine"] },
      },
      {
        db,
        fetcher: {
          async fetchText() {
            return `<?xml version="1.0"?><rss version="2.0"><channel><item>
              <title>Overnight update</title>
              <link>https://example.test/ukraine/report</link>
              <category>Europe</category>
              <pubDate>Sat, 29 Aug 2026 12:00:00 +0000</pubDate>
            </item></channel></rss>`;
          },
          async fetchHtml() {
            return "<article><p>Article text from a source whose headline was abbreviated by the feed.</p></article>";
          },
        },
        embedder: createStubEmbedder(8),
        snapshotStore: new InMemorySnapshotStore(),
        now: () => new Date("2026-08-29T13:00:00Z"),
      },
    );

    expect(result.inserted).toBe(1);
  });

  it("applies the source cap after relevance filtering so broad feeds keep older matches", async () => {
    const db = makeFakeDb();
    const feed = `<?xml version="1.0"?><rss version="2.0"><channel>
      <item><title>Unrelated market headline</title><link>https://example.test/market</link><pubDate>Sat, 29 Aug 2026 12:59:00 +0000</pubDate></item>
      <item><title>Another unrelated headline</title><link>https://example.test/other</link><pubDate>Sat, 29 Aug 2026 12:58:00 +0000</pubDate></item>
      <item><title>Ukraine infrastructure update</title><link>https://example.test/ukraine/update</link><pubDate>Sat, 29 Aug 2026 12:57:00 +0000</pubDate></item>
    </channel></rss>`;
    const result = await runIngestForTopic(
      {
        ...makeTopic("russia-ukraine-war"),
        query: {
          keywords: ["ukraine"],
          rssSources: [{ url: "https://example.test/broad.xml", maxItems: 1 }],
          maxAgeHours: 72,
        },
      },
      {
        db,
        fetcher: {
          async fetchText() { return feed; },
          async fetchHtml() { return "<article><p>Ukraine infrastructure update with enough detail for the evidence record.</p></article>"; },
        },
        embedder: createStubEmbedder(8),
        snapshotStore: new InMemorySnapshotStore(),
        now: () => new Date("2026-08-29T13:00:00Z"),
      },
    );

    expect(result.fetched).toBe(3);
    expect(result.selected).toBe(1);
    expect(result.inserted).toBe(1);
    expect(db.state.articles[0]?.canonicalUrl).toBe("https://example.test/ukraine/update");
  });

  it("keeps the feed excerpt and discovers an unknown outlet when HTML is unavailable", async () => {
    const db = makeFakeDb();
    const createOutlet = db.createOutlet!.bind(db);
    let failedOutletAttempts = 0;
    db.createOutlet = async (row) => {
      if (failedOutletAttempts < 2) {
        failedOutletAttempts += 1;
        throw new Error("temporary outlet write failure");
      }
      return createOutlet(row);
    };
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
      status: "ok",
      fetched: 1,
      inserted: 1,
      embedded: 1,
      articleFetchFailures: 1,
      unknownOutlets: 1,
      unresolvedOutlets: 0,
      snapshots: 0,
      snapshotFailures: 0,
    });
    expect(result.errors).toContain("Article fetch failed: https://new-outlet.example/articles/ukraine-damage");
    expect(failedOutletAttempts).toBe(2);
    expect(db.state.articles[0]?.excerpt).toContain("Ukraine infrastructure was damaged");
    expect(db.state.outlets.some((outlet) => outlet.domain === "new-outlet.example")).toBe(true);
  });

  it("uses a canonical display name for a newly discovered first-party outlet", async () => {
    const db = makeFakeDb();
    const result = await runIngestForTopic(
      {
        ...makeTopic(),
        query: {
          rssFeeds: ["https://example.test/known-feed.xml"],
          rssSources: [{ url: "https://example.test/known-feed.xml", sourceKind: "first_party" }],
        },
      },
      {
        db,
        fetcher: {
          async fetchText() {
            return `<?xml version="1.0"?><rss version="2.0"><channel><item>
              <title>Research release</title>
              <link>https://openai.com/news/research-release</link>
              <pubDate>Sat, 29 Aug 2026 12:00:00 +0000</pubDate>
            </item></channel></rss>`;
          },
          async fetchHtml() {
            return "<article><p>First-party research evidence with enough text to persist and analyze safely.</p></article>";
          },
        },
        embedder: createStubEmbedder(8),
        snapshotStore: new InMemorySnapshotStore(),
      },
    );

    expect(result.inserted).toBe(1);
    expect(db.state.outlets.find((outlet) => outlet.domain === "openai.com")?.name).toBe("OpenAI");
    expect(db.state.outlets.find((outlet) => outlet.domain === "openai.com")?.sourceKind).toBe("first_party");
  });

  it("uses canonical display names for newly discovered public evidence sources", async () => {
    const db = makeFakeDb();
    const result = await runIngestForTopic(
      {
        ...makeTopic(),
        query: {
          rssSources: [{ url: "https://example.test/known-feed.xml", sourceKind: "government" }],
        },
      },
      {
        db,
        fetcher: {
          async fetchText() {
            return `<?xml version="1.0"?><rss version="2.0"><channel><item>
              <title>Institutional update</title>
              <link>https://news.un.org/story/ukraine-update</link>
              <pubDate>Sat, 29 Aug 2026 12:00:00 +0000</pubDate>
            </item></channel></rss>`;
          },
          async fetchHtml() {
            return "<article><p>Institutional reporting with enough detail to persist as evidence and create a durable snapshot.</p></article>";
          },
        },
        embedder: createStubEmbedder(8),
        snapshotStore: new InMemorySnapshotStore(),
      },
    );

    expect(result.inserted).toBe(1);
    expect(db.state.outlets.find((outlet) => outlet.domain === "news.un.org")).toMatchObject({
      name: "UN News",
      sourceKind: "government",
    });
  });

  it("backfills a row whose first article scrape failed instead of deduping it forever", async () => {
    const db = makeFakeDb();
    const snapshotStore = new InMemorySnapshotStore();
    const embedder = createStubEmbedder(8);
    let htmlAttempts = 0;
    const fetcher = {
      async fetchText(url: string) {
        return fakeFetcher.fetchText(url);
      },
      async fetchHtml(url: string) {
        htmlAttempts += 1;
        if (htmlAttempts === 1) throw new Error("temporary publisher outage");
        return `<article><p>Recovered article text for ${url}. Officials published enough detail to repair the stored evidence and create a durable embedding.</p></article>`;
      },
    };

    const first = await runIngestForTopic(makeTopic(), { db, fetcher, embedder, snapshotStore });
    const second = await runIngestForTopic(makeTopic(), { db, fetcher, embedder, snapshotStore });

    expect(first.articleFetchFailures).toBe(1);
    expect(first.inserted).toBe(2);
    expect(second).toMatchObject({
      backfillAttempts: 1,
      backfilled: 1,
      backfillFailures: 0,
      articleFetchFailures: 0,
      snapshots: 1,
      embedded: 1,
      inserted: 0,
      deduped: 3,
      status: "ok",
    });
    // The syndication pointer intentionally references the original article
    // and does not receive a duplicate snapshot of its own.
    expect(snapshotStore.size()).toBe(2);
  });

  it("does not rewrite unchanged content during an embedding-only backfill", async () => {
    const db = makeFakeDb();
    const deps = {
      db,
      fetcher: fakeFetcher,
      embedder: createStubEmbedder(8),
      snapshotStore: new InMemorySnapshotStore(),
      now: () => new Date("2026-08-29T13:00:00Z"),
    };

    await runIngestForTopic(makeTopic(), deps);
    const contentUpdatesBeforeBackfill = db.counters.contentUpdates;
    db.state.embeddings.length = 0;
    const result = await runIngestForTopic(makeTopic(), deps);

    expect(result).toMatchObject({
      backfillAttempts: 2,
      backfilled: 2,
      embedded: 2,
      backfillFailures: 0,
    });
    expect(db.counters.contentUpdates).toBe(contentUpdatesBeforeBackfill);
  });

  it("retries transient writes and persists the final topic run outcome", async () => {
    const db = makeFakeDb({ topics: [makeTopic()] });
    const baseEmbedder = createStubEmbedder(8);
    let snapshotAttempts = 0;
    let embeddingAttempts = 0;
    let cacheAttempts = 0;
    const upsertFeedCache = db.upsertFeedCache!.bind(db);
    db.upsertFeedCache = async (row) => {
      cacheAttempts += 1;
      if (cacheAttempts < 3) throw new Error("temporary feed cache error");
      await upsertFeedCache(row);
    };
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
        embeddingAttempts += 1;
        if (embeddingAttempts === 1) throw new Error("temporary embedding error");
        return baseEmbedder.embedBatch(texts);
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
    expect(embeddingAttempts).toBe(2);
    expect(cacheAttempts).toBe(3);
    expect(db.state.ingestRuns).toHaveLength(1);
    expect(db.state.ingestRuns[0]).toMatchObject({ status: "ok", errors: [] });
    expect(db.state.ingestRuns[0]?.finishedAt).toBeInstanceOf(Date);
  });
});
