import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { ARTICLE_PAGE_MAX, CATALOG_ARTICLE_MAX, clampLimit, clampOffset, getDb, isBriefingCurrent, listArticlesForTopic, listOutlets, listTopics } from "../db";
import { cacheableSince } from "../read-cache";

describe("server db helpers", () => {
  const original = process.env.DATABASE_URL;

  afterEach(() => {
    if (original) process.env.DATABASE_URL = original;
    else delete process.env.DATABASE_URL;
  });

  it("returns null from getDb and empty arrays from readers when DATABASE_URL is unset", async () => {
    delete process.env.DATABASE_URL;
    expect(getDb()).toBeNull();
    await expect(listTopics()).resolves.toEqual([]);
    await expect(listOutlets()).resolves.toEqual([]);
    await expect(listArticlesForTopic("any-id")).resolves.toEqual([]);
  });

  it("caps list pages and floors lookback timestamps onto a stable bucket", () => {
    expect(clampLimit(undefined, 50, ARTICLE_PAGE_MAX)).toBe(50);
    expect(clampLimit(500, 50, ARTICLE_PAGE_MAX)).toBe(ARTICLE_PAGE_MAX);
    expect(clampLimit(0, 40, CATALOG_ARTICLE_MAX)).toBe(1);
    expect(clampOffset(-4)).toBe(0);
    expect(clampOffset(12.8)).toBe(12);
    const now = Date.parse("2026-08-30T12:07:30.000Z");
    expect(cacheableSince(60 * 60 * 1000, 5 * 60 * 1000, now).toISOString()).toBe("2026-08-30T11:05:00.000Z");
  });

  it("treats a briefing as stale when newer evidence was fetched", () => {
    const briefingUpdatedAt = new Date("2026-08-30T10:00:00.000Z");
    expect(isBriefingCurrent(briefingUpdatedAt, new Date("2026-08-30T09:59:59.000Z"))).toBe(true);
    expect(isBriefingCurrent(briefingUpdatedAt, new Date("2026-08-30T10:00:01.000Z"))).toBe(false);
    expect(isBriefingCurrent(briefingUpdatedAt, null)).toBe(true);
  });
});
