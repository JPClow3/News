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
]);

export function stripHtml(html: string): string {
  let out = html;

  // Drop entire blocks we never want.
  out = out.replace(
    /<(script|style|noscript|svg|iframe|form)\b[^>]*>[\s\S]*?<\/\1>/gi,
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
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, n: string) => {
      const code = Number(n);
      return Number.isFinite(code) ? String.fromCharCode(code) : " ";
    });

  // Collapse whitespace.
  out = out.replace(/\s+/g, " ").trim();
  return out;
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
