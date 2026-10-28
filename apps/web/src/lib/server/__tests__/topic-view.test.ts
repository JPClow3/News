import { afterEach, describe, expect, it, vi } from "vitest";

const { getTopicBySlug, getTopicIntelligence, listArticlesForTopic } = vi.hoisted(() => ({
  getTopicBySlug: vi.fn(),
  getTopicIntelligence: vi.fn(),
  listArticlesForTopic: vi.fn(),
}));
const { runtime } = vi.hoisted(() => ({ runtime: {} as { DATABASE_URL?: string } }));

vi.mock("server-only", () => ({}));
vi.mock("../db", () => ({ getTopicBySlug, getTopicIntelligence, listArticlesForTopic }));
vi.mock("../runtime-env", () => ({
  getRuntimeBindings: () => runtime,
}));

import { loadTopicViewData } from "../topic-view";

describe("topic view data loader", () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalFixtureFallback = process.env.NEWS_ALLOW_FIXTURE_FALLBACK;
  const mutableEnv = process.env as Record<string, string | undefined>;

  afterEach(() => {
    if (originalNodeEnv) mutableEnv.NODE_ENV = originalNodeEnv;
    else delete mutableEnv.NODE_ENV;
    if (originalFixtureFallback) mutableEnv.NEWS_ALLOW_FIXTURE_FALLBACK = originalFixtureFallback;
    else delete mutableEnv.NEWS_ALLOW_FIXTURE_FALLBACK;
    delete runtime.DATABASE_URL;
    getTopicBySlug.mockReset();
    getTopicIntelligence.mockReset();
    listArticlesForTopic.mockReset();
  });

  it("keeps the fixture fallback when no database is configured", async () => {
    mutableEnv.NODE_ENV = "test";
    await expect(loadTopicViewData("russia-ukraine-war")).resolves.toEqual({
      source: "mock",
    });
    expect(getTopicBySlug).not.toHaveBeenCalled();
  });

  it("fails closed instead of showing fixture news in production", async () => {
    mutableEnv.NODE_ENV = "production";
    delete mutableEnv.NEWS_ALLOW_FIXTURE_FALLBACK;

    await expect(loadTopicViewData("russia-ukraine-war")).resolves.toEqual({
      source: "unconfigured",
    });
    expect(getTopicBySlug).not.toHaveBeenCalled();
  });

  it("maps database articles into the topic page contract", async () => {
    runtime.DATABASE_URL = "postgresql://example.test/news";
    getTopicBySlug.mockResolvedValue({
      id: "topic-1",
      slug: "field-research",
      displayName: "Field Research",
      icon: "🔬",
      query: {},
      status: "active",
    });
    listArticlesForTopic.mockResolvedValue([
      {
        id: "article-1",
        topicId: "topic-1",
        outletId: "outlet-1",
        outletName: "Example Wire",
        outletDomain: "example.test",
        baselineLean: 18,
        title: "A live article",
        author: null,
        publishedAt: "2026-08-29T10:00:00.000Z",
        fetchedAt: "2026-08-29T10:01:00.000Z",
        wordCount: 440,
        url: "https://example.test/a-live-article",
      },
    ]);
    getTopicIntelligence.mockResolvedValue({
      latestBriefing: null,
      historical: [],
      deltas: [],
      events: [],
      analyses: {},
    });

    const result = await loadTopicViewData("field-research");

    expect(result.source).toBe("database");
    if (result.source !== "database" || !result.data) throw new Error("expected database data");
    expect(result.data.topic.situationMd).toContain("No provider-generated briefing is available yet");
    expect(result.data.topic.provenance.briefingStatus).toBe("evidence");
    expect(result.data.topic.provenance.reportsAvailable).toBe(1);
    expect(result.data.topic.audioBriefing).toBeUndefined();
    expect(result.data.articles).toEqual([
      expect.objectContaining({
        id: "article-1",
        outletName: "Example Wire",
        baselineScore: 18,
        readTime: "2 min read",
        analysis: null,
      }),
    ]);
    expect(getTopicBySlug).toHaveBeenCalledWith("field-research", runtime.DATABASE_URL);
    expect(listArticlesForTopic).toHaveBeenCalledWith(
      "topic-1",
      { sinceHours: 168, limit: 100 },
      runtime.DATABASE_URL,
    );
  });
});
