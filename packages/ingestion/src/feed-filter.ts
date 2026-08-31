type FeedFilterItem = {
  title: string;
  excerpt: string | null;
  url: string;
  guid?: string | null;
  categories: string[];
  publishedAt: Date;
};

type FeedFilterSource = {
  keywordFilter?: boolean;
};

type FeedFilterQuery = {
  keywords?: unknown[];
  maxAgeHours?: number;
};

function normalizeForMatch(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    // Treat hyphens, slashes, punctuation, and line breaks as equivalent
    // separators. This catches headlines such as "artificial-intelligence"
    // without making short terms match inside unrelated words.
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchesQuery(item: FeedFilterItem, query: FeedFilterQuery): boolean {
  const keywords = (query.keywords ?? [])
    .filter((keyword): keyword is string => typeof keyword === "string")
    .map(normalizeForMatch)
    .filter(Boolean);
  if (keywords.length === 0) return true;

  const haystack = normalizeForMatch([
    item.title,
    item.excerpt ?? "",
    item.url,
    item.guid ?? "",
    ...item.categories,
  ].join("\n"));
  const paddedHaystack = ` ${haystack} `;
  return keywords.some((keyword) => {
    if (paddedHaystack.includes(` ${keyword} `)) return true;
    // Conference labels are commonly written as COP27/COP28. Keep this
    // narrow to short terms so ordinary words such as "cop" never match
    // inside "copper" or another longer token.
    return keyword.length <= 3
      && new RegExp(` ${escapeRegExp(keyword)}\\d+ `, "u").test(paddedHaystack);
  });
}

/** Shared ingest/audit predicate for current, topic-relevant feed evidence. */
export function isEligibleFeedItem(
  item: FeedFilterItem,
  source: FeedFilterSource,
  query: FeedFilterQuery,
  now: Date,
): boolean {
  const maxAgeHours = query.maxAgeHours ?? 7 * 24;
  const cutoff = maxAgeHours > 0
    ? now.getTime() - maxAgeHours * 60 * 60 * 1_000
    : Number.NEGATIVE_INFINITY;
  return (source.keywordFilter === false || matchesQuery(item, query))
    && item.publishedAt.getTime() >= cutoff
    && item.publishedAt.getTime() <= now.getTime() + 5 * 60 * 1_000;
}
