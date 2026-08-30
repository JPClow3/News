import { describe, expect, it } from "vitest";
import { getExactTopicBySlug, getTopicBySlug } from "../mock-data";

describe("topic lookup", () => {
  it("returns no topic for an unknown route slug", () => {
    expect(getExactTopicBySlug("does-not-exist")).toBeUndefined();
  });

  it("keeps the legacy demo fallback separate from strict route lookup", () => {
    expect(getTopicBySlug("does-not-exist")?.slug).toBe("russia-ukraine-war");
  });
});
