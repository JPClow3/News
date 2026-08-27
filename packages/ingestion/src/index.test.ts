import { describe, expect, it } from "vitest";
import { InMemorySnapshotStore } from "./snapshot";
import { createStubEmbedder } from "./embeddings";
import { runIngestForTopic, type IngestDatabase, type OutletRecord, type TopicRecord } from "./index";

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
    wordCount: number | null;
    dedupeOf: string | null;
  }>;
  embeddings: Array<{ articleId: string; embedding: number[]; model: string }>;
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
    async listRecentArticles(topicId, since) {
      return state.articles
        .filter((a) => a.topicId === topicId && a.publishedAt.getTime() >= since.getTime())
        .map((a) => ({ id: a.id, title: a.title, canonicalUrl: a.canonicalUrl }));
    },
    async insertArticle(row) {
      if (state.articles.find((a) => a.canonicalUrl === row.canonicalUrl)) {
        return state.articles.find((a) => a.canonicalUrl === row.canonicalUrl)!.id;
      }
      const id = `art-${nextId++}`;
      state.articles.push({ ...row, id });
      counters.inserted += 1;
      return id;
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
      return id;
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
});
