/**
 * Provider-backed intelligence stages.
 *
 * Ingest writes source evidence first. These stages consume that evidence,
 * validate every model response, and persist only complete records. A failed
 * model call therefore leaves the last good briefing visible instead of
 * replacing it with an unverified draft.
 */
import { and, desc, eq, gt, gte, inArray, isNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { analyzeArticle, createOpenAIAnalysisProvider } from "@news/analysis";
import {
  canShowCoverageSplit,
  computeCoverageSplit,
  framingLabel,
  languageFindingsSchema,
  qualityChecklistSchema,
  type SourceKind,
} from "@news/core";
import { clusterArticlesBySimilarity } from "@news/clustering";
import {
  createOpenAIBriefingProvider,
  validateBriefingDraft,
  type BriefingEvidence,
} from "@news/briefing";
import { createDb } from "@news/db";
import * as schema from "@news/db/schema";
import { extractArticleText, isUsableArticleText } from "@news/ingestion/html";
import { createR2SnapshotStore, type SnapshotStore } from "@news/ingestion/snapshot";

export type IntelligenceStage = "cluster" | "analyze" | "brief" | "all";

export type IntelligenceBindings = {
  DATABASE_URL?: string;
  OPENAI_API_KEY?: string;
  LLM_MODEL?: string;
  SNAPSHOT_BUCKET?: unknown;
};

export type IntelligenceResult = {
  stage: "cluster" | "analyze" | "brief";
  topicSlug: string;
  status: "ok" | "partial" | "failed";
  processed: number;
  succeeded: number;
  failed: number;
  skipped: number;
  errors: string[];
  durationMs: number;
};

const ANALYSIS_PROMPT_VERSION = "analysis-v3-content-source-evidence";
const BRIEFING_PROMPT_VERSION = "briefing-v5-content-source-evidence";
const LOOKBACK_HOURS = 48;
const CLUSTER_SIMILARITY_THRESHOLD = 0.82;
const BRIEFING_SOURCE_TEXT_LIMIT = 3_000;
const MAX_BRIEFING_SOURCE_TEXTS = 12;
const ANALYSIS_CONCURRENCY = 3;
const BRIEFING_MIN_NEW_ARTICLES = 2;
const BRIEFING_MAX_STALENESS_MS = 6 * 60 * 60 * 1_000;

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function requireOpenAI(apiKey: string): void {
  if (!apiKey) {
    throw Object.assign(new Error("OPENAI_API_KEY is not configured"), {
      code: "OPENAI_API_KEY_MISSING",
    });
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function coverageForClusterArticles(
  articles: Array<{
    baselineLean?: number | null;
    framingScore?: number | null;
    framingConfidence?: number | null;
    dedupeOf?: string | null;
  }>,
): { left: number; center: number; right: number } | null {
  const independent = articles.filter((a) => !a.dedupeOf);
  // docs/bias-scoring.md: Requires >= 5 analyzed/baselined articles before displaying; below that, show source count only.
  const validCount = independent.filter(
    (a) =>
      (a.framingScore != null && Number.isFinite(a.framingScore)) ||
      (a.baselineLean != null && Number.isFinite(a.baselineLean)),
  ).length;

  if (!canShowCoverageSplit(validCount)) {
    return null;
  }

  return computeCoverageSplit(
    independent.map((a) => ({
      articleScore: a.framingScore,
      baseline: a.baselineLean,
      framingConfidence: a.framingConfidence,
    })),
  );
}

function createSnapshotReader(bucket: unknown): SnapshotStore | null {
  return bucket ? createR2SnapshotStore(bucket) : null;
}

async function mapWithConcurrency<T, R>(
  values: T[],
  concurrency: number,
  operation: (value: T) => Promise<R>,
): Promise<R[]> {
  const output = new Array<R>(values.length);
  let nextIndex = 0;
  const workerCount = Math.min(Math.max(1, Math.floor(concurrency)), values.length);

  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (true) {
        const index = nextIndex;
        nextIndex += 1;
        if (index >= values.length) return;
        output[index] = await operation(values[index]!);
      }
    }),
  );

  return output;
}

export function prioritizeBriefingRows<T extends { id: string; outletId: string; dedupeOf?: string | null }>(
  rows: T[],
  eventByArticle: Map<string, BriefingEvidence["event"]>,
): T[] {
  const selected: T[] = [];
  const selectedIds = new Set<string>();
  const selectedEvents = new Set<string>();
  const selectedOutlets = new Set<string>();
  const add = (row: T) => {
    if (selectedIds.has(row.id)) return;
    selected.push(row);
    selectedIds.add(row.id);
    selectedOutlets.add(row.outletId);
    const eventId = eventByArticle.get(row.id)?.id;
    if (eventId) selectedEvents.add(eventId);
  };
  const independentRows = rows.filter((row) => !row.dedupeOf);

  // First spend context on distinct developments covered by distinct outlets.
  for (const row of independentRows) {
    const eventId = eventByArticle.get(row.id)?.id;
    if (eventId && !selectedEvents.has(eventId) && !selectedOutlets.has(row.outletId)) add(row);
  }
  // Then cover additional developments even when the best report shares an outlet.
  for (const row of independentRows) {
    const eventId = eventByArticle.get(row.id)?.id;
    if (eventId && !selectedEvents.has(eventId)) add(row);
  }
  // Then add an outlet-diverse unclustered report set.
  for (const row of independentRows) {
    if (!selectedOutlets.has(row.outletId)) add(row);
  }
  // Finally retain all remaining recent evidence in source order.
  for (const row of rows) add(row);
  return selected;
}

/**
 * Spend the bounded R2 read budget on complete article evidence first. The
 * input is already ordered for development and outlet diversity, so this
 * stable partition preserves that ordering within each evidence tier.
 */
export function prioritizeBriefingSourceTextRows<T extends { snapshotKey?: string | null }>(
  rows: T[],
  limit: number,
): T[] {
  const boundedLimit = Math.max(0, Math.floor(limit));
  return [
    ...rows.filter((row) => Boolean(row.snapshotKey)),
    ...rows.filter((row) => !row.snapshotKey),
  ].slice(0, boundedLimit);
}

/** Return only original reports for freshness and corroboration signals. */
export function independentArticleIds<T extends { id: string; dedupeOf?: string | null }>(rows: T[]): string[] {
  return rows.filter((row) => !row.dedupeOf).map((row) => row.id);
}

export function shouldRefreshAnalysis(
  latest: {
    status: "ok" | "failed";
    promptVersion?: string | null;
    comparisonProse?: string | null;
  } | null | undefined,
  hasComparisonContext: boolean,
): boolean {
  if (!latest || latest.status !== "ok") return true;
  // Prompt upgrades must create a new version rather than silently leaving an
  // older, weaker analysis in the current briefing.
  if (latest.promptVersion !== ANALYSIS_PROMPT_VERSION) return true;
  // A cluster can become multi-source after the first analysis. Revisit the
  // article once peer evidence exists so comparison prose is not permanently
  // missing from the digest.
  return hasComparisonContext && !latest.comparisonProse;
}

export function shouldRefreshBriefing(
  previous: { updatedAt: Date; briefingDate?: string | null; promptVersion?: string | null } | null | undefined,
  latestArticleFetchedAt: Date | null | undefined,
  latestAnalysisAt: Date | null | undefined,
  signals?: {
    now?: Date;
    currentBriefingDate?: string;
    newArticleCount?: number;
    newOutletCount?: number;
    newMajorEventCount?: number;
  },
): boolean {
  if (!previous) return true;
  if (previous.promptVersion !== BRIEFING_PROMPT_VERSION) return true;
  if (latestAnalysisAt !== null && latestAnalysisAt !== undefined && latestAnalysisAt > previous.updatedAt) {
    return true;
  }
  const hasNewArticles = latestArticleFetchedAt !== null
    && latestArticleFetchedAt !== undefined
    && latestArticleFetchedAt > previous.updatedAt;
  if (!hasNewArticles) return false;
  // Callers that do not provide coverage signals retain the historical
  // conservative behavior: any new article triggers a refresh.
  if (!signals) return true;

  // A new calendar day always gets a fresh briefing, even when only one
  // publisher has reported so far.
  if (signals.currentBriefingDate && previous.briefingDate && signals.currentBriefingDate !== previous.briefingDate) {
    return true;
  }
  // Independent coverage and durable multi-source events are high-signal
  // changes; regenerate immediately when either arrives.
  if ((signals.newArticleCount ?? 0) >= BRIEFING_MIN_NEW_ARTICLES) return true;
  if ((signals.newOutletCount ?? 0) >= 2) return true;
  if ((signals.newMajorEventCount ?? 0) > 0) return true;
  // Do not defer a lone report forever. This is also the safety valve for a
  // topic whose reporting remains single-source during a quiet news cycle.
  const now = signals.now ?? new Date();
  return now.getTime() - previous.updatedAt.getTime() >= BRIEFING_MAX_STALENESS_MS;
}

/**
 * Cluster only when evidence changed after the last successful run.
 * No evidence means there is nothing to group, so the embedding read can be skipped.
 */
export function shouldRunCluster(latestEvidenceAt: Date | null, lastSuccessAt: Date | null): boolean {
  if (!latestEvidenceAt) return false;
  if (!lastSuccessAt) return true;
  return latestEvidenceAt.getTime() > lastSuccessAt.getTime();
}

/**
 * Skip the briefing's article and situation-text reads when a cheap preflight
 * already knows `shouldRefreshBriefing` would return false.
 * Signals that only matter after a new article (a new day, a lone report, new
 * events) are evaluated on the full path, so this returns true only when the
 * wider article set also has nothing new.
 */
export function shouldSkipBriefingPreflight(input: {
  independentArticleCount: number;
  previous: { updatedAt: Date; promptVersion: string | null } | null;
  latestAnalysisAt: Date | null;
  latestIndependentFetchedAt: Date | null;
}): boolean {
  if (input.independentArticleCount === 0) return true;
  const previous = input.previous;
  if (!previous) return false;
  if (previous.promptVersion !== BRIEFING_PROMPT_VERSION) return false;
  if (input.latestAnalysisAt && input.latestAnalysisAt.getTime() > previous.updatedAt.getTime()) return false;
  const hasNewArticles = input.latestIndependentFetchedAt !== null
    && input.latestIndependentFetchedAt.getTime() > previous.updatedAt.getTime();
  return !hasNewArticles;
}

function asDate(value: Date | string | null | undefined): Date | null {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function laterDate(left: Date | null, right: Date | null): Date | null {
  if (!left) return right;
  if (!right) return left;
  return left.getTime() >= right.getTime() ? left : right;
}

type IntelligenceStageResult = Exclude<IntelligenceStage, "all">;

type ProviderAttemptEvent = {
  attempt: number;
  status: "succeeded" | "retrying" | "failed";
  httpStatus?: number;
  errorMessage?: string;
  backoffMs: number;
  durationMs: number;
  articleId?: string;
};

function failedStageResult(
  stage: IntelligenceStageResult,
  topicSlug: string,
  startedAt: number,
  error: unknown,
): IntelligenceResult {
  return {
    stage,
    topicSlug,
    status: "failed",
    processed: 0,
    succeeded: 0,
    failed: 1,
    skipped: 0,
    errors: [`${stage} failed for ${topicSlug}: ${errorMessage(error)}`.slice(0, 500)],
    durationMs: Date.now() - startedAt,
  };
}

async function startIntelligenceRun(
  db: ReturnType<typeof createDb>,
  topicId: string,
  stage: IntelligenceStageResult,
  modelId: string,
  startedAt: Date,
): Promise<string | null> {
  try {
    const rows = await db
      .insert(schema.intelligenceRuns)
      .values({
        topicId,
        stage,
        startedAt,
        modelId: stage === "cluster" ? null : modelId,
      })
      .returning({ id: schema.intelligenceRuns.id });
    return rows[0]?.id ?? null;
  } catch (error) {
    // Observability must never make a source or provider stage fail.
    console.error(`[intelligence] Could not start ${stage} audit: ${errorMessage(error)}`);
    return null;
  }
}

async function finishIntelligenceRun(
  db: ReturnType<typeof createDb>,
  runId: string | null,
  result: IntelligenceResult,
  finishedAt: Date,
): Promise<void> {
  if (!runId) return;
  try {
    await db
      .update(schema.intelligenceRuns)
      .set({
        finishedAt,
        status: result.status,
        metrics: {
          processed: result.processed,
          succeeded: result.succeeded,
          failed: result.failed,
          skipped: result.skipped,
          durationMs: result.durationMs,
        },
        errors: result.errors.slice(0, 20),
      })
      .where(eq(schema.intelligenceRuns.id, runId));
  } catch (error) {
    console.error(`[intelligence] Could not finish audit ${runId}: ${errorMessage(error)}`);
  }
}

async function recordProviderAttempt(
  db: ReturnType<typeof createDb>,
  runId: string | null,
  stage: IntelligenceStageResult,
  event: ProviderAttemptEvent,
): Promise<void> {
  if (!runId) return;
  try {
    await db.insert(schema.intelligenceAttempts).values({
      runId,
      stage,
      articleId: event.articleId ?? null,
      provider: "openai",
      attempt: event.attempt,
      status: event.status,
      httpStatus: event.httpStatus ?? null,
      errorMessage: event.errorMessage?.slice(0, 500) ?? null,
      backoffMs: event.backoffMs,
      durationMs: event.durationMs,
    });
  } catch (error) {
    // Attempt telemetry is best effort and must never change provider behavior.
    console.error(`[intelligence] Could not record ${stage} provider attempt: ${errorMessage(error)}`);
  }
}

type ArticleTextEvidence = {
  text: string;
  source: "snapshot" | "feed_excerpt";
};

async function readArticleEvidence(
  article: { snapshotKey: string | null; excerpt: string | null; title: string },
  snapshots: SnapshotStore | null,
): Promise<ArticleTextEvidence> {
  if (snapshots && article.snapshotKey) {
    try {
      const bytes = await snapshots.get(article.snapshotKey);
      if (bytes) {
        const text = extractArticleText(new TextDecoder().decode(bytes));
        if (isUsableArticleText(text)) return { text, source: "snapshot" };
      }
    } catch {
      // A stale/missing snapshot should not prevent analysis of the retained
      // feed excerpt. The failure is reflected by the shorter evidence input.
    }
  }
  return {
    text: [article.title, article.excerpt ?? ""].filter(Boolean).join("\n\n").trim(),
    source: "feed_excerpt",
  };
}

async function activeTopics(db: ReturnType<typeof createDb>, topicSlug?: string) {
  const topics = await db
    .select()
    .from(schema.topics)
    .where(eq(schema.topics.status, "active"));
  if (!topicSlug) return topics;
  const selected = topics.filter((topic) => topic.slug === topicSlug);
  if (selected.length === 0) {
    const error = Object.assign(new Error(`Unknown active topic: ${topicSlug}`), {
      code: "TOPIC_NOT_FOUND",
    });
    throw error;
  }
  return selected;
}

async function clusterTopic(
  db: ReturnType<typeof createDb>,
  topic: typeof schema.topics.$inferSelect,
): Promise<IntelligenceResult> {
  const startedAt = Date.now();
  const since = new Date(startedAt - LOOKBACK_HOURS * 60 * 60 * 1000);
  const [latestArticle] = await db
    .select({ fetchedAt: schema.articles.fetchedAt })
    .from(schema.articles)
    .where(and(eq(schema.articles.topicId, topic.id), gte(schema.articles.publishedAt, since)))
    .orderBy(desc(schema.articles.fetchedAt))
    .limit(1);
  const [latestAnalysis] = await db
    .select({ createdAt: schema.analyses.createdAt })
    .from(schema.analyses)
    .innerJoin(schema.articles, eq(schema.analyses.articleId, schema.articles.id))
    .where(and(
      eq(schema.articles.topicId, topic.id),
      gte(schema.articles.publishedAt, since),
      eq(schema.analyses.status, "ok"),
    ))
    .orderBy(desc(schema.analyses.createdAt))
    .limit(1);
  const [lastCluster] = await db
    .select({ finishedAt: schema.intelligenceRuns.finishedAt })
    .from(schema.intelligenceRuns)
    .where(and(
      eq(schema.intelligenceRuns.topicId, topic.id),
      eq(schema.intelligenceRuns.stage, "cluster"),
      eq(schema.intelligenceRuns.status, "ok"),
    ))
    .orderBy(desc(schema.intelligenceRuns.finishedAt))
    .limit(1);
  const latestEvidenceAt = laterDate(
    asDate(latestArticle?.fetchedAt),
    asDate(latestAnalysis?.createdAt),
  );
  if (!shouldRunCluster(latestEvidenceAt, asDate(lastCluster?.finishedAt))) {
    return {
      stage: "cluster",
      topicSlug: topic.slug,
      status: "ok",
      processed: 0,
      succeeded: 0,
      failed: 0,
      skipped: 1,
      errors: [],
      durationMs: Date.now() - startedAt,
    };
  }
  const articleRows = await db
    .select({
      id: schema.articles.id,
      title: schema.articles.title,
      publishedAt: schema.articles.publishedAt,
      outletId: schema.articles.outletId,
      baselineLean: schema.outlets.baselineLean,
      dedupeOf: schema.articles.dedupeOf,
    })
    .from(schema.articles)
    .innerJoin(schema.articleEmbeddings, eq(schema.articleEmbeddings.articleId, schema.articles.id))
    .innerJoin(schema.outlets, eq(schema.articles.outletId, schema.outlets.id))
    .where(and(eq(schema.articles.topicId, topic.id), gte(schema.articles.publishedAt, since)))
    // Preserve room for independently reported developments when a high
    // volume source has produced many known syndicated copies. Secondary
    // rows remain eligible after the independent window is covered.
    .orderBy(desc(isNull(schema.articles.dedupeOf)), desc(schema.articles.publishedAt))
    .limit(400);

  const articleIds = articleRows.map((article) => article.id);
  const analysisRows = articleIds.length
    ? await db
        .select({
          articleId: schema.analyses.articleId,
          framingScore: schema.analyses.framingScore,
          framingConfidence: schema.analyses.framingConfidence,
          version: schema.analyses.version,
          createdAt: schema.analyses.createdAt,
        })
        .from(schema.analyses)
        .where(and(inArray(schema.analyses.articleId, articleIds), eq(schema.analyses.status, "ok")))
        .orderBy(desc(schema.analyses.version), desc(schema.analyses.createdAt))
    : [];
  const latestAnalysisByArticle = new Map<string, (typeof analysisRows)[number]>();
  for (const analysis of analysisRows) {
    if (!latestAnalysisByArticle.has(analysis.articleId)) latestAnalysisByArticle.set(analysis.articleId, analysis);
  }

  // Score pairs inside Postgres and return only those above the threshold.
  // Pulling 1536-dimension vectors as text cost ~19 KB per article per run
  // and was the bulk of the Neon Free plan's 5 GB monthly egress.
  const left = alias(schema.articleEmbeddings, "left_embedding");
  const right = alias(schema.articleEmbeddings, "right_embedding");
  const similarPairs = articleIds.length > 1
    ? await db
        .select({
          a: left.articleId,
          b: right.articleId,
          similarity: sql<number>`1 - (${left.embedding} <=> ${right.embedding})`.mapWith(Number),
        })
        .from(left)
        .innerJoin(right, sql`${left.articleId} < ${right.articleId}`)
        .where(and(
          inArray(left.articleId, articleIds),
          inArray(right.articleId, articleIds),
          sql`${left.embedding} <=> ${right.embedding} <= ${1 - CLUSTER_SIMILARITY_THRESHOLD}`,
        ))
    : [];
  const similarityByPair = new Map<string, number>();
  for (const pair of similarPairs) {
    similarityByPair.set(`${pair.a}:${pair.b}`, pair.similarity);
    similarityByPair.set(`${pair.b}:${pair.a}`, pair.similarity);
  }
  const clusters = clusterArticlesBySimilarity(
    articleRows.map((article) => ({ id: article.id, publishedAt: article.publishedAt })),
    (articleId, representativeId) => similarityByPair.get(`${articleId}:${representativeId}`) ?? -1,
    {
      now: new Date(startedAt),
      windowHours: LOOKBACK_HOURS,
      similarityThreshold: CLUSTER_SIMILARITY_THRESHOLD,
    },
  );
  const articleById = new Map(articleRows.map((article) => [article.id, article]));

  const existingEvents = await db
    .select({
      id: schema.events.id,
      title: schema.events.title,
      firstSeenAt: schema.events.firstSeenAt,
      lastUpdatedAt: schema.events.lastUpdatedAt,
      isMajor: schema.events.isMajor,
    })
    .from(schema.events)
    // Include older derived events while matching so a new report can extend
    // a story whose previous article just aged out of the rolling window.
    // The read path still filters stale major events before showing them.
    .where(eq(schema.events.topicId, topic.id))
    .orderBy(desc(schema.events.lastUpdatedAt))
    .limit(1_000);
  const existingEventIds = existingEvents.map((event) => event.id);
  const existingMemberships = existingEventIds.length
    ? await db
        .select({ eventId: schema.eventArticles.eventId, articleId: schema.eventArticles.articleId })
        .from(schema.eventArticles)
        .where(inArray(schema.eventArticles.eventId, existingEventIds))
    : [];
  const membersByEvent = new Map<string, Set<string>>();
  for (const membership of existingMemberships) {
    const members = membersByEvent.get(membership.eventId) ?? new Set<string>();
    members.add(membership.articleId);
    membersByEvent.set(membership.eventId, members);
  }

  let succeeded = 0;
  let failed = 0;
  let skipped = 0;
  const errors: string[] = [];
  const claimedEvents = new Set<string>();

  for (const cluster of clusters) {
    const members = cluster.articleIds
      .map((articleId) => articleById.get(articleId))
      .filter((article): article is (typeof articleRows)[number] => Boolean(article));
    if (members.length === 0) {
      skipped += 1;
      continue;
    }

    const overlaps = existingEvents
      .map((event) => ({
        event,
        overlap: members.filter((article) => membersByEvent.get(event.id)?.has(article.id)).length,
      }))
      .filter(({ event, overlap }) => overlap > 0 && !claimedEvents.has(event.id))
      .sort((a, b) => b.overlap - a.overlap || b.event.lastUpdatedAt.getTime() - a.event.lastUpdatedAt.getTime());
    const primary = overlaps[0]?.event;
    const secondary = overlaps.slice(1).map(({ event }) => event.id);
    const eventTitle = members[0]?.title ?? topic.displayName;
    const independentMembers = members.filter((article) => !article.dedupeOf);
    const coverage = coverageForClusterArticles(
      independentMembers.map((article) => ({
        baselineLean: article.baselineLean,
        framingScore: latestAnalysisByArticle.get(article.id)?.framingScore,
        framingConfidence: latestAnalysisByArticle.get(article.id)?.framingConfidence,
        dedupeOf: article.dedupeOf,
      })),
    );
    const independentOutlets = new Set(independentMembers.map((article) => article.outletId));
    const isMajor = independentMembers.length >= 2 && independentOutlets.size >= 2;

    let createdEventId: string | undefined;
    try {
      let eventId = primary?.id;
      if (eventId) {
        // postgres-js supports interactive transactions (unlike neon-http's batch API).
        await db.transaction(async (tx) => {
          await tx
            .update(schema.events)
            .set({
              title: eventTitle,
              firstSeenAt: cluster.firstSeenAt,
              lastUpdatedAt: cluster.lastUpdatedAt,
              coverageLeft: coverage?.left ?? null,
              coverageCenter: coverage?.center ?? null,
              coverageRight: coverage?.right ?? null,
              isMajor,
            })
            .where(eq(schema.events.id, eventId));
          await tx.delete(schema.eventArticles).where(eq(schema.eventArticles.eventId, eventId));
          await tx.insert(schema.eventArticles).values(
            members.map((article) => ({
              eventId,
              articleId: article.id,
              similarity: cluster.similarities[article.id] ?? null,
            })),
          );
        });
      } else {
        const inserted = await db
          .insert(schema.events)
          .values({
            topicId: topic.id,
            title: eventTitle,
            firstSeenAt: cluster.firstSeenAt,
            lastUpdatedAt: cluster.lastUpdatedAt,
            coverageLeft: coverage?.left ?? null,
            coverageCenter: coverage?.center ?? null,
            coverageRight: coverage?.right ?? null,
            isMajor,
          })
          .returning({ id: schema.events.id });
        eventId = inserted[0]?.id;
        createdEventId = eventId;
      }
      if (!eventId) throw new Error("Event upsert returned no id");

      if (createdEventId) {
        await db.insert(schema.eventArticles).values(
          members.map((article) => ({
            eventId,
            articleId: article.id,
            similarity: cluster.similarities[article.id] ?? null,
          })),
        );
      }
      claimedEvents.add(eventId);
      for (const secondaryId of secondary) {
        claimedEvents.add(secondaryId);
        await db.update(schema.events).set({ isMajor: false }).where(eq(schema.events.id, secondaryId));
      }
      succeeded += 1;
    } catch (error) {
      failed += 1;
      if (createdEventId) {
        try {
          await db.delete(schema.events).where(eq(schema.events.id, createdEventId));
        } catch (cleanupError) {
          errors.push(`Cluster cleanup failed for ${createdEventId}: ${errorMessage(cleanupError)}`.slice(0, 500));
        }
      }
      errors.push(`Cluster persistence failed for ${topic.slug}: ${errorMessage(error)}`.slice(0, 500));
    }
  }

  return {
    stage: "cluster",
    topicSlug: topic.slug,
    status: failed === 0 ? "ok" : succeeded > 0 ? "partial" : "failed",
    processed: clusters.length,
    succeeded,
    failed,
    skipped,
    errors: errors.slice(0, 20),
    durationMs: Date.now() - startedAt,
  };
}

async function analyzeTopic(
  db: ReturnType<typeof createDb>,
  topic: typeof schema.topics.$inferSelect,
  apiKey: string,
  modelId: string,
  snapshots: SnapshotStore | null,
  runId: string | null,
  deadline?: number,
): Promise<IntelligenceResult> {
  const startedAt = Date.now();
  const since = new Date(startedAt - LOOKBACK_HOURS * 60 * 60 * 1000);
  const stubs = await db
    .select({ id: schema.articles.id })
    .from(schema.articles)
    // Known syndications remain available as labeled briefing evidence, but
    // analyzing them independently would spend provider budget twice on the
    // same reporting and could distort the source-framing comparison.
    .where(and(
      eq(schema.articles.topicId, topic.id),
      gte(schema.articles.publishedAt, since),
      isNull(schema.articles.dedupeOf),
    ))
    .orderBy(desc(schema.articles.publishedAt))
    .limit(120);
  if (stubs.length === 0) {
    return {
      stage: "analyze",
      topicSlug: topic.slug,
      status: "ok",
      processed: 0,
      succeeded: 0,
      failed: 0,
      skipped: 1,
      errors: [],
      durationMs: Date.now() - startedAt,
    };
  }
  const articleIds = stubs.map((article) => article.id);
  const analysisRows = await db
    .select({
      articleId: schema.analyses.articleId,
      version: schema.analyses.version,
      status: schema.analyses.status,
      promptVersion: schema.analyses.promptVersion,
      comparisonProse: schema.analyses.comparisonProse,
    })
    .from(schema.analyses)
    .where(inArray(schema.analyses.articleId, articleIds))
    .orderBy(desc(schema.analyses.version), desc(schema.analyses.createdAt));
  const latestByArticle = new Map<string, (typeof analysisRows)[number]>();
  for (const row of analysisRows) {
    if (!latestByArticle.has(row.articleId)) latestByArticle.set(row.articleId, row);
  }
  const targetMemberships = await db
    .select({ articleId: schema.eventArticles.articleId, eventId: schema.eventArticles.eventId })
    .from(schema.eventArticles)
    .innerJoin(schema.events, eq(schema.eventArticles.eventId, schema.events.id))
    .where(
      and(
        eq(schema.events.topicId, topic.id),
        eq(schema.events.isMajor, true),
        gte(schema.events.lastUpdatedAt, since),
        inArray(schema.eventArticles.articleId, articleIds),
      ),
    );
  const eventIds = [...new Set(targetMemberships.map((membership) => membership.eventId))];
  const peerIdRows = eventIds.length
    ? await db
        .select({
          eventId: schema.eventArticles.eventId,
          articleId: schema.eventArticles.articleId,
        })
        .from(schema.eventArticles)
        .innerJoin(schema.articles, eq(schema.eventArticles.articleId, schema.articles.id))
        .where(and(inArray(schema.eventArticles.eventId, eventIds), isNull(schema.articles.dedupeOf)))
        .limit(2_000)
    : [];
  const independentIdsByEvent = new Map<string, Set<string>>();
  for (const peer of peerIdRows) {
    const ids = independentIdsByEvent.get(peer.eventId) ?? new Set<string>();
    ids.add(peer.articleId);
    independentIdsByEvent.set(peer.eventId, ids);
  }
  const articleHasComparisonContext = (articleId: string) => targetMemberships.some((membership) => (
    membership.articleId === articleId && (independentIdsByEvent.get(membership.eventId)?.size ?? 0) > 1
  ));
  const pendingIds = articleIds.filter((articleId) => (
    shouldRefreshAnalysis(latestByArticle.get(articleId), articleHasComparisonContext(articleId))
  ));
  const skippedAlready = articleIds.length - pendingIds.length;
  if (pendingIds.length === 0) {
    return {
      stage: "analyze",
      topicSlug: topic.slug,
      status: "ok",
      processed: 0,
      succeeded: 0,
      failed: 0,
      skipped: skippedAlready,
      errors: [],
      durationMs: Date.now() - startedAt,
    };
  }
  const articles = await db
    .select({
      id: schema.articles.id,
      title: schema.articles.title,
      excerpt: schema.articles.excerpt,
      snapshotKey: schema.articles.snapshotKey,
      outletName: schema.outlets.name,
      sourceKind: schema.outlets.sourceKind,
      dedupeOf: schema.articles.dedupeOf,
    })
    .from(schema.articles)
    .innerJoin(schema.outlets, eq(schema.articles.outletId, schema.outlets.id))
    .where(inArray(schema.articles.id, pendingIds))
    .orderBy(desc(schema.articles.publishedAt));
  const pendingIdSet = new Set(articles.map((article) => article.id));
  const comparisonContextByArticle = new Map<string, string>();
  const contextEventIds = [...new Set(
    targetMemberships
      .filter((membership) => pendingIdSet.has(membership.articleId))
      .map((membership) => membership.eventId),
  )];
  if (contextEventIds.length > 0) {
    const peerRows = await db
      .select({
        eventId: schema.eventArticles.eventId,
        eventTitle: schema.events.title,
        articleId: schema.eventArticles.articleId,
        title: schema.articles.title,
        excerpt: schema.articles.excerpt,
        outletName: schema.outlets.name,
        sourceKind: schema.outlets.sourceKind,
        publishedAt: schema.articles.publishedAt,
      })
      .from(schema.eventArticles)
      .innerJoin(schema.events, eq(schema.eventArticles.eventId, schema.events.id))
      .innerJoin(schema.articles, eq(schema.eventArticles.articleId, schema.articles.id))
      .innerJoin(schema.outlets, eq(schema.articles.outletId, schema.outlets.id))
      .where(and(inArray(schema.eventArticles.eventId, contextEventIds), isNull(schema.articles.dedupeOf)))
      .orderBy(desc(schema.articles.publishedAt));
    const rowsByEvent = new Map<string, typeof peerRows>();
    for (const row of peerRows) {
      const existing = rowsByEvent.get(row.eventId) ?? [];
      existing.push(row);
      rowsByEvent.set(row.eventId, existing);
    }
    for (const target of targetMemberships) {
      const seenPeers = new Set<string>();
      const peers = (rowsByEvent.get(target.eventId) ?? [])
        .filter((peer) => peer.articleId !== target.articleId && !seenPeers.has(peer.articleId))
        .filter((peer) => {
          seenPeers.add(peer.articleId);
          return true;
        })
        .slice(0, 4);
      if (peers.length === 0) continue;
      const context = [
        `Story cluster: ${peers[0]?.eventTitle ?? "related reports"}`,
        ...peers.map((peer) => `[${peer.articleId}] ${peer.outletName} (${peer.sourceKind}): ${peer.title}${peer.excerpt ? ` — ${peer.excerpt}` : ""}`),
      ].join("\n");
      const previous = comparisonContextByArticle.get(target.articleId);
      comparisonContextByArticle.set(target.articleId, previous ? `${previous}\n${context}` : context);
    }
  }
  const provider = createOpenAIAnalysisProvider({
    apiKey,
    modelId,
    onAttempt: (event) => recordProviderAttempt(db, runId, "analyze", event),
  });
  const outcomes = await mapWithConcurrency(articles, ANALYSIS_CONCURRENCY, async (article) => {
    if (deadline !== undefined && Date.now() >= deadline) {
      return { processed: 0, succeeded: 0, failed: 0, skipped: 1, errors: [] as string[] };
    }
    const latestRow = latestByArticle.get(article.id);
    const latest = latestRow ? [latestRow] : [];
    if (!shouldRefreshAnalysis(latest[0], Boolean(comparisonContextByArticle.get(article.id)))) {
      return { processed: 0, succeeded: 0, failed: 0, skipped: 1, errors: [] as string[] };
    }

    const version = (latest[0]?.version ?? 0) + 1;
    try {
      const articleEvidence = await readArticleEvidence(article, snapshots);
      if (articleEvidence.text.length < 40) {
        return { processed: 1, succeeded: 0, failed: 0, skipped: 1, errors: [] as string[] };
      }
      const analysis = await analyzeArticle(
        {
          articleId: article.id,
          articleText: articleEvidence.text,
          version,
          modelId,
          promptVersion: ANALYSIS_PROMPT_VERSION,
          sourceContext: `${article.outletName} (${article.sourceKind}); content evidence: ${articleEvidence.source === "snapshot" ? "full article snapshot" : "publisher feed excerpt only; context may be incomplete"}${article.dedupeOf ? `; known syndication of article ${article.dedupeOf}; treat this as secondary evidence, not independent corroboration` : ""}`,
          comparisonContext: comparisonContextByArticle.get(article.id) ?? null,
        },
        provider,
      );
      await db.insert(schema.analyses).values({
        articleId: article.id,
        version: analysis.version,
        framingScore: analysis.framingScore,
        framingConfidence: analysis.framingConfidence,
        framingLabel: framingLabel(analysis.framingScore),
        panels: {
          languageFindings: analysis.languageFindings,
          qualityChecklist: analysis.qualityChecklist,
        },
        framingProse: analysis.framingProse,
        comparisonProse: analysis.comparisonProse,
        modelId: analysis.modelId,
        promptVersion: analysis.promptVersion,
        status: "ok",
      });
      return { processed: 1, succeeded: 1, failed: 0, skipped: 0, errors: [] as string[] };
    } catch (error) {
      const message = `Analysis failed for ${article.id}: ${errorMessage(error)}`;
      const errors = [message.slice(0, 500)];
      try {
        await db.insert(schema.analyses).values({
          articleId: article.id,
          version,
          framingScore: null,
          framingConfidence: null,
          framingLabel: null,
          panels: null,
          framingProse: null,
          comparisonProse: null,
          modelId,
          promptVersion: ANALYSIS_PROMPT_VERSION,
          status: "failed",
        });
      } catch (auditError) {
        errors.push(`Analysis failure audit failed for ${article.id}: ${errorMessage(auditError)}`.slice(0, 500));
      }
      return { processed: 1, succeeded: 0, failed: 1, skipped: 0, errors };
    }
  });

  const processed = outcomes.reduce((total, outcome) => total + outcome.processed, 0);
  const succeeded = outcomes.reduce((total, outcome) => total + outcome.succeeded, 0);
  const failed = outcomes.reduce((total, outcome) => total + outcome.failed, 0);
  const skipped = skippedAlready + outcomes.reduce((total, outcome) => total + outcome.skipped, 0);
  const errors = outcomes.flatMap((outcome) => outcome.errors).slice(0, 20);

  return {
    stage: "analyze",
    topicSlug: topic.slug,
    status: failed === 0 ? "ok" : succeeded > 0 ? "partial" : "failed",
    processed,
    succeeded,
    failed,
    skipped,
    errors: errors.slice(0, 20),
    durationMs: Date.now() - startedAt,
  };
}

async function briefingPreflightCanSkip(
  db: ReturnType<typeof createDb>,
  topicId: string,
  since: Date,
): Promise<boolean> {
  const [independent] = await db
    .select({ fetchedAt: schema.articles.fetchedAt })
    .from(schema.articles)
    .where(and(
      eq(schema.articles.topicId, topicId),
      gte(schema.articles.publishedAt, since),
      isNull(schema.articles.dedupeOf),
    ))
    .orderBy(desc(schema.articles.fetchedAt))
    .limit(1);
  if (!independent) {
    return shouldSkipBriefingPreflight({
      independentArticleCount: 0,
      previous: null,
      latestAnalysisAt: null,
      latestIndependentFetchedAt: null,
    });
  }
  const [previous] = await db
    .select({
      updatedAt: schema.briefings.updatedAt,
      promptVersion: schema.briefings.promptVersion,
    })
    .from(schema.briefings)
    .where(eq(schema.briefings.topicId, topicId))
    .orderBy(desc(schema.briefings.briefingDate), desc(schema.briefings.updatedAt))
    .limit(1);
  const [latestAnalysis] = await db
    .select({ createdAt: schema.analyses.createdAt })
    .from(schema.analyses)
    .innerJoin(schema.articles, eq(schema.analyses.articleId, schema.articles.id))
    .where(and(
      eq(schema.articles.topicId, topicId),
      gte(schema.articles.publishedAt, since),
      isNull(schema.articles.dedupeOf),
      eq(schema.analyses.status, "ok"),
    ))
    .orderBy(desc(schema.analyses.createdAt))
    .limit(1);
  return shouldSkipBriefingPreflight({
    independentArticleCount: 1,
    previous: previous
      ? { updatedAt: asDate(previous.updatedAt) ?? previous.updatedAt, promptVersion: previous.promptVersion }
      : null,
    latestAnalysisAt: asDate(latestAnalysis?.createdAt),
    latestIndependentFetchedAt: asDate(independent.fetchedAt),
  });
}

async function briefTopic(
  db: ReturnType<typeof createDb>,
  topic: typeof schema.topics.$inferSelect,
  apiKey: string,
  modelId: string,
  snapshots: SnapshotStore | null,
  runId: string | null,
): Promise<IntelligenceResult> {
  const startedAt = Date.now();
  const since = new Date(startedAt - LOOKBACK_HOURS * 60 * 60 * 1000);
  if (await briefingPreflightCanSkip(db, topic.id, since)) {
    return {
      stage: "brief",
      topicSlug: topic.slug,
      status: "ok",
      processed: 0,
      succeeded: 0,
      failed: 0,
      skipped: 1,
      errors: [],
      durationMs: Date.now() - startedAt,
    };
  }
  const rows = await db
    .select({
      id: schema.articles.id,
      title: schema.articles.title,
      excerpt: schema.articles.excerpt,
      publishedAt: schema.articles.publishedAt,
      fetchedAt: schema.articles.fetchedAt,
      snapshotKey: schema.articles.snapshotKey,
      url: schema.articles.canonicalUrl,
      outletId: schema.articles.outletId,
      outletName: schema.outlets.name,
      sourceKind: schema.outlets.sourceKind,
      dedupeOf: schema.articles.dedupeOf,
    })
    .from(schema.articles)
    .innerJoin(schema.outlets, eq(schema.articles.outletId, schema.outlets.id))
    .where(and(eq(schema.articles.topicId, topic.id), gte(schema.articles.publishedAt, since)))
    // The briefing validator requires independent support for every current
    // paragraph and delta. Order originals first so syndicated volume cannot
    // consume the bounded evidence window before distinct reports arrive.
    .orderBy(desc(isNull(schema.articles.dedupeOf)), desc(schema.articles.publishedAt))
    .limit(60);
  if (rows.length === 0) {
    return {
      stage: "brief",
      topicSlug: topic.slug,
      status: "ok",
      processed: 0,
      succeeded: 0,
      failed: 0,
      skipped: 1,
      errors: [],
      durationMs: Date.now() - startedAt,
    };
  }

  const latestBriefing = await db
    .select({
      id: schema.briefings.id,
      briefingDate: schema.briefings.briefingDate,
      situationMd: schema.briefings.situationMd,
      updatedAt: schema.briefings.updatedAt,
      promptVersion: schema.briefings.promptVersion,
    })
    .from(schema.briefings)
    .where(eq(schema.briefings.topicId, topic.id))
    .orderBy(desc(schema.briefings.briefingDate), desc(schema.briefings.updatedAt))
    .limit(1);
  const previous = latestBriefing[0];
  const independentRows = rows.filter((row) => !row.dedupeOf);
  const independentIds = independentArticleIds(rows);
  if (independentRows.length === 0) {
    return {
      stage: "brief",
      topicSlug: topic.slug,
      status: "ok",
      processed: 0,
      succeeded: 0,
      failed: 0,
      skipped: 1,
      errors: [],
      durationMs: Date.now() - startedAt,
    };
  }
  const latestAnalysisUpdate = independentIds.length === 0
    ? []
    : await db
        .select({ createdAt: schema.analyses.createdAt })
        .from(schema.analyses)
        .where(and(inArray(schema.analyses.articleId, independentIds), eq(schema.analyses.status, "ok")))
        .orderBy(desc(schema.analyses.createdAt))
        .limit(1);
  const latestArticleFetchedAt = independentRows.reduce<Date | null>(
    (latest, row) => !latest || row.fetchedAt > latest ? row.fetchedAt : latest,
    null,
  );
  const newRows = previous
    ? independentRows.filter((row) => row.fetchedAt > previous.updatedAt)
    : independentRows;
  const newMajorEvents = previous
    ? await db
        .select({ id: schema.events.id })
        .from(schema.events)
        .where(and(
          eq(schema.events.topicId, topic.id),
          eq(schema.events.isMajor, true),
          gt(schema.events.lastUpdatedAt, previous.updatedAt),
          gte(schema.events.lastUpdatedAt, since),
        ))
        .limit(20)
    : [];
  if (!shouldRefreshBriefing(
    previous,
    latestArticleFetchedAt,
    latestAnalysisUpdate[0]?.createdAt,
    {
      now: new Date(startedAt),
      currentBriefingDate: new Date(startedAt).toISOString().slice(0, 10),
      newArticleCount: newRows.length,
      newOutletCount: new Set(newRows.map((row) => row.outletId)).size,
      newMajorEventCount: newMajorEvents.length,
    },
  )) {
    return {
      stage: "brief",
      topicSlug: topic.slug,
      status: "ok",
      processed: 0,
      succeeded: 0,
      failed: 0,
      skipped: 1,
      errors: [],
      durationMs: Date.now() - startedAt,
    };
  }
  const previousDeltas = previous
    ? await db
        .select({
          direction: schema.deltas.direction,
          statement: schema.deltas.statement,
          sourceArticleIds: schema.deltas.sourceArticleIds,
        })
        .from(schema.deltas)
        .where(eq(schema.deltas.briefingId, previous.id))
        .orderBy(schema.deltas.rank)
    : [];
  const previousBriefing = previous
    ? [
        previous.situationMd,
        previousDeltas.length > 0
          ? `Previous deltas (comparison baseline only):\n${previousDeltas
              .map(
                (delta) =>
                  `- ${delta.direction.toUpperCase()}: ${delta.statement} (evidence: ${delta.sourceArticleIds.join(", ") || "none"})`,
              )
              .join("\n")}`
          : "",
      ].filter(Boolean).join("\n\n")
    : null;
  const analysisRows = await db
    .select({
      articleId: schema.analyses.articleId,
      framingScore: schema.analyses.framingScore,
      framingConfidence: schema.analyses.framingConfidence,
      framingProse: schema.analyses.framingProse,
      comparisonProse: schema.analyses.comparisonProse,
      panels: schema.analyses.panels,
      version: schema.analyses.version,
      createdAt: schema.analyses.createdAt,
    })
    .from(schema.analyses)
    .where(and(inArray(schema.analyses.articleId, independentIds), eq(schema.analyses.status, "ok")))
    .orderBy(desc(schema.analyses.version), desc(schema.analyses.createdAt));
  const latestAnalysisByArticle = new Map<string, (typeof analysisRows)[number]>();
  for (const analysis of analysisRows) {
    if (!latestAnalysisByArticle.has(analysis.articleId)) {
      latestAnalysisByArticle.set(analysis.articleId, analysis);
    }
  }
  const eventMembershipRows = await db
    .select({
      eventId: schema.eventArticles.eventId,
      eventTitle: schema.events.title,
      articleId: schema.eventArticles.articleId,
      coverageLeft: schema.events.coverageLeft,
      coverageCenter: schema.events.coverageCenter,
      coverageRight: schema.events.coverageRight,
      lastUpdatedAt: schema.events.lastUpdatedAt,
    })
    .from(schema.eventArticles)
    .innerJoin(schema.events, eq(schema.eventArticles.eventId, schema.events.id))
    .where(
      and(
        eq(schema.events.topicId, topic.id),
        eq(schema.events.isMajor, true),
        gte(schema.events.lastUpdatedAt, since),
        inArray(schema.eventArticles.articleId, rows.map((row) => row.id)),
      ),
    )
    .orderBy(desc(schema.events.lastUpdatedAt));
  const eventRowsById = new Map<string, typeof eventMembershipRows>();
  for (const row of eventMembershipRows) {
    const existing = eventRowsById.get(row.eventId) ?? [];
    existing.push(row);
    eventRowsById.set(row.eventId, existing);
  }
  const eventByArticle = new Map<string, BriefingEvidence["event"]>();
  for (const eventRows of eventRowsById.values()) {
    const first = eventRows[0];
    if (!first) continue;
    const memberArticles = eventRows
      .map((eventRow) => rows.find((article) => article.id === eventRow.articleId))
      .filter((article): article is (typeof rows)[number] => Boolean(article));
    const event = {
      id: first.eventId,
      title: first.eventTitle,
      sourceCount: new Set(memberArticles.filter((article) => !article.dedupeOf).map((article) => article.outletId)).size,
      coverage: first.coverageLeft !== null && first.coverageCenter !== null && first.coverageRight !== null
        ? { left: first.coverageLeft, center: first.coverageCenter, right: first.coverageRight }
        : null,
    };
    for (const article of memberArticles) {
      if (!eventByArticle.has(article.id)) eventByArticle.set(article.id, event);
    }
  }
  const orderedRows = prioritizeBriefingRows(rows, eventByArticle);
  const sourceTextByArticle = new Map<string, ArticleTextEvidence>();
  const sourceTextRows = prioritizeBriefingSourceTextRows(orderedRows, MAX_BRIEFING_SOURCE_TEXTS);
  const sourceTextResults = snapshots
    ? await Promise.all(sourceTextRows.map(async (row) => [row.id, await readArticleEvidence(row, snapshots)] as const))
    : [];
  for (const [articleId, articleEvidence] of sourceTextResults) {
    if (articleEvidence.text.length >= 40) {
      sourceTextByArticle.set(articleId, {
        text: articleEvidence.text.slice(0, BRIEFING_SOURCE_TEXT_LIMIT),
        source: articleEvidence.source,
      });
    }
  }
  const provider = createOpenAIBriefingProvider({
    apiKey,
    modelId,
    onAttempt: (event) => recordProviderAttempt(db, runId, "brief", event),
  });
  const evidence: BriefingEvidence[] = orderedRows.map((row) => {
    const analysis = latestAnalysisByArticle.get(row.id);
    const panels = isRecord(analysis?.panels) ? analysis.panels : null;
    const quality = qualityChecklistSchema.safeParse(panels?.qualityChecklist);
    const language = languageFindingsSchema.safeParse(panels?.languageFindings);
    return {
      id: row.id,
      title: row.title,
      outletName: row.outletName,
      sourceKind: row.sourceKind as SourceKind,
      dedupeOf: row.dedupeOf,
      excerpt: row.excerpt,
      publishedAt: row.publishedAt.toISOString(),
      url: row.url,
      articleText: sourceTextByArticle.get(row.id)?.text ?? null,
      articleTextSource: sourceTextByArticle.get(row.id)?.source ?? null,
      analysis: analysis?.framingScore !== null && analysis?.framingScore !== undefined
        && analysis.framingConfidence !== null && analysis.framingConfidence !== undefined
        && analysis.framingProse
        ? {
            framingScore: analysis.framingScore,
            framingConfidence: analysis.framingConfidence,
            framingProse: analysis.framingProse,
            comparisonProse: analysis.comparisonProse,
            quality: quality.success
              ? {
                  grade: quality.data.grade,
                  cautions: quality.data.items
                    .filter((item) => item.status !== "pass")
                    .map((item) => item.text)
                    .slice(0, 6),
                }
              : null,
            language: language.success
              ? {
                  overallLabel: language.data.overallLabel,
                  emotionalLevel: language.data.emotionalLanguage.level,
                }
              : null,
          }
        : null,
      event: eventByArticle.get(row.id) ?? null,
    };
  });
  const briefingDate = new Date().toISOString().slice(0, 10);

  try {
    const generated = await provider({
      topicName: topic.displayName,
      briefingDate,
      evidence,
      previousBriefing,
    });
    if (!isRecord(generated) || typeof generated.situationMd !== "string" || !Array.isArray(generated.deltas)) {
      throw new Error("Briefing provider returned an invalid object");
    }
    const deltas = generated.deltas.map((delta, index) => ({
      ...(isRecord(delta) ? delta : {}),
      rank: isRecord(delta) && typeof delta.rank === "number" ? delta.rank : index,
    })) as Array<{ rank: number; direction: "up" | "down" | "flat" | "new"; statement: string; sourceArticleIds: string[] }>;
    const draft = validateBriefingDraft(
      {
        topicId: topic.id,
        briefingDate,
        situationMd: generated.situationMd,
        deltas,
        modelId,
        promptVersion: BRIEFING_PROMPT_VERSION,
      },
      evidence.map((article) => article.id),
      evidence.map((article) => ({ id: article.id, url: article.url })),
      independentIds,
    );

    const replaceExistingBriefing = async (briefingId: string): Promise<void> => {
      // Interactive transaction keeps situation + delta replacement atomic
      // (postgres-js; neon-http previously used db.batch for the same guarantee).
      await db.transaction(async (tx) => {
        await tx
          .update(schema.briefings)
          .set({
            situationMd: draft.situationMd,
            modelId: draft.modelId,
            promptVersion: draft.promptVersion,
            updatedAt: new Date(),
          })
          .where(eq(schema.briefings.id, briefingId));
        await tx.delete(schema.deltas).where(eq(schema.deltas.briefingId, briefingId));
        if (draft.deltas.length > 0) {
          await tx.insert(schema.deltas).values(
            draft.deltas.map((delta) => ({
              briefingId,
              direction: delta.direction,
              statement: delta.statement,
              sourceArticleIds: delta.sourceArticleIds,
              rank: delta.rank,
            })),
          );
        }
      });
    };

    // Most refreshes update the current day's row. The transaction above
    // executes these statements atomically, so a failed delta replacement
    // cannot leave a new situation paired with old or missing deltas.
    const currentBriefingId = previous?.briefingDate === briefingDate ? previous.id : null;
    if (currentBriefingId) {
      await replaceExistingBriefing(currentBriefingId);
    } else {
      // Supply the id ourselves so a first-day revision can be cleaned up
      // safely if its delta batch fails. onConflictDoNothing lets a concurrent
      // creator fall through to the existing-row replacement path below.
      const candidateId = crypto.randomUUID();
      const inserted = await db
        .insert(schema.briefings)
        .values({
          id: candidateId,
          topicId: draft.topicId,
          briefingDate: draft.briefingDate,
          situationMd: draft.situationMd,
          modelId: draft.modelId,
          promptVersion: draft.promptVersion,
        })
        .onConflictDoNothing({ target: [schema.briefings.topicId, schema.briefings.briefingDate] })
        .returning({ id: schema.briefings.id });
      if (inserted[0]?.id) {
        try {
          if (draft.deltas.length > 0) {
            await db.transaction(async (tx) => {
              await tx.delete(schema.deltas).where(eq(schema.deltas.briefingId, candidateId));
              await tx.insert(schema.deltas).values(
                draft.deltas.map((delta) => ({
                  briefingId: candidateId,
                  direction: delta.direction,
                  statement: delta.statement,
                  sourceArticleIds: delta.sourceArticleIds,
                  rank: delta.rank,
                })),
              );
            });
          }
        } catch (deltaError) {
          // This id was inserted by this execution, so cleanup cannot remove
          // a concurrent successful briefing.
          try {
            await db.delete(schema.briefings).where(eq(schema.briefings.id, candidateId));
          } catch (cleanupError) {
            console.error(`[intelligence] Could not clean up incomplete briefing ${candidateId}: ${errorMessage(cleanupError)}`);
          }
          throw deltaError;
        }
      } else {
        const existing = await db
          .select({ id: schema.briefings.id })
          .from(schema.briefings)
          .where(and(
            eq(schema.briefings.topicId, draft.topicId),
            eq(schema.briefings.briefingDate, draft.briefingDate),
          ))
          .limit(1);
        const existingId = existing[0]?.id;
        if (!existingId) throw new Error("Briefing insert conflicted but no existing row was found");
        await replaceExistingBriefing(existingId);
      }
    }
    return {
      stage: "brief",
      topicSlug: topic.slug,
      status: "ok",
      processed: 1,
      succeeded: 1,
      failed: 0,
      skipped: 0,
      errors: [],
      durationMs: Date.now() - startedAt,
    };
  } catch (error) {
    return {
      stage: "brief",
      topicSlug: topic.slug,
      status: "failed",
      processed: 1,
      succeeded: 0,
      failed: 1,
      skipped: 0,
      errors: [`Briefing failed for ${topic.slug}: ${errorMessage(error)}`.slice(0, 500)],
      durationMs: Date.now() - startedAt,
    };
  }
}

export type IntelligenceOptions = {
  /** Epoch ms after which analysis stops starting new articles; the rest stay queued for the next run. */
  analyzeDeadline?: number;
};

export async function runIntelligence(
  bindings: IntelligenceBindings,
  stage: IntelligenceStage,
  topicSlug?: string,
  options: IntelligenceOptions = {},
): Promise<IntelligenceResult[]> {
  const databaseUrl = bindings.DATABASE_URL ?? process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL is not set");
  const apiKey = (bindings.OPENAI_API_KEY ?? process.env.OPENAI_API_KEY ?? "").trim();
  const modelId = bindings.LLM_MODEL ?? process.env.LLM_MODEL ?? "gpt-5-mini";
  const db = createDb(databaseUrl);
  const topics = await activeTopics(db, topicSlug);
  const snapshots = createSnapshotReader(bindings.SNAPSHOT_BUCKET);
  const results: IntelligenceResult[] = [];

  const runStage = async (
    topic: typeof topics[number],
    stageName: IntelligenceStageResult,
    operation: (runId: string | null) => Promise<IntelligenceResult>,
  ): Promise<IntelligenceResult> => {
    const startedAt = new Date();
    const runId = await startIntelligenceRun(db, topic.id, stageName, modelId, startedAt);
    let result: IntelligenceResult;
    try {
      result = await operation(runId);
    } catch (error) {
      result = failedStageResult(stageName, topic.slug, startedAt.getTime(), error);
    }
    await finishIntelligenceRun(db, runId, result, new Date());
    return result;
  };

  for (const topic of topics) {
    if (stage === "cluster" || stage === "all") {
      results.push(await runStage(topic, "cluster", () => clusterTopic(db, topic)));
    }
    if (stage === "analyze" || stage === "all") {
      results.push(await runStage(topic, "analyze", (runId) => {
        requireOpenAI(apiKey);
        return analyzeTopic(db, topic, apiKey, modelId, snapshots, runId, options.analyzeDeadline);
      }));
    }
    if (stage === "brief" || stage === "all") {
      results.push(await runStage(topic, "brief", (runId) => {
        requireOpenAI(apiKey);
        return briefTopic(db, topic, apiKey, modelId, snapshots, runId);
      }));
    }
  }
  return results;
}
