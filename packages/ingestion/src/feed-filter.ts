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

function matchesQuery(item: FeedFilterItem, query: FeedFilterQuery): boolean {
  const keywords = (query.keywords ?? [])
    .filter((keyword): keyword is string => typeof keyword === "string")
    .map((keyword) => keyword.trim())
    .filter(Boolean);
  if (keywords.length === 0) return true;

  const haystack = [
    item.title,
    item.excerpt ?? "",
    item.url,
    item.guid ?? "",
    ...item.categories,
  ]
    .join("\n")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  return keywords.some((keyword) =>
    haystack.includes(
      keyword.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase(),
    ),
  );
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
