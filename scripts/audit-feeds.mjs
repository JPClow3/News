import { SEED_TOPICS } from "../packages/db/src/seed.ts";
import { isEligibleFeedItem } from "../packages/ingestion/src/feed-filter.ts";
import { parseRssFeed } from "../packages/ingestion/src/rss.ts";

const DEFAULT_ACCEPT = "application/rss+xml, application/atom+xml, application/xml, text/xml, */*;q=0.1";
const DEFAULT_USER_AGENT = "news-bot/0.1 (+ingest)";
const DEFAULT_TIMEOUT_MS = 20_000;
// A second attempt can still coincide with a transient edge timeout. Keep
// the default bounded, but give scheduled audits the same practical retry
// tolerance validated by the ingest lanes.
const DEFAULT_ATTEMPTS = 3;
const DEFAULT_CONCURRENCY = 4;
const DEFAULT_MAX_AGE_HOURS = 72;

function numberFlag(name, fallback, minimum) {
  const index = process.argv.indexOf(name);
  if (index === -1) return fallback;
  const value = Number(process.argv[index + 1]);
  return Number.isFinite(value) ? Math.max(minimum, Math.floor(value)) : fallback;
}

function collectSources() {
  const sources = new Map();
  const add = (url, topicSlug, metadata = {}, role = "primary") => {
    if (typeof url !== "string" || !/^https?:\/\//i.test(url)) return;
    const existing = sources.get(url) ?? {
      url,
      topics: new Set(),
      roles: new Set(),
      topicSources: new Map(),
    };
    existing.topics.add(topicSlug);
    existing.roles.add(role);
    const topicSources = existing.topicSources.get(topicSlug) ?? [];
    topicSources.push({
      url,
      keywordFilter: role === "fallback" && metadata.fallbackKeywordFilter !== undefined
        ? metadata.fallbackKeywordFilter
        : metadata.keywordFilter,
    });
    existing.topicSources.set(topicSlug, topicSources);
    if (metadata.accept) existing.accept = metadata.accept;
    if (metadata.userAgent) existing.userAgent = metadata.userAgent;
    sources.set(url, existing);
  };

  for (const topic of SEED_TOPICS) {
    const query = topic.query ?? {};
    for (const url of query.rssFeeds ?? []) add(url, topic.slug);
    for (const source of query.rssSources ?? []) {
      add(source.url, topic.slug, source, "primary");
      for (const fallbackUrl of source.fallbackUrls ?? []) {
        add(fallbackUrl, topic.slug, source, "fallback");
      }
    }
  }
  return [...sources.values()];
}

function looksLikeFeedDocument(body) {
  return /<(?:rss|feed|rdf:RDF)(?:\s|>)/i.test(body);
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function checkSource(source, timeoutMs, attempts, maxAgeHours) {
  let lastError = "fetch failed";
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(source.url, {
        redirect: "follow",
        signal: controller.signal,
        headers: {
          accept: source.accept ?? DEFAULT_ACCEPT,
          "user-agent": source.userAgent ?? DEFAULT_USER_AGENT,
        },
      });
      const body = await response.text();
      if (!response.ok) {
        lastError = `HTTP ${response.status}`;
      } else if (!looksLikeFeedDocument(body)) {
        lastError = "response was not an RSS, Atom, or RSS 1.0 document";
      } else {
        try {
          const items = parseRssFeed(body);
          if (items.length > 0) {
            const now = Date.now();
            const cutoff = maxAgeHours > 0
              ? now - maxAgeHours * 60 * 60 * 1_000
              : Number.NEGATIVE_INFINITY;
            const latestPublishedAt = items.reduce(
              (latest, item) => Math.max(latest, item.publishedAt.getTime()),
              Number.NEGATIVE_INFINITY,
            );
            const recentItems = items.filter((item) => {
              const publishedAt = item.publishedAt.getTime();
              return publishedAt >= cutoff && publishedAt <= now + 5 * 60 * 1_000;
            }).length;
            const recentItemsByTopic = Object.fromEntries(
              [...source.topicSources.entries()].map(([topicSlug, topicSources]) => {
                const topic = SEED_TOPICS.find((candidate) => candidate.slug === topicSlug);
                const query = { ...(topic?.query ?? {}), maxAgeHours };
                const eligible = items.filter((item) => topicSources.some((topicSource) =>
                  isEligibleFeedItem(item, topicSource, query, new Date(now)),
                )).length;
                return [topicSlug, eligible];
              }),
            );
            const eligibleRecentItems = Object.values(recentItemsByTopic)
              .reduce((total, count) => total + count, 0);
            return {
              url: source.url,
              status: response.status,
              items: items.length,
              recentItems,
              eligibleRecentItems,
              recentItemsByTopic,
              latestPublishedAt: Number.isFinite(latestPublishedAt)
                ? new Date(latestPublishedAt).toISOString()
                : null,
              bytes: body.length,
              topics: [...source.topics].sort(),
              roles: [...source.roles].sort(),
            };
          }
          lastError = "feed contained no parseable dated items";
        } catch (error) {
          lastError = error instanceof Error ? error.message.slice(0, 300) : String(error).slice(0, 300);
        }
      }
    } catch (error) {
      lastError = error instanceof Error ? error.message.slice(0, 300) : String(error).slice(0, 300);
    } finally {
      clearTimeout(timeout);
    }
    if (attempt < attempts) await wait(Math.min(2_000, 250 * 2 ** (attempt - 1)));
  }
  return {
    url: source.url,
    status: 0,
    items: 0,
    recentItems: 0,
    eligibleRecentItems: 0,
    recentItemsByTopic: {},
    latestPublishedAt: null,
    bytes: 0,
    topics: [...source.topics].sort(),
    roles: [...source.roles].sort(),
    error: lastError,
  };
}

async function mapWithConcurrency(values, concurrency, operation) {
  const output = new Array(values.length);
  let next = 0;
  const workerCount = Math.min(Math.max(1, concurrency), values.length);
  await Promise.all(Array.from({ length: workerCount }, async () => {
    while (true) {
      const index = next;
      next += 1;
      if (index >= values.length) return;
      output[index] = await operation(values[index]);
    }
  }));
  return output;
}

const sources = collectSources();
const timeoutMs = numberFlag("--timeout-ms", DEFAULT_TIMEOUT_MS, 1_000);
const attempts = numberFlag("--attempts", DEFAULT_ATTEMPTS, 1);
const concurrency = numberFlag("--concurrency", DEFAULT_CONCURRENCY, 1);
const maxAgeHours = numberFlag("--max-age-hours", DEFAULT_MAX_AGE_HOURS, 0);
const results = await mapWithConcurrency(
  sources,
  concurrency,
  (source) => checkSource(source, timeoutMs, attempts, maxAgeHours),
);
const healthy = results.filter((result) => result.items > 0 && result.status >= 200 && result.status < 300);
const failed = results.filter((result) => !healthy.includes(result));
const stale = healthy.filter((result) => result.eligibleRecentItems === 0);
const topicSummary = new Map();
for (const result of results) {
  for (const topic of result.topics) {
    const summary = topicSummary.get(topic) ?? { sources: 0, healthy: 0, freshSources: 0, parsedItems: 0, recentItems: 0 };
    summary.sources += 1;
    if (healthy.includes(result)) {
      summary.healthy += 1;
      const recentItems = result.recentItemsByTopic?.[topic] ?? 0;
      if (recentItems > 0) summary.freshSources += 1;
      summary.parsedItems += result.items;
      summary.recentItems += recentItems;
    }
    topicSummary.set(topic, summary);
  }
}
const freshnessFailures = [...topicSummary.entries()]
  .filter(([, summary]) => summary.freshSources === 0)
  .map(([topic, summary]) => ({
    topic,
    error: `no source has an item inside the ${maxAgeHours}-hour freshness window`,
    sources: summary.sources,
    healthy: summary.healthy,
    freshSources: summary.freshSources,
  }));

console.log(JSON.stringify({
  checkedAt: new Date().toISOString(),
  timeoutMs,
  attempts,
  concurrency,
  freshnessWindowHours: maxAgeHours,
  total: results.length,
  healthy: healthy.length,
  fresh: healthy.length - stale.length,
  failed: failed.length,
  freshnessFailures,
  parsedItems: healthy.reduce((total, result) => total + result.items, 0),
  recentItems: healthy.reduce((total, result) => total + result.eligibleRecentItems, 0),
  topics: Object.fromEntries([...topicSummary.entries()].sort(([a], [b]) => a.localeCompare(b))),
  staleSources: stale.map(({ url, items, latestPublishedAt, topics, roles, eligibleRecentItems, recentItemsByTopic }) => ({
    url,
    items,
    eligibleRecentItems,
    recentItemsByTopic,
    latestPublishedAt,
    topics,
    roles,
  })),
  failures: failed,
}, null, 2));

if (failed.length > 0 || freshnessFailures.length > 0) process.exitCode = 1;
