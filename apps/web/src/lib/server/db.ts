/**
 * Server-only database access. The web app reads from Postgres when a
 * connection string is available (Hyperdrive in Workers, or DATABASE_URL
 * locally), otherwise it returns null and callers should fall back to mock
 * data.
 *
 * Clients are created per call: Hyperdrive owns the upstream pool, so caching
 * a postgres.js client at isolate/module scope is unnecessary and harmful.
 *
 * This module is intentionally small — it exposes the persisted reads that
 * the topic page, catalog, and pipeline triggers need today.
 */
import "server-only";
import { and, desc, eq, gte, inArray, isNull } from "drizzle-orm";
import { createDb, type Database } from "@news/db";
import * as schema from "@news/db/schema";
import { analysisSchema, type Analysis, type SourceKind } from "@news/core";
import { cacheableSince } from "./read-cache";

/** Hard cap so a list endpoint cannot grow with the table. */
export const ARTICLE_PAGE_MAX = 100;
export const CATALOG_ARTICLE_MAX = 40;
const READ_BUCKET_MS = 5 * 60 * 1000;

export function clampLimit(value: number | undefined, fallback: number, max: number): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  return Math.min(Math.max(Math.trunc(value), 1), max);
}

export function clampOffset(value: number | undefined): number {
  if (value === undefined || !Number.isFinite(value) || value < 0) return 0;
  return Math.min(Math.trunc(value), 10_000);
}

export function getDb(databaseUrl?: string): Database | null {
  const url = databaseUrl ?? process.env.DATABASE_URL;
  if (!url) return null;
  return createDb(url);
}

export type TopicListItem = {
  id: string;
  slug: string;
  displayName: string;
  icon: string;
  status: "active" | "paused";
};

export async function listTopics(databaseUrl?: string): Promise<TopicListItem[]> {
  const db = getDb(databaseUrl);
  if (!db) return [];
  const rows = await db
    .select({
      id: schema.topics.id,
      slug: schema.topics.slug,
      displayName: schema.topics.displayName,
      icon: schema.topics.icon,
      status: schema.topics.status,
    })
    .from(schema.topics)
    .orderBy(schema.topics.displayName);
  return rows;
}

export type TopicDetail = TopicListItem;

export async function getTopicBySlug(
  slug: string,
  databaseUrl?: string,
): Promise<TopicDetail | null> {
  const db = getDb(databaseUrl);
  if (!db) return null;
  const rows = await db
    .select({
      id: schema.topics.id,
      slug: schema.topics.slug,
      displayName: schema.topics.displayName,
      icon: schema.topics.icon,
      status: schema.topics.status,
    })
    .from(schema.topics)
    .where(eq(schema.topics.slug, slug))
    .limit(1);
  return rows[0] ?? null;
}

export type ArticleListItem = {
  id: string;
  topicId: string;
  outletId: string;
  outletName: string;
  outletDomain: string;
  outletSourceKind: SourceKind;
  baselineLean: number | null;
  title: string;
  author: string | null;
  publishedAt: string;
  fetchedAt: string;
  excerpt: string | null;
  wordCount: number | null;
  dedupeOf?: string | null;
  url: string;
};

export async function listArticlesForTopic(
  topicId: string,
  opts: { sinceHours?: number; limit?: number; offset?: number } = {},
  databaseUrl?: string,
): Promise<ArticleListItem[]> {
  const db = getDb(databaseUrl);
  if (!db) return [];
  const sinceHours = opts.sinceHours ?? 72;
  const limit = clampLimit(opts.limit, 50, ARTICLE_PAGE_MAX);
  const offset = clampOffset(opts.offset);
  const since = cacheableSince(sinceHours * 60 * 60 * 1000, READ_BUCKET_MS);
  const rows = await db
    .select({
      id: schema.articles.id,
      topicId: schema.articles.topicId,
      outletId: schema.articles.outletId,
      outletName: schema.outlets.name,
      outletDomain: schema.outlets.domain,
      outletSourceKind: schema.outlets.sourceKind,
      baselineLean: schema.outlets.baselineLean,
      title: schema.articles.title,
      author: schema.articles.author,
      publishedAt: schema.articles.publishedAt,
      fetchedAt: schema.articles.fetchedAt,
      excerpt: schema.articles.excerpt,
      wordCount: schema.articles.wordCount,
      dedupeOf: schema.articles.dedupeOf,
      canonicalUrl: schema.articles.canonicalUrl,
    })
    .from(schema.articles)
    .innerJoin(schema.outlets, eq(schema.articles.outletId, schema.outlets.id))
    .where(
      and(
        eq(schema.articles.topicId, topicId),
        gte(schema.articles.publishedAt, since),
      ),
    )
    .orderBy(desc(schema.articles.publishedAt))
    .limit(limit)
    .offset(offset);
  return rows.map((r) => ({
    id: r.id,
    topicId: r.topicId,
    outletId: r.outletId,
    outletName: r.outletName,
    outletDomain: r.outletDomain,
    outletSourceKind: r.outletSourceKind,
    baselineLean: r.baselineLean,
    title: r.title,
    author: r.author,
    publishedAt: r.publishedAt.toISOString(),
    fetchedAt: r.fetchedAt.toISOString(),
    excerpt: r.excerpt,
    wordCount: r.wordCount,
    dedupeOf: r.dedupeOf,
    url: r.canonicalUrl,
  }));
}

export type TopicIntelligence = {
  latestBriefing: {
    situationMd: string;
    updatedAt: string;
    modelId: string;
    promptVersion: string;
  } | null;
  historical: Array<{
    date: string;
    situationMd: string;
    deltasCount: number;
    eventsCount: number;
  }>;
  deltas: Array<{
    id: string;
    direction: "up" | "down" | "flat" | "new";
    statement: string;
    sourceArticleIds: string[];
  }>;
  events: Array<{
    id: string;
    title: string;
    sourceCount: number;
    coverage: { left: number; center: number; right: number } | null;
    articleIds: string[];
    lastUpdated: string;
  }>;
  analyses: Record<string, Analysis>;
};

export function isBriefingCurrent(
  briefingUpdatedAt: Date,
  latestArticleFetchedAt: Date | null,
): boolean {
  return latestArticleFetchedAt === null || latestArticleFetchedAt <= briefingUpdatedAt;
}

function formatBriefingDate(value: string): string {
  return new Date(`${value}T00:00:00.000Z`).toLocaleDateString("en", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

/**
 * Read the precomputed intelligence pipeline output for one topic. This
 * function intentionally does not invent a briefing when a stage has not
 * completed; callers can render the missing stage as pending.
 */
export async function getTopicIntelligence(
  topicId: string,
  articleIds: string[],
  databaseUrl?: string,
): Promise<TopicIntelligence> {
  const db = getDb(databaseUrl);
  const empty: TopicIntelligence = {
    latestBriefing: null,
    historical: [],
    deltas: [],
    events: [],
    analyses: {},
  };
  if (!db) return empty;

  const briefings = await db
    .select({
      id: schema.briefings.id,
      briefingDate: schema.briefings.briefingDate,
      situationMd: schema.briefings.situationMd,
      updatedAt: schema.briefings.updatedAt,
      modelId: schema.briefings.modelId,
      promptVersion: schema.briefings.promptVersion,
    })
    .from(schema.briefings)
    .where(eq(schema.briefings.topicId, topicId))
    .orderBy(desc(schema.briefings.briefingDate))
    .limit(7);
  const independentArticleRows = articleIds.length
    ? await db
        .select({ id: schema.articles.id, fetchedAt: schema.articles.fetchedAt })
        .from(schema.articles)
        .where(and(inArray(schema.articles.id, articleIds), isNull(schema.articles.dedupeOf)))
        .orderBy(desc(schema.articles.fetchedAt))
    : [];
  const independentArticleIds = independentArticleRows.map((row) => row.id);
  const latestArticleRows = independentArticleRows.slice(0, 1);
  const latestArticleFetchedAt = latestArticleRows[0]?.fetchedAt ?? null;
  const latest = briefings[0] ?? null;
  const currentBriefing = latest && isBriefingCurrent(latest.updatedAt, latestArticleFetchedAt)
    ? latest
    : null;
  const briefingIds = briefings.map((briefing) => briefing.id);
  const deltaRows = briefingIds.length
    ? await db
        .select({
          id: schema.deltas.id,
          briefingId: schema.deltas.briefingId,
          direction: schema.deltas.direction,
          statement: schema.deltas.statement,
          sourceArticleIds: schema.deltas.sourceArticleIds,
          rank: schema.deltas.rank,
        })
        .from(schema.deltas)
        .where(inArray(schema.deltas.briefingId, briefingIds))
        .orderBy(schema.deltas.rank)
    : [];
  const validArticleIds = new Set(articleIds);
  const deltasByBriefing = new Map<string, typeof deltaRows>();
  for (const row of deltaRows) {
    const existing = deltasByBriefing.get(row.briefingId) ?? [];
    existing.push(row);
    deltasByBriefing.set(row.briefingId, existing);
  }

  const eventRows = await db
    .select({
      id: schema.events.id,
      title: schema.events.title,
      lastUpdatedAt: schema.events.lastUpdatedAt,
      coverageLeft: schema.events.coverageLeft,
      coverageCenter: schema.events.coverageCenter,
      coverageRight: schema.events.coverageRight,
    })
    .from(schema.events)
    .where(
      and(
        eq(schema.events.topicId, topicId),
        eq(schema.events.isMajor, true),
        gte(schema.events.lastUpdatedAt, cacheableSince(48 * 60 * 60 * 1000, READ_BUCKET_MS)),
      ),
    )
    .orderBy(desc(schema.events.lastUpdatedAt))
    .limit(12);
  const eventIds = eventRows.map((event) => event.id);
  const memberships = eventIds.length
    ? await db
        .select({
          eventId: schema.eventArticles.eventId,
          articleId: schema.eventArticles.articleId,
          outletId: schema.articles.outletId,
          dedupeOf: schema.articles.dedupeOf,
        })
        .from(schema.eventArticles)
        .innerJoin(schema.articles, eq(schema.eventArticles.articleId, schema.articles.id))
        .where(inArray(schema.eventArticles.eventId, eventIds))
    : [];
  const articleIdsByEvent = new Map<string, string[]>();
  const outletIdsByEvent = new Map<string, Set<string>>();
  for (const membership of memberships) {
    if (!validArticleIds.has(membership.articleId)) continue;
    const existing = articleIdsByEvent.get(membership.eventId) ?? [];
    existing.push(membership.articleId);
    articleIdsByEvent.set(membership.eventId, existing);
    const outletIds = outletIdsByEvent.get(membership.eventId) ?? new Set<string>();
    if (!membership.dedupeOf) outletIds.add(membership.outletId);
    outletIdsByEvent.set(membership.eventId, outletIds);
  }

  const analyses: Record<string, Analysis> = {};
  if (independentArticleIds.length > 0) {
    const analysisRows = await db
      .select({
        articleId: schema.analyses.articleId,
        version: schema.analyses.version,
        framingScore: schema.analyses.framingScore,
        framingConfidence: schema.analyses.framingConfidence,
        panels: schema.analyses.panels,
        framingProse: schema.analyses.framingProse,
        comparisonProse: schema.analyses.comparisonProse,
        modelId: schema.analyses.modelId,
        promptVersion: schema.analyses.promptVersion,
      })
      .from(schema.analyses)
      .where(and(inArray(schema.analyses.articleId, independentArticleIds), eq(schema.analyses.status, "ok")))
      .orderBy(desc(schema.analyses.version), desc(schema.analyses.createdAt));

    for (const row of analysisRows) {
      if (analyses[row.articleId] || !row.panels || row.framingScore === null || row.framingConfidence === null || !row.framingProse) {
        continue;
      }
      const parsed = analysisSchema.safeParse({
        articleId: row.articleId,
        version: row.version,
        framingScore: row.framingScore,
        framingConfidence: row.framingConfidence,
        languageFindings: row.panels.languageFindings,
        qualityChecklist: row.panels.qualityChecklist,
        framingProse: row.framingProse,
        comparisonProse: row.comparisonProse,
        modelId: row.modelId,
        promptVersion: row.promptVersion,
      });
      if (parsed.success) analyses[row.articleId] = parsed.data;
    }
  }

  const latestDeltas = (currentBriefing ? deltasByBriefing.get(currentBriefing.id) ?? [] : []).map((delta) => ({
    id: delta.id,
    direction: delta.direction,
    statement: delta.statement,
    sourceArticleIds: (delta.sourceArticleIds ?? []).filter((id) => validArticleIds.has(id)),
  }));

  return {
    latestBriefing: currentBriefing
      ? {
          situationMd: currentBriefing.situationMd,
          updatedAt: currentBriefing.updatedAt.toISOString(),
          modelId: currentBriefing.modelId,
          promptVersion: currentBriefing.promptVersion,
        }
      : null,
    historical: briefings.map((briefing) => ({
      date: formatBriefingDate(briefing.briefingDate),
      situationMd: briefing.situationMd,
      deltasCount: deltasByBriefing.get(briefing.id)?.length ?? 0,
      eventsCount: eventRows.filter((event) => event.lastUpdatedAt >= briefing.updatedAt).length,
    })),
    deltas: latestDeltas,
    events: eventRows.map((event) => ({
      id: event.id,
      title: event.title,
      sourceCount: outletIdsByEvent.get(event.id)?.size ?? 0,
      coverage:
        event.coverageLeft !== null && event.coverageCenter !== null && event.coverageRight !== null
          ? { left: event.coverageLeft, center: event.coverageCenter, right: event.coverageRight }
          : null,
      articleIds: articleIdsByEvent.get(event.id) ?? [],
      lastUpdated: event.lastUpdatedAt.toISOString(),
    })),
    analyses,
  };
}

export type OutletListItem = {
  id: string;
  name: string;
  domain: string;
  baselineLean: number | null;
};

export type CatalogArticle = {
  id: string;
  topicSlug: string;
  title: string;
  outletName: string;
  outletDomain: string;
  excerpt: string | null;
  publishedAt: string;
  url: string;
};

export async function listRecentArticlesForCatalog(
  databaseUrl?: string,
  limit = CATALOG_ARTICLE_MAX,
  offset = 0,
): Promise<CatalogArticle[]> {
  const db = getDb(databaseUrl);
  if (!db) return [];
  const pageLimit = clampLimit(limit, CATALOG_ARTICLE_MAX, CATALOG_ARTICLE_MAX);
  const pageOffset = clampOffset(offset);
  const since = cacheableSince(7 * 24 * 60 * 60 * 1000, 15 * 60 * 1000);
  const rows = await db
    .select({
      id: schema.articles.id,
      topicSlug: schema.topics.slug,
      title: schema.articles.title,
      outletName: schema.outlets.name,
      outletDomain: schema.outlets.domain,
      excerpt: schema.articles.excerpt,
      publishedAt: schema.articles.publishedAt,
      url: schema.articles.canonicalUrl,
    })
    .from(schema.articles)
    .innerJoin(schema.topics, eq(schema.articles.topicId, schema.topics.id))
    .innerJoin(schema.outlets, eq(schema.articles.outletId, schema.outlets.id))
    .where(gte(schema.articles.publishedAt, since))
    .orderBy(desc(schema.articles.publishedAt))
    .limit(pageLimit)
    .offset(pageOffset);
  return rows.map((row) => ({ ...row, publishedAt: row.publishedAt.toISOString() }));
}

export async function listOutlets(databaseUrl?: string): Promise<OutletListItem[]> {
  const db = getDb(databaseUrl);
  if (!db) return [];
  const rows = await db
    .select({
      id: schema.outlets.id,
      name: schema.outlets.name,
      domain: schema.outlets.domain,
      baselineLean: schema.outlets.baselineLean,
    })
    .from(schema.outlets)
    .orderBy(schema.outlets.name);
  return rows;
}
