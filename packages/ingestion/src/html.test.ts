import { describe, expect, it } from "vitest";
import { countWords, extractArticleText, isUsableArticleText, makeExcerpt, stripHtml } from "./html";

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
    expect(stripHtml("It&#x27;s a test")).toBe("It's a test");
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

describe("extractArticleText", () => {
  it("prefers the semantic article container over page chrome", () => {
    const html = `
      <body><nav>Navigation and unrelated links</nav>
      <article><h1>Headline</h1><p>${"Article body ".repeat(20)}</p></article>
      <footer>Footer links</footer></body>`;
    const text = extractArticleText(html);
    expect(text).toContain("Headline");
    expect(text).not.toContain("Navigation");
    expect(text).not.toContain("Footer");
  });

  it("understands publisher rich-text markers", () => {
    const html = `<main><div data-testid="rich-text"><p>${"The article paragraph ".repeat(20)}</p></div></main>`;
    expect(extractArticleText(html)).toContain("The article paragraph");
  });
});

describe("isUsableArticleText", () => {
  it("accepts sufficiently detailed article text", () => {
    expect(isUsableArticleText("A reported development contains enough concrete detail to support a durable evidence snapshot and later analysis."))
      .toBe(true);
  });

  it("rejects successful CDN challenge pages", () => {
    expect(isUsableArticleText("Just a moment... Checking your browser before accessing this site. Enable JavaScript and cookies to continue."))
      .toBe(false);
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
