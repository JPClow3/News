import { relations, sql } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  real,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { customType } from "drizzle-orm/pg-core";
import type { LanguageFindings, QualityChecklist } from "@news/core";

/* ── pgvector ─────────────────────────────────────────────────── */

const vector = (dimension: number) => {
  const builder = customType<{ data: number[]; driverData: string }>({
    dataType: () => `vector(${dimension})`,
    toDriver: (value) => JSON.stringify(value),
  });
  return (name: string) => builder(name);
};

export const EMBEDDING_DIMENSIONS = 1536;

/* ── Enums ────────────────────────────────────────────────────── */

export const topicStatusEnum = pgEnum("topic_status", ["active", "paused"]);
export const sourceKindEnum = pgEnum("source_kind", [
  "publisher",
  "first_party",
  "research",
  "government",
  "wire",
  "aggregator",
  "social",
  "unknown",
]);
export const analysisStatusEnum = pgEnum("analysis_status", ["ok", "failed"]);
export const ingestRunStatusEnum = pgEnum("ingest_run_status", [
  "running",
  "ok",
  "partial",
  "failed",
]);
export const intelligenceStageEnum = pgEnum("intelligence_stage", [
  "cluster",
  "analyze",
  "brief",
]);
export const intelligenceRunStatusEnum = pgEnum("intelligence_run_status", [
  "running",
  "ok",
  "partial",
  "failed",
]);
export const intelligenceAttemptStatusEnum = pgEnum("intelligence_attempt_status", [
  "succeeded",
  "retrying",
  "failed",
]);
export const deltaDirectionEnum = pgEnum("delta_direction", [
  "up",
  "down",
  "flat",
  "new",
]);

/* ── Identity & following ─────────────────────────────────────── */

export const users = pgTable("users", {
  id: uuid("id").primaryKey(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const follows = pgTable(
  "follows",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    topicId: uuid("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.topicId] }), index("follows_user_idx").on(t.userId)],
);

/* ── Topics & outlets ─────────────────────────────────────────── */

export const topics = pgTable(
  "topics",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    displayName: text("display_name").notNull(),
    icon: text("icon").notNull().default("📰"),
    query: jsonb("query").$type<Record<string, unknown>>().notNull().default({}),
    status: topicStatusEnum("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("topics_slug_idx").on(t.slug)],
);

export const outlets = pgTable("outlets", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull().unique(),
  domain: text("domain").notNull().unique(),
  sourceKind: sourceKindEnum("source_kind").notNull().default("publisher"),
  baselineLean: smallint("baseline_lean"),
  baselineSource: text("baseline_source"),
  baselineConfidence: smallint("baseline_confidence"),
});

/** HTTP validators and last outcome for conditional feed requests. */
export const feedCache = pgTable("feed_cache", {
  feedUrl: text("feed_url").primaryKey(),
  etag: text("etag"),
  lastModified: text("last_modified"),
  checkedAt: timestamp("checked_at", { withTimezone: true }).notNull().defaultNow(),
  lastStatus: smallint("last_status"),
  lastError: text("last_error"),
});

/** Durable per-topic ingest outcome. A running row also exposes interrupted runs. */
export const ingestRuns = pgTable(
  "ingest_runs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    topicId: uuid("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    status: ingestRunStatusEnum("status").notNull().default("running"),
    metrics: jsonb("metrics").$type<Record<string, number>>().notNull().default({}),
    errors: jsonb("errors").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
  },
  (t) => [index("ingest_runs_topic_started_idx").on(t.topicId, t.startedAt)],
);

/** Durable per-topic cluster/analysis/briefing outcome for retry and operations. */
export const intelligenceRuns = pgTable(
  "intelligence_runs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    topicId: uuid("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    stage: intelligenceStageEnum("stage").notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    status: intelligenceRunStatusEnum("status").notNull().default("running"),
    modelId: text("model_id"),
    metrics: jsonb("metrics").$type<Record<string, number>>().notNull().default({}),
    errors: jsonb("errors").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
  },
  (t) => [index("intelligence_runs_topic_stage_started_idx").on(t.topicId, t.stage, t.startedAt)],
);

/* ── Articles & analysis ──────────────────────────────────────── */

export const articles = pgTable(
  "articles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    topicId: uuid("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    outletId: uuid("outlet_id")
      .notNull()
      .references(() => outlets.id),
    // A publisher article can legitimately belong to more than one tracked
    // topic. Uniqueness is enforced per topic below so cross-topic discovery
    // does not silently disappear after the first topic claims the URL.
    canonicalUrl: text("canonical_url").notNull(),
    // Preserve the URL supplied by the publisher feed/API for enrichment
    // retries. Canonical URLs are identity keys and may remove route-affecting
    // tracking or format parameters.
    sourceUrl: text("source_url"),
    title: text("title").notNull(),
    author: text("author"),
    publishedAt: timestamp("published_at", { withTimezone: true }).notNull(),
    fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
    snapshotKey: text("snapshot_key"),
    excerpt: text("excerpt"),
    wordCount: integer("word_count"),
    dedupeOf: uuid("dedupe_of"),
  },
  (t) => [
    index("articles_topic_published_idx").on(t.topicId, t.publishedAt),
    uniqueIndex("articles_topic_canonical_url_uq").on(t.topicId, t.canonicalUrl),
  ],
);

export const articleEmbeddings = pgTable(
  "article_embeddings",
  {
    articleId: uuid("article_id")
      .primaryKey()
      .references(() => articles.id, { onDelete: "cascade" }),
    embedding: vector(EMBEDDING_DIMENSIONS)("embedding").notNull(),
    model: text("model").notNull(),
  },
  (t) => [
    index("article_embeddings_hnsw_idx").using(
      "hnsw",
      t.embedding.op("vector_cosine_ops"),
    ),
  ],
);

/** JSONB payload contract validated by @news/core Zod schemas before insert. */
export type AnalysisPanelsPayload = {
  languageFindings: LanguageFindings;
  qualityChecklist: QualityChecklist;
};

export const analyses = pgTable(
  "analyses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    articleId: uuid("article_id")
      .notNull()
      .references(() => articles.id, { onDelete: "cascade" }),
    version: integer("version").notNull(),
    framingScore: smallint("framing_score"),
    framingConfidence: smallint("framing_confidence"),
    framingLabel: text("framing_label"),
    panels: jsonb("panels").$type<AnalysisPanelsPayload>(),
    framingProse: text("framing_prose"),
    comparisonProse: text("comparison_prose"),
    modelId: text("model_id").notNull(),
    promptVersion: text("prompt_version").notNull(),
    status: analysisStatusEnum("status").notNull().default("ok"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("analyses_article_version_uq").on(t.articleId, t.version),
    index("analyses_article_ok_idx").on(t.articleId, t.status),
  ],
);

/** Durable provider request attempts, including retry backoff and failures. */
export const intelligenceAttempts = pgTable(
  "intelligence_attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    runId: uuid("run_id")
      .notNull()
      .references(() => intelligenceRuns.id, { onDelete: "cascade" }),
    stage: intelligenceStageEnum("stage").notNull(),
    articleId: uuid("article_id").references(() => articles.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    attempt: integer("attempt").notNull(),
    status: intelligenceAttemptStatusEnum("status").notNull(),
    httpStatus: smallint("http_status"),
    errorMessage: text("error_message"),
    backoffMs: integer("backoff_ms").notNull().default(0),
    durationMs: integer("duration_ms").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("intelligence_attempts_run_created_idx").on(t.runId, t.createdAt),
    index("intelligence_attempts_article_created_idx").on(t.articleId, t.createdAt),
  ],
);

/* ── Events (clusters) ────────────────────────────────────────── */

export const events = pgTable(
  "events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    topicId: uuid("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    firstSeenAt: timestamp("first_seen_at", { withTimezone: true }).notNull(),
    lastUpdatedAt: timestamp("last_updated_at", { withTimezone: true }).notNull(),
    coverageLeft: smallint("coverage_left"),
    coverageCenter: smallint("coverage_center"),
    coverageRight: smallint("coverage_right"),
    isMajor: boolean("is_major").notNull().default(true),
  },
  (t) => [index("events_topic_updated_idx").on(t.topicId, t.lastUpdatedAt)],
);

export const eventArticles = pgTable(
  "event_articles",
  {
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    articleId: uuid("article_id")
      .notNull()
      .references(() => articles.id, { onDelete: "cascade" }),
    similarity: real("similarity"),
  },
  (t) => [primaryKey({ columns: [t.eventId, t.articleId] })],
);

/* ── Briefings & deltas ───────────────────────────────────────── */

export const briefings = pgTable(
  "briefings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    topicId: uuid("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    briefingDate: date("briefing_date").notNull(),
    situationMd: text("situation_md").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    modelId: text("model_id").notNull(),
    promptVersion: text("prompt_version").notNull(),
  },
  (t) => [uniqueIndex("briefings_topic_date_uq").on(t.topicId, t.briefingDate)],
);

export const deltas = pgTable(
  "deltas",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    briefingId: uuid("briefing_id")
      .notNull()
      .references(() => briefings.id, { onDelete: "cascade" }),
    direction: deltaDirectionEnum("direction").notNull(),
    statement: text("statement").notNull(),
    sourceArticleIds: jsonb("source_article_ids")
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    rank: smallint("rank").notNull().default(0),
  },
  (t) => [index("deltas_briefing_rank_idx").on(t.briefingId, t.rank)],
);

/* ── Relations ────────────────────────────────────────────────── */

export const topicsRelations = relations(topics, ({ many }) => ({
  articles: many(articles),
  events: many(events),
  briefings: many(briefings),
  ingestRuns: many(ingestRuns),
  intelligenceRuns: many(intelligenceRuns),
}));

export const ingestRunsRelations = relations(ingestRuns, ({ one }) => ({
  topic: one(topics, { fields: [ingestRuns.topicId], references: [topics.id] }),
}));

export const intelligenceRunsRelations = relations(intelligenceRuns, ({ one, many }) => ({
  topic: one(topics, { fields: [intelligenceRuns.topicId], references: [topics.id] }),
  attempts: many(intelligenceAttempts),
}));

export const articlesRelations = relations(articles, ({ one, many }) => ({
  topic: one(topics, { fields: [articles.topicId], references: [topics.id] }),
  outlet: one(outlets, { fields: [articles.outletId], references: [outlets.id] }),
  analyses: many(analyses),
  intelligenceAttempts: many(intelligenceAttempts),
}));

export const intelligenceAttemptsRelations = relations(intelligenceAttempts, ({ one }) => ({
  run: one(intelligenceRuns, { fields: [intelligenceAttempts.runId], references: [intelligenceRuns.id] }),
  article: one(articles, { fields: [intelligenceAttempts.articleId], references: [articles.id] }),
}));

export const briefingsRelations = relations(briefings, ({ one, many }) => ({
  topic: one(topics, { fields: [briefings.topicId], references: [topics.id] }),
  deltas: many(deltas),
}));
