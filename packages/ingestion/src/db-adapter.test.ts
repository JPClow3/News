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

  it("qualifies a new outlet's name when another domain already uses it", async () => {
    const takenNames = new Set(["CNN"]);
    const attemptedNames: string[] = [];
    const db = {
      insert: () => ({
        values: (row: { name: string; domain: string }) => ({
          onConflictDoNothing: () => ({
            returning: async () => {
              attemptedNames.push(row.name);
              return takenNames.has(row.name) ? [] : [{ id: "outlet-new", ...row }];
            },
          }),
        }),
      }),
      select: () => ({
        from: () => ({
          where: () => ({
            limit: async () => [],
          }),
        }),
      }),
    } as unknown as Database;

    const adapter = createDatabaseAdapter(db);
    const outlet = await adapter.createOutlet!({ name: "CNN", domain: "edition.cnn.com" });

    expect(attemptedNames).toEqual(["CNN", "CNN (edition.cnn.com)"]);
    expect(outlet).toMatchObject({ id: "outlet-new", name: "CNN (edition.cnn.com)", domain: "edition.cnn.com" });
  });
});
