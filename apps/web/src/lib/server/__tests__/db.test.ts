import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { getDb, listArticlesForTopic, listOutlets, listTopics } from "../db";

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
});
