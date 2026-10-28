import { describe, expect, it } from "vitest";
import { newsApiCacheKey, type TopicQuery } from "@news/ingestion";
import { INGEST_FRESHNESS_MS, pipelineStatus, readPipelineHealth, summarizeFeedCache, summarizePipelineRun, topicHasNoHealthyFeed } from "../pipeline-health";

const now = new Date("2026-08-30T12:00:00.000Z");

describe("pipeline health summaries", () => {
  it("reports feed transport state without exposing cached error text", () => {
    expect(summarizeFeedCache("https://example.test/feed.xml", {
      checkedAt: new Date("2026-08-30T11:50:00.000Z"),
      lastStatus: 200,
      lastError: null,
    }, now)).toMatchObject({ status: "ok", httpStatus: 200, hadError: false });
    expect(summarizeFeedCache("https://example.test/304.xml", {
      checkedAt: new Date("2026-08-30T11:50:00.000Z"),
      lastStatus: 304,
      lastError: null,
    }, now)).toMatchObject({ status: "ok", httpStatus: 304 });
    expect(summarizeFeedCache("https://example.test/failing.xml", {
      checkedAt: new Date("2026-08-30T11:50:00.000Z"),
      lastStatus: null,
      lastError: "secret response detail",
    }, now)).toMatchObject({ status: "failed", hadError: true });
    expect(summarizeFeedCache("https://example.test/old.xml", {
      checkedAt: new Date("2026-08-30T08:00:00.000Z"),
      lastStatus: 200,
      lastError: null,
    }, now)).toMatchObject({ status: "stale" });
    expect(summarizeFeedCache("https://example.test/missing.xml", null, now)).toMatchObject({ status: "missing", checkedAt: null });
  });

  it("degrades source availability when every feed is unhealthy or none are configured", () => {
    expect(topicHasNoHealthyFeed([
      { url: "https://example.test/a", status: "failed", checkedAt: null, httpStatus: 503, hadError: true },
      { url: "https://example.test/b", status: "missing", checkedAt: null, httpStatus: null, hadError: false },
    ])).toBe(true);
    expect(topicHasNoHealthyFeed([
      { url: "https://example.test/a", status: "failed", checkedAt: null, httpStatus: 503, hadError: true },
      { url: "https://example.test/b", status: "ok", checkedAt: now.toISOString(), httpStatus: 200, hadError: false },
    ])).toBe(false);
    expect(topicHasNoHealthyFeed([])).toBe(true);
  });

  it("distinguishes fresh, stale, and interrupted runs", () => {
    expect(summarizePipelineRun({
      startedAt: new Date("2026-08-30T11:50:00.000Z"),
      finishedAt: new Date("2026-08-30T11:51:00.000Z"),
      status: "ok",
      metrics: { fetched: 4 },
      errors: [],
    }, now, 30 * 60 * 1_000)).toMatchObject({ status: "ok", metrics: { fetched: 4 } });
    expect(summarizePipelineRun({
      startedAt: new Date("2026-08-30T08:00:00.000Z"),
      finishedAt: new Date("2026-08-30T08:01:00.000Z"),
      status: "ok",
      metrics: {},
      errors: [],
    }, now, 30 * 60 * 1_000).status).toBe("stale");
    expect(summarizePipelineRun({
      startedAt: new Date("2026-08-30T08:00:00.000Z"),
      finishedAt: null,
      status: "running",
      metrics: {},
      errors: ["interrupted"],
    }, now, 30 * 60 * 1_000)).toMatchObject({ status: "interrupted", errorCount: 1 });
  });

  it("stays fresh across one 2-hour pipeline interval and goes stale after a miss", () => {
    const fresh = new Date(now.getTime() - 130 * 60 * 1_000);
    expect(summarizePipelineRun({
      startedAt: fresh,
      finishedAt: fresh,
      status: "ok",
      metrics: {},
      errors: [],
    }, now, INGEST_FRESHNESS_MS).status).toBe("ok");
    const missed = new Date(now.getTime() - 160 * 60 * 1_000);
    expect(summarizePipelineRun({
      startedAt: missed,
      finishedAt: missed,
      status: "ok",
      metrics: {},
      errors: [],
    }, now, INGEST_FRESHNESS_MS).status).toBe("stale");
  });

  it("requires every stage to be fresh for an ok pipeline", () => {
    expect(pipelineStatus(["ok", "ok", "ok", "ok"])).toBe("ok");
    expect(pipelineStatus(["ok", "partial", "ok", "ok"])).toBe("degraded");
    expect(pipelineStatus(["ok", "interrupted", "ok", "ok"])).toBe("failed");
  });

  it("includes configured NewsAPI lanes in source health", async () => {
    const newsApiQuery = {
      query: "climate transition",
      language: "en",
      pageSize: 100,
      maxPages: 3,
      refreshIntervalMinutes: 30,
    };
    const topicQuery = { newsApi: newsApiQuery } satisfies TopicQuery;
    const cacheKey = newsApiCacheKey(newsApiQuery, topicQuery);
    const rows = [
      [{ id: "topic-1", slug: "energy", query: topicQuery }],
      [{ feedUrl: cacheKey, checkedAt: new Date("2026-08-30T11:50:00.000Z"), lastStatus: 200, lastError: null }],
      [],
      [],
    ];
    let selectCall = 0;
    const db = {
      select: () => {
        const callIndex = selectCall++;
        const rowSet = rows[callIndex] ?? [];
        return {
          from: () => ({
            where: () => ({
              orderBy: () => callIndex === 0
                ? rowSet
                : { limit: async () => rowSet },
              then: (resolve: (value: unknown[]) => unknown) => resolve(rowSet),
            }),
          }),
        };
      },
    } as never;
    const health = await readPipelineHealth(db, now);
    expect(health.topics[0]?.sources).toEqual([
      expect.objectContaining({ url: "newsapi:climate transition", status: "ok", httpStatus: 200 }),
    ]);
  });
});
