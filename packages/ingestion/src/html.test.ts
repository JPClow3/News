import { describe, expect, it } from "vitest";
import { countWords, makeExcerpt, stripHtml } from "./html";

describe("stripHtml", () => {
  it("removes script and style blocks entirely", () => {
    const html = "<p>hello <script>alert(1)</script>world</p><style>p{}</style>";
    expect(stripHtml(html)).toBe("hello world");
  });

  it("preserves block boundaries as whitespace", () => {
    const html = "<p>First paragraph.</p><p>Second paragraph.</p>";
    expect(stripHtml(html)).toBe("First paragraph. Second paragraph.");
  });

  it("decodes common HTML entities", () => {
    expect(stripHtml("Tom &amp; Jerry &nbsp; &quot;hello&quot;")).toBe('Tom & Jerry "hello"');
  });

  it("collapses runs of whitespace", () => {
    expect(stripHtml("<p>a</p>   \n  <p>b</p>")).toBe("a b");
  });

  it("returns empty string for empty input", () => {
    expect(stripHtml("")).toBe("");
  });
});

describe("makeExcerpt", () => {
  it("truncates at the last word boundary", () => {
    const text = "a".repeat(500);
    const excerpt = makeExcerpt(text, 100);
    expect(excerpt.length).toBeLessThanOrEqual(101);
    expect(excerpt.endsWith("…")).toBe(true);
  });

  it("returns the input unchanged when it fits", () => {
    expect(makeExcerpt("short text", 100)).toBe("short text");
  });
});

describe("countWords", () => {
  it("counts whitespace-separated tokens", () => {
    expect(countWords("one two three")).toBe(3);
  });

  it("returns 0 for empty input", () => {
    expect(countWords("")).toBe(0);
    expect(countWords("   ")).toBe(0);
  });
});
