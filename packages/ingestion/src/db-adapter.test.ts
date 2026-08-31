import { describe, expect, it } from "vitest";
import type { Database } from "@news/db";
import { createDatabaseAdapter } from "./index";

describe("createDatabaseAdapter", () => {
  it("resolves an existing syndication after a unique conflict", async () => {
    const db = {
      insert: () => ({
        values: () => ({
          onConflictDoNothing: () => ({
            returning: async () => [],
          }),
        }),
      }),
      select: () => ({
        from: () => ({
          where: () => ({
            limit: async () => [{ id: "existing-syndication" }],
          }),
        }),
      }),
    } as unknown as Database;

    const adapter = createDatabaseAdapter(db);
    const result = await adapter.insertSyndication({
      topicId: "topic-1",
      outletId: "outlet-1",
      canonicalUrl: "https://example.test/repost",
      title: "A repeated report",
      author: null,
      publishedAt: new Date("2026-08-31T00:00:00Z"),
      excerpt: "A short excerpt",
      dedupeOf: "original-1",
    });

    expect(result).toEqual({ id: "existing-syndication", inserted: false });
  });
});
