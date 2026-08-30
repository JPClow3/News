/**
 * Dedupe helpers used by the Ingest stage.
 *
 * Two layers:
 *   1. URL canonicalization — strip tracking params, normalize host case,
 *      remove trailing slashes. Two items with the same canonical URL within
 *      one topic are always the same story; the same article may be retained
 *      by multiple topics.
 *   2. Title similarity — for items with different canonical URLs, compute
 *      Jaccard similarity over word trigrams. Above the configured threshold
 *      we treat the new item as a syndication of the existing one.
 */

const TRACKING_PARAMS = new Set([
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "gclid",
  "fbclid",
  "mc_cid",
  "mc_eid",
  "ref",
  "ref_src",
  "ref_url",
  "igshid",
  "share_source",
]);

function isTrackingParam(key: string): boolean {
  const normalized = key.toLowerCase();
  return normalized.startsWith("utm_") || TRACKING_PARAMS.has(normalized);
}

export function canonicalizeUrl(rawUrl: string): string | null {
  let u: URL;
  try {
    u = new URL(rawUrl);
  } catch {
    return null;
  }

  if (u.protocol !== "http:" && u.protocol !== "https:") return null;

  u.hostname = u.hostname.toLowerCase();

  // Drop default ports.
  if (
    (u.protocol === "http:" && u.port === "80") ||
    (u.protocol === "https:" && u.port === "443")
  ) {
    u.port = "";
  }

  // Strip tracking params and re-sort the rest. Rebuild through
  // URLSearchParams so encoded values such as `q=a%26b` cannot be mistaken
  // for multiple query parameters during canonicalization.
  const params: Array<[string, string]> = [];
  u.searchParams.forEach((value, key) => {
    if (!isTrackingParam(key)) {
      params.push([key, value]);
    }
  });
  params.sort(([aKey, aValue], [bKey, bValue]) =>
    aKey < bKey ? -1 : aKey > bKey ? 1 : aValue < bValue ? -1 : aValue > bValue ? 1 : 0,
  );
  u.search = params.length > 0 ? `?${new URLSearchParams(params).toString()}` : "";

  // Remove trailing slash on the path unless it's the root.
  if (u.pathname.length > 1 && u.pathname.endsWith("/")) {
    u.pathname = u.pathname.replace(/\/+$/, "");
  }

  // Drop the fragment.
  u.hash = "";

  return u.toString();
}

function tokenizeTitle(title: string): string[] {
  return title
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1);
}

function trigrams(tokens: string[]): Set<string> {
  if (tokens.length === 0) return new Set();
  if (tokens.length < 3) return new Set(tokens);
  const out = new Set<string>();
  for (let i = 0; i <= tokens.length - 3; i++) {
    out.add(`${tokens[i]} ${tokens[i + 1]} ${tokens[i + 2]}`);
  }
  return out;
}

export function titleJaccard(a: string, b: string): number {
  const ta = trigrams(tokenizeTitle(a));
  const tb = trigrams(tokenizeTitle(b));
  if (ta.size === 0 || tb.size === 0) return 0;

  let intersection = 0;
  for (const t of ta) if (tb.has(t)) intersection += 1;
  const union = ta.size + tb.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export const DEFAULT_TITLE_SIMILARITY = 0.55;

export function isLikelySyndication(
  newTitle: string,
  existingTitle: string,
  threshold = DEFAULT_TITLE_SIMILARITY,
): boolean {
  if (!newTitle || !existingTitle) return false;
  return titleJaccard(newTitle, existingTitle) >= threshold;
}
