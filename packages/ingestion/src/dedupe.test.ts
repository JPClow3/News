import { describe, expect, it } from "vitest";
import {
  canonicalizeUrl,
  isLikelySyndication,
  titleJaccard,
} from "./dedupe";

describe("canonicalizeUrl", () => {
  it("lowercases the host and drops default ports", () => {
    expect(canonicalizeUrl("HTTPS://Example.com:443/path")).toBe("https://example.com/path");
  });

  it("strips trailing slash except for root", () => {
    expect(canonicalizeUrl("https://example.com/path/")).toBe("https://example.com/path");
    expect(canonicalizeUrl("https://example.com/")).toBe("https://example.com/");
  });

  it("removes tracking query params and sorts the rest", () => {
    const a = canonicalizeUrl("https://example.com/x?b=2&utm_source=tw&id=1");
    expect(a).toBe("https://example.com/x?b=2&id=1");
  });

  it("preserves encoded query values and removes arbitrary UTM parameters", () => {
    const canonical = canonicalizeUrl("https://example.com/x?b=a%26b&utm_custom=campaign&a=hello%20world");
    expect(canonical).toBe("https://example.com/x?a=hello+world&b=a%26b");
    expect(canonicalizeUrl(canonical!)).toBe(canonical);
  });

  it("drops the fragment", () => {
    expect(canonicalizeUrl("https://example.com/a#section")).toBe("https://example.com/a");
  });

  it("returns null for malformed input", () => {
    expect(canonicalizeUrl("not a url")).toBeNull();
  });

  it("rejects non-web protocols", () => {
    expect(canonicalizeUrl("javascript:alert(1)")).toBeNull();
  });
});

describe("titleJaccard", () => {
  it("is 1 for identical titles", () => {
    expect(titleJaccard("Russia launches overnight drone barrage on Ukraine", "Russia launches overnight drone barrage on Ukraine")).toBe(1);
  });

  it("is 0 for completely different titles", () => {
    expect(titleJaccard("Markets rally on tech earnings", "Mango salsa recipe for tacos")).toBe(0);
  });

  it("is high for near-synonyms / reordered", () => {
    const a = "Russia launches overnight drone barrage on western Ukraine";
    const b = "Russia launches overnight drone barrage on western Ukraine infrastructure";
    expect(titleJaccard(a, b)).toBeGreaterThan(0.4);
  });
});

describe("isLikelySyndication", () => {
  it("detects syndication above the default threshold", () => {
    const original = "Russia launches overnight drone barrage on western Ukraine";
    const syndication = "Russia launches overnight drone barrage on western Ukraine | Reuters";
    expect(isLikelySyndication(syndication, original)).toBe(true);
  });

  it("rejects unrelated titles", () => {
    expect(
      isLikelySyndication("Markets tumble as Fed signals hike", "Russia launches overnight drone barrage on Ukraine"),
    ).toBe(false);
  });
});
