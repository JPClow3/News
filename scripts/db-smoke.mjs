import { createDatabaseAdapter, feedCacheKey, runIngestForTopic } from "../packages/ingestion/src/index.ts";
import { InMemorySnapshotStore } from "../packages/ingestion/src/snapshot.ts";
import { createNodeDb } from "../packages/db/src/node.ts";
import { seedDatabase } from "../packages/db/src/index.ts";
import { probeDatabaseReadiness } from "../apps/web/src/lib/server/database-readiness.ts";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is required for db:smoke");

const { db, close } = createNodeDb(connectionString);
try {
  const readiness = await probeDatabaseReadiness(db);
  if (readiness.database !== "ok" || readiness.schema !== "ok") {
    throw new Error(`Database is not ready after migrations: ${JSON.stringify(readiness)}`);
  }

  const seeded = await seedDatabase(db);
  if (seeded.topics < 3 || seeded.outlets < 1) {
    throw new Error(`Seed did not create the expected catalog: ${JSON.stringify(seeded)}`);
  }

  const ingestDb = createDatabaseAdapter(db);
  const topics = await ingestDb.listActiveTopics();
  const topic = topics.find((candidate) => candidate.slug === "russia-ukraine-war");
  if (!topic) throw new Error("Seed topic russia-ukraine-war was not found");

  const smokeUrl = "https://ci.example.test/news/persistence-smoke?utm_source=ci";
  const canonicalSmokeUrl = "https://ci.example.test/news/persistence-smoke";
  const now = new Date();
  const publishedAt = new Date(now.getTime() - 15 * 60 * 1_000);
  const feed = `<?xml version="1.0"?><rss version="2.0"><channel><title>CI smoke feed</title><item><title>Ukraine persistence smoke report</title><link>${smokeUrl}</link><guid>${smokeUrl}</guid><pubDate>${publishedAt.toUTCString()}</pubDate><description>CI verifies that a source headline reaches the real database adapter and durable snapshot path.</description></item></channel></rss>`;
  const html = `<html><head><title>Ukraine persistence smoke report</title></head><body><article><p>CI verifies the persisted article and its source evidence through the real database adapter.</p></article></body></html>`;
  const snapshotStore = new InMemorySnapshotStore();

  const result = await runIngestForTopic(
    {
      id: topic.id,
      slug: topic.slug,
      query: {
        rssFeeds: ["https://ci.example.test/feed.xml"],
        keywords: ["ukraine"],
        maxAgeHours: 72,
      },
    },
    {
      db: ingestDb,
      fetcher: {
        async fetchText() { return feed; },
        async fetchHtml() { return html; },
        async fetchFeed() {
          return { status: 200, body: feed, etag: '"ci-smoke-v1"', lastModified: null };
        },
      },
      embedder: {
        async embed() { return [0]; },
        async embedBatch() { return [[0]]; },
      },
      snapshotStore,
      skipEmbeddings: true,
      feedConcurrency: 1,
      now: () => now,
    },
  );

  const rows = await ingestDb.listRecentArticles(
    topic.id,
    new Date(now.getTime() - 60 * 60 * 1_000),
    50,
  );
  const article = rows.find((row) => row.canonicalUrl === canonicalSmokeUrl);
  if (!article) throw new Error("Smoke article was not persisted");
  if (article.sourceUrl !== smokeUrl) throw new Error("Smoke article source URL was not persisted");
  if (!article.snapshotKey) throw new Error("Smoke article snapshot key was not persisted");
  if (snapshotStore.size() !== 1) throw new Error(`Expected one snapshot, found ${snapshotStore.size()}`);

  const cache = await ingestDb.getFeedCache?.(feedCacheKey(topic.slug, "https://ci.example.test/feed.xml"));
  if (!cache || cache.lastStatus !== 200 || cache.lastError) {
    throw new Error(`Smoke feed cache was not acknowledged: ${JSON.stringify(cache)}`);
  }

  console.log(JSON.stringify({
    seed: seeded,
    readiness,
    ingest: {
      status: result.status,
      inserted: result.inserted,
      snapshots: result.snapshots,
      embeddingFailures: result.embeddingFailures,
    },
    article: {
      id: article.id,
      snapshotKey: article.snapshotKey,
      excerpt: article.excerpt,
    },
    feedCache: { status: cache.lastStatus, error: cache.lastError },
  }));
} finally {
  await close();
}
