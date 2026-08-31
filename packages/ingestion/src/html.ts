/**
 * Convert raw HTML into clean plaintext + a short excerpt.
 *
 * Heuristics are intentionally simple — we don't need a full readability
 * algorithm for an LLM-input pipeline. The goal is to drop scripts/styles,
 * collapse tags, and produce text the embedding model can chew on.
 */

const BLOCK_TAGS = new Set([
  "p",
  "br",
  "div",
  "section",
  "article",
  "header",
  "footer",
  "li",
  "ul",
  "ol",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "blockquote",
  "tr",
]);

const DROP_TAGS = new Set([
  "script",
  "style",
  "noscript",
  "svg",
  "iframe",
  "form",
  "input",
  "button",
  "nav",
  "aside",
  "header",
  "footer",
  "template",
]);

export function stripHtml(html: string): string {
  let out = html;

  // Drop entire blocks we never want.
  out = out.replace(
    /<(script|style|noscript|svg|iframe|form|nav|aside|header|footer|template)\b[^>]*>[\s\S]*?<\/\1>/gi,
    " ",
  );
  out = out.replace(/<input\b[^>]*\/?>/gi, " ");
  out = out.replace(/<button\b[^>]*>[\s\S]*?<\/button>/gi, " ");

  // Convert block boundaries to spaces so we don't merge words across them.
  out = out.replace(/<(\/?[a-z][a-z0-9]*)\b[^>]*>/gi, (match, tag: string) => {
    const t = tag.toLowerCase().replace(/^\//, "");
    if (BLOCK_TAGS.has(t)) return "\n";
    if (DROP_TAGS.has(t)) return " ";
    return " ";
  });

  // Strip remaining tags.
  out = out.replace(/<[^>]+>/g, " ");

  // Decode the most common HTML entities.
  out = out
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, n: string) => {
      const code = Number(n);
      return Number.isFinite(code) ? String.fromCharCode(code) : " ";
    })
    .replace(/&#x([\da-f]+);/gi, (_, n: string) => {
      const code = Number.parseInt(n, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : " ";
    });

  // Collapse whitespace.
  out = out.replace(/\s+/g, " ").trim();
  return out;
}

/**
 * Prefer the publisher's article/main container when one is present. A plain
 * body fallback keeps feeds from sites that render their article without a
 * semantic container usable while avoiding a dependency on a DOM runtime.
 */
export function extractArticleText(html: string): string {
  const markedBlocks = [
    ...html.matchAll(/<([a-z][a-z0-9]*)\b[^>]*data-testid=["']rich-text["'][^>]*>([\s\S]*?)<\/\1>/gi),
  ]
    .map((match) => stripHtml(match[2] ?? ""))
    .filter((text) => text.length >= 30);
  const markedText = markedBlocks.join(" ").replace(/\s+/g, " ").trim();
  if (markedText.length >= 160) return markedText;

  const articleParagraphs = [
    ...html.matchAll(
      /<p\b[^>]*(?:article-body|article__body|standard-paragraph|rich-text|entry-body)[^>]*>([\s\S]*?)<\/p>/gi,
    ),
  ]
    .map((match) => stripHtml(match[1] ?? ""))
    .filter((text) => text.length >= 30);
  const paragraphText = articleParagraphs.join(" ").replace(/\s+/g, " ").trim();
  if (paragraphText.length >= 160) return paragraphText;

  const candidates = [
    /<article\b[^>]*>([\s\S]*?)<\/article>/i,
    /<main\b[^>]*>([\s\S]*?)<\/main>/i,
    /<body\b[^>]*>([\s\S]*?)<\/body>/i,
  ];

  for (const pattern of candidates) {
    const match = html.match(pattern);
    if (!match?.[1]) continue;
    const text = stripHtml(match[1]);
    if (text.length >= 80) return text;
  }

  return stripHtml(html);
}

// A successful HTTP response is not necessarily article evidence. CDN
// challenges and consent walls frequently return status 200 with enough
// boilerplate to look like a non-empty document. Keep those pages out of the
// snapshot/embedding path so a temporary access wall cannot be treated as the
// full article on every later digestion pass.
const BLOCKED_PAGE_PATTERNS = [
  /^just a moment\b/i,
  /\bchecking your browser before accessing\b/i,
  /\benable javascript and cookies to continue\b/i,
  /\bverify you are human\b/i,
  /\bperforming security verification\b/i,
  /\battention required!\s*\|\s*cloudflare\b/i,
  /\bplease enable cookies\b/i,
];

export function isUsableArticleText(text: string): boolean {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length >= 80 && !BLOCKED_PAGE_PATTERNS.some((pattern) => pattern.test(clean));
}

export function makeExcerpt(text: string, maxChars = 320): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maxChars) return clean;
  const truncated = clean.slice(0, maxChars);
  const lastSpace = truncated.lastIndexOf(" ");
  return (lastSpace > 80 ? truncated.slice(0, lastSpace) : truncated) + "…";
}

export function countWords(text: string): number {
  if (!text) return 0;
  return text.split(/\s+/).filter(Boolean).length;
}
