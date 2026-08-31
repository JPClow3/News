import { describe, expect, it } from "vitest";
import { isEligibleFeedItem } from "./feed-filter";

const now = new Date("2026-08-30T12:00:00Z");
const item = (title: string, publishedAt = "2026-08-30T10:00:00Z") => ({
  title,
  excerpt: null,
  url: "https://example.test/story",
  guid: null,
  categories: [],
  publishedAt: new Date(publishedAt),
});

describe("feed eligibility", () => {
  it("uses the topic query for broad feeds", () => {
    expect(isEligibleFeedItem(item("Ukraine officials publish an update"), {}, { keywords: ["ukraine"], maxAgeHours: 72 }, now)).toBe(true);
    expect(isEligibleFeedItem(item("Unrelated market report"), {}, { keywords: ["ukraine"], maxAgeHours: 72 }, now)).toBe(false);
  });

  it("trusts a topic-scoped feed while still enforcing freshness", () => {
    expect(isEligibleFeedItem(item("Specialist report"), { keywordFilter: false }, { keywords: ["ukraine"], maxAgeHours: 72 }, now)).toBe(true);
    expect(isEligibleFeedItem(item("Ukraine archive report", "2026-08-20T10:00:00Z"), {}, { keywords: ["ukraine"], maxAgeHours: 72 }, now)).toBe(false);
  });

  it("matches punctuation variants without substring false positives", () => {
    expect(isEligibleFeedItem(item("New artificial-intelligence safety rules"), {}, { keywords: ["artificial intelligence"], maxAgeHours: 72 }, now)).toBe(true);
    expect(isEligibleFeedItem(item("COP28 negotiators publish a climate update"), {}, { keywords: ["cop"], maxAgeHours: 72 }, now)).toBe(true);
    expect(isEligibleFeedItem(item("Copper exports increase this quarter"), {}, { keywords: ["cop"], maxAgeHours: 72 }, now)).toBe(false);
  });
});
