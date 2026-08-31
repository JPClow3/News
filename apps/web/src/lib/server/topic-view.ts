import type { MockArticle, RichTopic } from "@/lib/mock-data";
import { getExactTopicBySlug } from "@/lib/mock-data";
import { buildExtractiveDigest } from "@news/briefing";
import { getTopicBySlug, getTopicIntelligence, listArticlesForTopic } from "./db";
import { getRuntimeBindings } from "./runtime-env";

export type TopicViewData = {
  topic: RichTopic;
  articles: MockArticle[];
};

export type TopicViewLoadResult =
  | { source: "mock" }
  | { source: "unconfigured" }
  | { source: "database"; data: TopicViewData | null };

function readTime(wordCount: number | null): string {
  if (!wordCount || wordCount <= 0) return "Read time unavailable";
  return `${Math.max(1, Math.ceil(wordCount / 220))} min read`;
}

function createLiveTopic(
  databaseTopic: NonNullable<Awaited<ReturnType<typeof getTopicBySlug>>>,
  rows: Awaited<ReturnType<typeof listArticlesForTopic>>,
  intelligence: Awaited<ReturnType<typeof getTopicIntelligence>>,
): RichTopic {
  const mockTopic = getExactTopicBySlug(databaseTopic.slug);
  const latestPublishedAt = rows[0]?.publishedAt;
  const outletCount = new Set(rows.filter((article) => !article.dedupeOf).map((article) => article.outletId)).size;
  const eventIdByArticle = new Map(
    intelligence.events.flatMap((event) => event.articleIds.map((articleId) => [articleId, event.id] as const)),
  );

  const latestBriefing = intelligence.latestBriefing;
  const deltas = intelligence.deltas.map((delta) => ({ ...delta }));
  const digest = latestBriefing
    ? null
    : buildExtractiveDigest(
        databaseTopic.displayName,
        rows.map((row) => ({
          id: row.id,
          title: row.title,
          outletName: row.outletName,
          sourceKind: row.outletSourceKind,
          eventId: eventIdByArticle.get(row.id) ?? null,
          dedupeOf: row.dedupeOf ?? null,
          excerpt: row.excerpt,
          publishedAt: row.publishedAt,
          url: row.url,
        })),
      );
  const fallbackHasEvidence = Boolean(digest?.articleCount);

  return {
    slug: databaseTopic.slug,
    displayName: databaseTopic.displayName,
    category: mockTopic?.category ?? "Geopolitics",
    icon: databaseTopic.icon,
    description:
      mockTopic?.description ??
      `Live reporting feed for ${databaseTopic.displayName}.`,
    isFollowedDefault: mockTopic?.isFollowedDefault ?? false,
    situationMd: latestBriefing?.situationMd ?? digest?.situationMd ??
      "Live reporting is connected. The Signal Ledger briefing has not been generated for this topic yet.",
    keyTakeaways: [],
    provenance: {
      articlesAnalyzed: Object.keys(intelligence.analyses).length,
      outletsScanned: outletCount,
      model: latestBriefing?.modelId ?? (fallbackHasEvidence ? "Extractive evidence digest v2" : "No briefing model run yet"),
      briefingStatus: latestBriefing ? "generated" : fallbackHasEvidence ? "evidence" : "pending",
      confidenceLabel: latestBriefing
        ? "Confidence not scored"
        : fallbackHasEvidence
          ? "Claims linked to source text"
          : "Briefing pending",
      reportsAvailable: rows.length,
      lastUpdated: latestBriefing
        ? new Date(latestBriefing.updatedAt).toLocaleString("en", {
            dateStyle: "medium",
            timeStyle: "short",
            timeZone: "UTC",
          }) + " UTC"
        : latestPublishedAt
          ? new Date(latestPublishedAt).toLocaleString("en", {
              dateStyle: "medium",
              timeStyle: "short",
              timeZone: "UTC",
            }) + " UTC"
        : "No articles yet",
      factCheckScore: null,
    },
    audioBriefing: undefined,
    historical: intelligence.historical.map((briefing) => ({
      ...briefing,
      keyTakeaways: [],
    })),
    deltas,
    events: intelligence.events.map((event) => ({
      ...event,
      summary: "Event narrative is not stored for this cluster yet.",
      lenses: {
        left: "No left-lens narrative generated yet.",
        center: "No center-lens narrative generated yet.",
        right: "No right-lens narrative generated yet.",
      },
    })),
    articleIds: rows.map((article) => article.id),
  };
}

function toLiveArticle(
  topicSlug: string,
  row: Awaited<ReturnType<typeof listArticlesForTopic>>[number],
): MockArticle {
  return {
    id: row.id,
    topicSlug,
    outletName: row.outletName,
    outletDomain: row.outletDomain,
    author: row.author ?? "",
    readTime: readTime(row.wordCount),
    baselineScore: row.baselineLean,
    baselineKnown: row.baselineLean !== null,
    title: row.title,
    snippet: row.excerpt ?? "",
    publishedAt: row.publishedAt,
    url: row.url,
    analysis: null,
  };
}

/**
 * Load the topic page from Postgres when configured. Returning a tagged result
 * lets pages keep the intentional mock fallback for local demos while making
 * a configured database with no matching topic observable to the caller.
 */
export async function loadTopicViewData(
  slug: string,
): Promise<TopicViewLoadResult> {
  const { DATABASE_URL } = getRuntimeBindings();
  if (!DATABASE_URL) {
    // Fixture data is useful for local development and deterministic browser
    // tests, but must never masquerade as live reporting in a production
    // deployment whose durable collection pipeline is not configured.
    const allowFixtureFallback =
      process.env.NODE_ENV === "development" ||
      process.env.NODE_ENV === "test" ||
      process.env.NEWS_ALLOW_FIXTURE_FALLBACK === "1";
    return allowFixtureFallback ? { source: "mock" } : { source: "unconfigured" };
  }

  const databaseTopic = await getTopicBySlug(slug, DATABASE_URL);
  if (!databaseTopic) return { source: "database", data: null };

  const rows = await listArticlesForTopic(databaseTopic.id, { sinceHours: 168, limit: 500 }, DATABASE_URL);
  const intelligence = await getTopicIntelligence(
    databaseTopic.id,
    rows.map((row) => row.id),
    DATABASE_URL,
  );
  return {
    source: "database",
    data: {
      topic: createLiveTopic(databaseTopic, rows, intelligence),
      articles: rows.map((row) => ({
        ...toLiveArticle(databaseTopic.slug, row),
        analysis: intelligence.analyses[row.id] ?? null,
        eventId: intelligence.events.find((event) => event.articleIds.includes(row.id))?.id,
      })),
    },
  };
}
