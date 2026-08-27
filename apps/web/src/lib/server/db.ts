/**
 * Server-only database access. The web app reads from Neon when
 * `DATABASE_URL` is set, otherwise it returns null and callers should
 * fall back to mock data.
 *
 * This module is intentionally small — it only exposes the reads that the
 * topic page and pipeline triggers need today. Phase 2+ (clustering,
 * analysis, briefings) will add their own readers.
 */
import "server-only";
import { and, desc, eq, gte } from "drizzle-orm";
import { createDb, type Database } from "@news/db";
import * as schema from "@news/db/schema";

let cached: Database | null = null;

export function getDb(): Database | null {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  if (!cached) cached = createDb(url);
  return cached;
}

export type TopicListItem = {
  id: string;
  slug: string;
  displayName: string;
  icon: string;
  status: "active" | "paused";
};

export async function listTopics(): Promise<TopicListItem[]> {
  const db = getDb();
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

export type TopicDetail = TopicListItem & {
  query: Record<string, unknown>;
};

export async function getTopicBySlug(slug: string): Promise<TopicDetail | null> {
  const db = getDb();
  if (!db) return null;
  const rows = await db
    .select()
    .from(schema.topics)
    .where(eq(schema.topics.slug, slug))
    .limit(1);
  return (rows[0] ?? null) as TopicDetail | null;
}

export type ArticleListItem = {
  id: string;
  topicId: string;
  outletId: string;
  title: string;
  author: string | null;
  publishedAt: string;
  url: string;
};

export async function listArticlesForTopic(
  topicId: string,
  opts: { sinceHours?: number; limit?: number } = {},
): Promise<ArticleListItem[]> {
  const db = getDb();
  if (!db) return [];
  const sinceHours = opts.sinceHours ?? 72;
  const limit = opts.limit ?? 200;
  const since = new Date(Date.now() - sinceHours * 60 * 60 * 1000);
  const rows = await db
    .select({
      id: schema.articles.id,
      topicId: schema.articles.topicId,
      outletId: schema.articles.outletId,
      title: schema.articles.title,
      author: schema.articles.author,
      publishedAt: schema.articles.publishedAt,
      canonicalUrl: schema.articles.canonicalUrl,
    })
    .from(schema.articles)
    .where(
      and(
        eq(schema.articles.topicId, topicId),
        gte(schema.articles.publishedAt, since),
      ),
    )
    .orderBy(desc(schema.articles.publishedAt))
    .limit(limit);
  return rows.map((r) => ({
    id: r.id,
    topicId: r.topicId,
    outletId: r.outletId,
    title: r.title,
    author: r.author,
    publishedAt: r.publishedAt.toISOString(),
    url: r.canonicalUrl,
  }));
}

export type OutletListItem = {
  id: string;
  name: string;
  domain: string;
  baselineLean: number | null;
};

export async function listOutlets(): Promise<OutletListItem[]> {
  const db = getDb();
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
