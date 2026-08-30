import { describe, expect, it } from "vitest";
import { clusterArticles } from "./index";

const now = new Date("2026-08-29T12:00:00.000Z");

describe("clusterArticles", () => {
  it("groups similar articles inside the 48-hour window deterministically", () => {
    const input = [
      { id: "a", publishedAt: new Date("2026-08-29T11:00:00Z"), embedding: [1, 0] },
      { id: "b", publishedAt: new Date("2026-08-29T10:00:00Z"), embedding: [0.99, 0.01] },
      { id: "c", publishedAt: new Date("2026-08-29T09:00:00Z"), embedding: [0, 1] },
      { id: "old", publishedAt: new Date("2026-08-26T11:00:00Z"), embedding: [1, 0] },
    ];
    const first = clusterArticles(input, { now, similarityThreshold: 0.9 });
    const second = clusterArticles([...input].reverse(), { now, similarityThreshold: 0.9 });

    expect(first).toEqual(second);
    expect(first.map((cluster) => cluster.articleIds)).toEqual([["a", "b"], ["c"]]);
    expect(first[0]?.similarities).toMatchObject({ a: 1, b: expect.closeTo(0.9999, 0.001) });
    expect(first.flatMap((cluster) => cluster.articleIds)).not.toContain("old");
  });

  it("does not duplicate an article supplied by multiple feeds", () => {
    const clusters = clusterArticles([
      { id: "same", publishedAt: new Date("2026-08-29T11:00:00Z"), embedding: [1, 0] },
      { id: "same", publishedAt: new Date("2026-08-29T10:00:00Z"), embedding: [1, 0] },
    ], { now });

    expect(clusters).toHaveLength(1);
    expect(clusters[0]?.articleIds).toEqual(["same"]);
  });
});
