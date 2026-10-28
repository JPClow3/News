import { desc, eq, inArray } from "drizzle-orm";
import { createDb } from "@news/db";
import * as schema from "@news/db/schema";
import { feedCacheKey, newsApiCacheKey, normalizeNewsApiSources, type TopicQuery } from "@news/ingestion";

export type PipelineCheckStatus = "ok" | "partial" | "failed" | "running" | "interrupted" | "stale" | "missing";

type StoredRunStatus = "running" | "ok" | "partial" | "failed";

type PipelineRun = {
  startedAt: Date;
  finishedAt: Date | null;
  status: StoredRunStatus;
  metrics: Record<string, number>;
  errors: string[];
};

export type PipelineRunSummary = {
  status: PipelineCheckStatus;
  lastRunStatus: StoredRunStatus | null;
  startedAt: string | null;
  finishedAt: string | null;
  metrics: Record<string, number>;
  errorCount: number;
};

export type PipelineSourceStatus = "ok" | "failed" | "stale" | "missing";

/** Transport/cache state for one configured collection lane. */
export type PipelineSourceHealth = {
  url: string;
  status: PipelineSourceStatus;
  checkedAt: string | null;
  httpStatus: number | null;
  hadError: boolean;
};

export type PipelineTopicHealth = {
  topicSlug: string;
  sources: PipelineSourceHealth[];
  ingest: PipelineRunSummary;
  intelligence: {
    cluster: PipelineRunSummary;
    analyze: PipelineRunSummary;
    brief: PipelineRunSummary;
  };
};

export type PipelineHealth = {
  status: "ok" | "degraded" | "failed";
  generatedAt: string;
  topics: PipelineTopicHealth[];
};

/** One 2-hour cron interval, plus slack so a slow run is not marked stale before the next tick. A missed interval still goes stale. */
export const INGEST_FRESHNESS_MS = 150 * 60 * 1_000;
export const INTELLIGENCE_FRESHNESS_MS = 3 * 60 * 60 * 1_000;

type FeedCacheSummary = {
  checkedAt: Date;
  lastStatus: number | null;
  lastError: string | null;
};

export function summarizeFeedCache(
  feedUrl: string,
  cache: FeedCacheSummary | null | undefined,
  now: Date,
  freshnessMs = INGEST_FRESHNESS_MS,
): PipelineSourceHealth {
  if (!cache) {
    return { url: feedUrl, status: "missing", checkedAt: null, httpStatus: null, hadError: false };
  }
  const ageMs = Math.max(0, now.getTime() - cache.checkedAt.getTime());
  const successfulResponse = (cache.lastStatus === 304 || (cache.lastStatus !== null && cache.lastStatus >= 200 && cache.lastStatus < 300))
    && !cache.lastError;
  return {
    url: feedUrl,
    status: !successfulResponse ? "failed" : ageMs > freshnessMs ? "stale" : "ok",
    checkedAt: cache.checkedAt.toISOString(),
    httpStatus: cache.lastStatus,
    hadError: Boolean(cache.lastError),
  };
}

export function topicHasNoHealthyFeed(sources: PipelineSourceHealth[]): boolean {
  return sources.length === 0 || sources.every((source) => source.status !== "ok");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

type ConfiguredCollectionSource = {
  cacheKey: string;
  displayUrl: string;
};

function configuredCollectionSources(topicSlug: string, query: unknown): ConfiguredCollectionSource[] {
  const parsedQuery: TopicQuery = isRecord(query) ? query as TopicQuery : {};
  const sources: ConfiguredCollectionSource[] = [];
  const seen = new Set<string>();
  const add = (cacheKey: string, displayUrl: string) => {
    if (seen.has(cacheKey)) return;
    seen.add(cacheKey);
    sources.push({ cacheKey, displayUrl });
  };
  const addFeed = (value: unknown) => {
    if (typeof value === "string" && /^https?:\/\//i.test(value)) add(feedCacheKey(topicSlug, value), value);
  };
  if (Array.isArray(parsedQuery.rssFeeds)) {
    for (const url of parsedQuery.rssFeeds) addFeed(url);
  }
  if (Array.isArray(parsedQuery.rssSources)) {
    for (const source of parsedQuery.rssSources) {
      if (!isRecord(source)) continue;
      addFeed(source.url);
      if (Array.isArray(source.fallbackUrls)) {
        for (const url of source.fallbackUrls) addFeed(url);
      }
    }
  }
  for (const source of normalizeNewsApiSources(parsedQuery)) {
    const cacheKey = newsApiCacheKey(source, parsedQuery);
    add(cacheKey, `newsapi:${source.query}`);
  }
  return sources;
}

export function summarizePipelineRun(
  run: PipelineRun | null,
  now: Date,
  freshnessMs: number,
): PipelineRunSummary {
  if (!run) {
    return {
      status: "missing",
      lastRunStatus: null,
      startedAt: null,
      finishedAt: null,
      metrics: {},
      errorCount: 0,
    };
  }

  const anchor = run.finishedAt ?? run.startedAt;
  const ageMs = Math.max(0, now.getTime() - anchor.getTime());
  const status: PipelineCheckStatus = run.status === "running"
    ? ageMs > freshnessMs ? "interrupted" : "running"
    : ageMs > freshnessMs ? "stale" : run.status;

  return {
    status,
    lastRunStatus: run.status,
    startedAt: run.startedAt.toISOString(),
    finishedAt: run.finishedAt?.toISOString() ?? null,
    metrics: run.metrics,
    errorCount: run.errors.length,
  };
}

export function pipelineStatus(statuses: PipelineCheckStatus[]): PipelineHealth["status"] {
  if (statuses.some((status) => status === "failed" || status === "interrupted")) return "failed";
  return statuses.every((status) => status === "ok") ? "ok" : "degraded";
}

function latestRunsByKey<T extends { topicId: string }>(
  rows: T[],
  key: (row: T) => string,
): Map<string, T> {
  const latest = new Map<string, T>();
  for (const row of rows) {
    const rowKey = key(row);
    if (!latest.has(rowKey)) latest.set(rowKey, row);
  }
  return latest;
}

export async function readPipelineHealth(
  db: ReturnType<typeof createDb>,
  now = new Date(),
): Promise<PipelineHealth> {
  const topics = await db
    .select({ id: schema.topics.id, slug: schema.topics.slug, query: schema.topics.query })
    .from(schema.topics)
    .where(eq(schema.topics.status, "active"))
    .orderBy(schema.topics.slug);
  const topicIds = topics.map((topic) => topic.id);
  if (topicIds.length === 0) {
    return { status: "ok", generatedAt: now.toISOString(), topics: [] };
  }

  const sourcesByTopic = new Map<string, ConfiguredCollectionSource[]>();
  const allSourceCacheKeys = new Set<string>();
  for (const topic of topics) {
    const sources = configuredCollectionSources(topic.slug, topic.query);
    sourcesByTopic.set(topic.id, sources);
    for (const source of sources) allSourceCacheKeys.add(source.cacheKey);
  }
  const feedCacheRows = allSourceCacheKeys.size === 0
    ? []
    : await db
        .select({
          feedUrl: schema.feedCache.feedUrl,
          checkedAt: schema.feedCache.checkedAt,
          lastStatus: schema.feedCache.lastStatus,
          lastError: schema.feedCache.lastError,
        })
        .from(schema.feedCache)
        .where(inArray(schema.feedCache.feedUrl, [...allSourceCacheKeys]));
  const feedCacheByUrl = new Map(feedCacheRows.map((row) => [row.feedUrl, row]));

  const ingestRows = await db
    .select({
      topicId: schema.ingestRuns.topicId,
      startedAt: schema.ingestRuns.startedAt,
      finishedAt: schema.ingestRuns.finishedAt,
      status: schema.ingestRuns.status,
      metrics: schema.ingestRuns.metrics,
      errors: schema.ingestRuns.errors,
    })
    .from(schema.ingestRuns)
    .where(inArray(schema.ingestRuns.topicId, topicIds))
    .orderBy(desc(schema.ingestRuns.startedAt))
    .limit(5_000);
  const intelligenceRows = await db
    .select({
      topicId: schema.intelligenceRuns.topicId,
      stage: schema.intelligenceRuns.stage,
      startedAt: schema.intelligenceRuns.startedAt,
      finishedAt: schema.intelligenceRuns.finishedAt,
      status: schema.intelligenceRuns.status,
      metrics: schema.intelligenceRuns.metrics,
      errors: schema.intelligenceRuns.errors,
    })
    .from(schema.intelligenceRuns)
    .where(inArray(schema.intelligenceRuns.topicId, topicIds))
    .orderBy(desc(schema.intelligenceRuns.startedAt))
    .limit(5_000);

  const latestIngest = latestRunsByKey(ingestRows, (row) => row.topicId);
  const latestIntelligence = latestRunsByKey(
    intelligenceRows,
    (row) => `${row.topicId}:${row.stage}`,
  );
  const topicHealth = topics.map((topic) => {
    const ingest = summarizePipelineRun(latestIngest.get(topic.id) ?? null, now, INGEST_FRESHNESS_MS);
    const cluster = summarizePipelineRun(latestIntelligence.get(`${topic.id}:cluster`) ?? null, now, INTELLIGENCE_FRESHNESS_MS);
    const analyze = summarizePipelineRun(latestIntelligence.get(`${topic.id}:analyze`) ?? null, now, INTELLIGENCE_FRESHNESS_MS);
    const brief = summarizePipelineRun(latestIntelligence.get(`${topic.id}:brief`) ?? null, now, INTELLIGENCE_FRESHNESS_MS);
    return {
      topicSlug: topic.slug,
      sources: (sourcesByTopic.get(topic.id) ?? []).map((source) => summarizeFeedCache(source.displayUrl, feedCacheByUrl.get(source.cacheKey), now)),
      ingest,
      intelligence: { cluster, analyze, brief },
    };
  });
  const statuses = topicHealth.flatMap((topic) => [
    topic.ingest.status,
    topic.intelligence.cluster.status,
    topic.intelligence.analyze.status,
    topic.intelligence.brief.status,
  ]);
  const stageStatus = pipelineStatus(statuses);
  const topicHasNoHealthySource = topicHealth.some((topic) => topicHasNoHealthyFeed(topic.sources));
  return {
    status: stageStatus === "ok" && topicHasNoHealthySource ? "degraded" : stageStatus,
    generatedAt: now.toISOString(),
    topics: topicHealth,
  };
}
